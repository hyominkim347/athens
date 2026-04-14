from __future__ import annotations

import asyncio
import json
import logging
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

from fastapi import WebSocket, WebSocketDisconnect
from supabase import Client

from app.config import settings
from app.services.chat_service import ChatService
from app.core.converter import FlowConverter
from app.core.flow_runner import FlowRunner
from app.models.schemas import FlowJSON

logger = logging.getLogger(__name__)

_executor = ThreadPoolExecutor(max_workers=5)


class WebSocketManager:
    def __init__(self) -> None:
        self.chat_service = ChatService(api_key=settings.openai_api_key)

    async def handle_connection(self, ws: WebSocket) -> None:
        await ws.accept()

        try:
            first_msg = await asyncio.wait_for(ws.receive_json(), timeout=10)
        except (asyncio.TimeoutError, WebSocketDisconnect):
            await ws.close(code=4001, reason="Authentication required")
            return

        if first_msg.get("type") != "auth":
            await ws.close(code=4001, reason="Authentication required")
            return

        user_id = self._verify_jwt(first_msg.get("token", ""))
        if not user_id:
            await ws.close(code=4003, reason="Invalid token")
            return

        await ws.send_json({"type": "auth_ok"})

        try:
            while True:
                msg = await ws.receive_json()
                msg_type = msg.get("type")

                if msg_type == "chat":
                    await self._handle_chat(ws, msg, user_id)
                elif msg_type == "execute":
                    await self._handle_execute(ws, msg)
                else:
                    await ws.send_json({"type": "error", "message": f"Unknown type: {msg_type}"})
        except WebSocketDisconnect:
            logger.info(f"Client {user_id} disconnected")
        except Exception as e:
            logger.error(f"WebSocket error: {e}")
            try:
                await ws.send_json({"type": "error", "message": str(e)})
            except Exception:
                pass

    def _verify_jwt(self, token: str) -> str | None:
        if not token:
            return None
        # Dev bypass — when no Supabase configured or localhost
        if token == "dev-token" and (not settings.supabase_url or "localhost" in settings.supabase_url):
            return "dev-user"
        # Verify JWT via Supabase
        try:
            from app.dependencies import get_supabase
            db = get_supabase()
            user = db.auth.get_user(token)
            return user.user.id if user and user.user else None
        except Exception as e:
            logger.warning(f"JWT verification failed: {e}")
            return None

    async def _handle_chat(self, ws: WebSocket, msg: dict, user_id: str) -> None:
        canvas = msg.get("canvas", [])
        history = msg.get("history", [])
        user_message = msg.get("message", "")

        messages = []
        for h in history[-20:]:
            messages.append({"role": h["role"], "content": h["content"]})
        messages.append({"role": "user", "content": user_message})

        try:
            async for event in self.chat_service.stream_chat(messages, canvas):
                if event["type"] == "token":
                    await ws.send_json({"type": "chat_token", "token": event["token"]})
                elif event["type"] == "done":
                    await ws.send_json({
                        "type": "chat_done",
                        "content": event.get("content", ""),
                        "actions": event.get("actions", []),
                    })
        except Exception as e:
            logger.error(f"Chat error: {e}")
            await ws.send_json({"type": "error", "message": f"AI 응답 실패: {str(e)}"})

    async def _handle_execute(self, ws: WebSocket, msg: dict) -> None:
        crew_id = msg.get("crew_id")
        if not crew_id:
            await ws.send_json({"type": "error", "message": "crew_id required"})
            return

        await ws.send_json({"type": "exec_status", "status": "running"})

        try:
            from app.dependencies import get_supabase
            db = get_supabase()

            crew_data = (
                db.table("crews").select("*").eq("id", crew_id).single().execute()
            ).data

            execution = (
                db.table("crew_executions")
                .insert({"crew_id": crew_id, "status": "running", "inputs": msg.get("inputs", {})})
                .execute()
            ).data[0]

            execution_id = execution["id"]

            flow = FlowJSON(**crew_data["flow_json"])
            runner = FlowRunner(
                flow,
                process_type=crew_data.get("process_type", "sequential"),
                manager_llm=crew_data.get("flow_json", {}).get("manager_llm"),
            )

            loop = asyncio.get_event_loop()
            try:
                inputs = msg.get("inputs", {})
                run_result = await asyncio.wait_for(
                    loop.run_in_executor(_executor, lambda: runner.run(inputs=inputs)),
                    timeout=600,
                )

                usage = run_result.get("usage", {})

                db.table("crew_executions").update({
                    "status": "completed",
                    "outputs": {"result": run_result.get("result", "")},
                    "token_usage": usage.get("total_tokens", 0),
                    "logs": usage,
                    "finished_at": datetime.now(timezone.utc).isoformat(),
                }).eq("id", execution_id).execute()

                await ws.send_json({
                    "type": "exec_complete",
                    "execution_id": execution_id,
                    "outputs": {"result": run_result.get("result", "")},
                    "usage": usage,
                })
            except asyncio.TimeoutError:
                db.table("crew_executions").update({
                    "status": "failed",
                    "error": "Execution timed out (10 min)",
                    "finished_at": datetime.now(timezone.utc).isoformat(),
                }).eq("id", execution_id).execute()
                await ws.send_json({"type": "error", "message": "실행 시간 초과 (10분)"})
            except Exception as e:
                db.table("crew_executions").update({
                    "status": "failed",
                    "error": str(e),
                    "finished_at": datetime.now(timezone.utc).isoformat(),
                }).eq("id", execution_id).execute()
                await ws.send_json({"type": "error", "message": f"실행 실패: {str(e)}"})

        except Exception as e:
            logger.error(f"Execute error: {e}")
            await ws.send_json({"type": "error", "message": f"실행 오류: {str(e)}"})


manager = WebSocketManager()
