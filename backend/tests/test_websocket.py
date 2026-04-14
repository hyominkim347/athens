import json
import pytest
from unittest.mock import AsyncMock, patch, MagicMock
from app.api.websocket import WebSocketManager


@pytest.mark.asyncio
async def test_manager_rejects_unauthenticated():
    manager = WebSocketManager()
    ws = AsyncMock()
    ws.receive_json = AsyncMock(return_value={"type": "chat", "message": "hi"})
    await manager.handle_connection(ws)
    ws.close.assert_called_once_with(code=4001, reason="Authentication required")


@pytest.mark.asyncio
async def test_manager_accepts_auth_then_routes():
    manager = WebSocketManager()
    ws = AsyncMock()

    messages = [
        {"type": "auth", "token": "valid-jwt"},
        {"type": "chat", "message": "hello", "canvas": [], "history": []},
    ]
    call_count = 0

    async def fake_receive():
        nonlocal call_count
        if call_count < len(messages):
            msg = messages[call_count]
            call_count += 1
            return msg
        raise Exception("disconnect")

    ws.receive_json = fake_receive

    with patch.object(manager, "_verify_jwt", return_value="user-123"), \
         patch.object(manager, "_handle_chat", new_callable=AsyncMock):
        try:
            await manager.handle_connection(ws)
        except Exception:
            pass
        manager._handle_chat.assert_called_once()
