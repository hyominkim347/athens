from __future__ import annotations

import json
from typing import AsyncIterator

from openai import AsyncOpenAI

from app.tools import get_available_tool_types

TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "create_agent",
            "description": "Create a new Agent node on the canvas",
            "parameters": {
                "type": "object",
                "properties": {
                    "role": {"type": "string", "description": "Agent role name"},
                    "goal": {"type": "string", "description": "Agent goal"},
                    "backstory": {"type": "string", "description": "Agent backstory"},
                    "tools": {
                        "type": "array",
                        "items": {"type": "string"},
                        "description": "Tool names to assign",
                        "default": [],
                    },
                },
                "required": ["role", "goal"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "create_task",
            "description": "Create a new Task node on the canvas",
            "parameters": {
                "type": "object",
                "properties": {
                    "description": {"type": "string", "description": "Task description"},
                    "expected_output": {"type": "string", "description": "Expected output"},
                    "agent_role": {
                        "type": "string",
                        "description": "Role name of the agent to assign this task to",
                    },
                },
                "required": ["description", "expected_output"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "update_node",
            "description": "Update properties of an existing node",
            "parameters": {
                "type": "object",
                "properties": {
                    "node_identifier": {
                        "type": "string",
                        "description": "Node ID to update",
                    },
                    "updates": {
                        "type": "object",
                        "description": "Key-value pairs to update",
                    },
                },
                "required": ["node_identifier", "updates"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "delete_node",
            "description": "Delete a node from the canvas",
            "parameters": {
                "type": "object",
                "properties": {
                    "node_identifier": {
                        "type": "string",
                        "description": "Node ID to delete",
                    },
                },
                "required": ["node_identifier"],
            },
        },
    },
]

SYSTEM_PROMPT_TEMPLATE = """너는 CrewAI 기반 AI Agent 플로우 디자이너다. 사용자가 자동화 워크플로우를 요청하면 완전한 crew를 설계하라.

현재 캔버스 상태:
{canvas_state}

사용 가능한 도구:
{available_tools}

중요 규칙:
- 워크플로우 생성 시 반드시 create_agent와 create_task를 모두 호출하라. Agent만 만들고 Task를 빠뜨리면 실패다.
- 올바른 호출 순서 예시: create_agent(A), create_agent(B), create_agent(C), create_task(A의 Task), create_task(B의 Task), create_task(C의 Task)
- 이 6개 function call을 반드시 한 번의 응답에서 모두 호출하라. 절대 Agent만 만들고 멈추지 마라.
- 각 Agent에는 구체적인 role, goal, backstory를 부여하라
- Agent 생성 시 tools 필드에 위 도구의 type명을 정확히 사용하라 (예: ["SerperDevTool", "FileReadTool"])
- 위 목록에 없는 도구 이름을 사용하지 마라
- 각 Agent마다 반드시 1개 이상의 Task를 create_task로 생성하고, agent_role에 해당 Agent의 role을 정확히 넣어라
- 단순 질문에는 텍스트로 답하고, 생성 요청에만 function을 호출하라
- 기존 노드를 수정할 때는 update_node에 정확한 node ID를 넣어
- 노드를 삭제할 때는 delete_node에 정확한 node ID를 넣어"""


class ChatService:
    def __init__(self, api_key: str) -> None:
        self.client = AsyncOpenAI(api_key=api_key)

    def build_system_prompt(self, canvas: list[dict]) -> str:
        if not canvas:
            lines = ["(빈 캔버스)"]
        else:
            lines = []
            for node in canvas:
                node_type = node.get("type", "unknown")
                node_id = node.get("id", "?")
                if node_type == "agent":
                    lines.append(f"- Agent: {{id: \"{node_id}\", role: \"{node.get('role', '')}\", goal: \"{node.get('goal', '')}\"}}")
                elif node_type == "task":
                    lines.append(f"- Task: {{id: \"{node_id}\", description: \"{node.get('description', '')}\"}}")

        available_tools = "\n".join(f"- {t}" for t in get_available_tool_types())

        return SYSTEM_PROMPT_TEMPLATE.format(
            canvas_state="\n".join(lines),
            available_tools=available_tools,
        )

    def parse_tool_calls(self, tool_calls: list) -> list[dict]:
        actions = []
        for tc in tool_calls:
            name = tc.function.name
            args = json.loads(tc.function.arguments)

            if name == "create_agent":
                actions.append({
                    "action": "create_agent",
                    "data": {
                        "role": args.get("role", ""),
                        "goal": args.get("goal", ""),
                        "backstory": args.get("backstory", ""),
                        "tools": args.get("tools", []),
                    },
                })
            elif name == "create_task":
                actions.append({
                    "action": "create_task",
                    "data": {
                        "description": args.get("description", ""),
                        "expected_output": args.get("expected_output", ""),
                        "agent_role": args.get("agent_role"),
                    },
                })
            elif name == "update_node":
                actions.append({
                    "action": "update_node",
                    "node_id": args["node_identifier"],
                    "data": args["updates"],
                })
            elif name == "delete_node":
                actions.append({
                    "action": "delete_node",
                    "node_id": args["node_identifier"],
                })
        return actions

    async def stream_chat(
        self,
        messages: list[dict],
        canvas: list[dict],
    ) -> AsyncIterator[dict]:
        system_prompt = self.build_system_prompt(canvas)
        full_messages = [{"role": "system", "content": system_prompt}] + messages

        stream = await self.client.chat.completions.create(
            model="gpt-4o",
            messages=full_messages,
            tools=TOOLS,
            parallel_tool_calls=True,
            stream=True,
        )

        collected_content = ""
        collected_tool_calls: dict[int, dict] = {}

        async for chunk in stream:
            delta = chunk.choices[0].delta if chunk.choices else None
            if not delta:
                continue

            if delta.content:
                collected_content += delta.content
                yield {"type": "token", "token": delta.content}

            if delta.tool_calls:
                for tc in delta.tool_calls:
                    idx = tc.index
                    if idx not in collected_tool_calls:
                        collected_tool_calls[idx] = {"name": "", "arguments": ""}
                    if tc.function.name:
                        collected_tool_calls[idx]["name"] = tc.function.name
                    if tc.function.arguments:
                        collected_tool_calls[idx]["arguments"] += tc.function.arguments

        actions = []
        if collected_tool_calls:
            mock_calls = []
            for _idx, tc_data in sorted(collected_tool_calls.items()):
                mock = type("TC", (), {
                    "function": type("Fn", (), {
                        "name": tc_data["name"],
                        "arguments": tc_data["arguments"],
                    })()
                })()
                mock_calls.append(mock)
            actions = self.parse_tool_calls(mock_calls)

            # Stream progress tokens for each action so UI feels responsive
            if not collected_content:
                import asyncio
                for action in actions:
                    if action["action"] == "create_agent":
                        token = f"에이전트 생성: {action['data'].get('role', '')}\n"
                    elif action["action"] == "create_task":
                        token = f"태스크 생성: {action['data'].get('description', '')[:40]}...\n"
                    else:
                        token = f"{action['action']} 수행 중...\n"
                    yield {"type": "token", "token": token}
                    collected_content += token
                    await asyncio.sleep(0.3)

        yield {"type": "done", "content": collected_content, "actions": actions}
