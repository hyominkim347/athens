import json
import pytest
from unittest.mock import AsyncMock, patch, MagicMock
from app.services.chat_service import ChatService, TOOLS


def test_tools_schema_has_four_functions():
    names = [t["function"]["name"] for t in TOOLS]
    assert set(names) == {"create_agent", "create_task", "update_node", "delete_node"}


def test_build_system_prompt_includes_canvas_state():
    service = ChatService(api_key="test-key")
    canvas = [
        {"id": "a1", "type": "agent", "role": "Researcher"},
        {"id": "t1", "type": "task", "description": "Find info"},
    ]
    prompt = service.build_system_prompt(canvas)
    assert "Researcher" in prompt
    assert "Find info" in prompt
    assert "a1" in prompt


def test_parse_actions_create_agent():
    service = ChatService(api_key="test-key")
    fn = MagicMock(arguments=json.dumps({"role": "Writer", "goal": "Write", "backstory": "Pro"}))
    fn.name = "create_agent"
    tool_calls = [MagicMock(function=fn)]
    actions = service.parse_tool_calls(tool_calls)
    assert len(actions) == 1
    assert actions[0]["action"] == "create_agent"
    assert actions[0]["data"]["role"] == "Writer"


def test_system_prompt_includes_available_tools():
    service = ChatService(api_key="test")
    prompt = service.build_system_prompt([])
    assert "SerperDevTool" in prompt
    assert "FileReadTool" in prompt
    assert "FileWriterTool" in prompt
    assert "ScrapeWebsiteTool" in prompt


def test_parse_actions_update_node():
    service = ChatService(api_key="test-key")
    fn = MagicMock(arguments=json.dumps({"node_identifier": "a1", "updates": {"role": "Editor"}}))
    fn.name = "update_node"
    tool_calls = [MagicMock(function=fn)]
    actions = service.parse_tool_calls(tool_calls)
    assert actions[0]["action"] == "update_node"
    assert actions[0]["node_id"] == "a1"
    assert actions[0]["data"]["role"] == "Editor"
