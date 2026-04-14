import pytest
from unittest.mock import patch, MagicMock, create_autospec
from crewai.tools import BaseTool

from app.core.converter import FlowConverter
from app.models.schemas import FlowJSON, FlowNode, FlowEdge


def _make_flow() -> FlowJSON:
    """Agent → Task sequential flow."""
    return FlowJSON(
        nodes=[
            FlowNode(
                id="agent-1",
                type="agent",
                position={"x": 0, "y": 0},
                data={
                    "role": "Researcher",
                    "goal": "Find information",
                    "backstory": "Expert researcher",
                    "llm": "gpt-4o",
                },
            ),
            FlowNode(
                id="task-1",
                type="task",
                position={"x": 0, "y": 100},
                data={
                    "description": "Research the topic",
                    "expected_output": "A summary report",
                },
            ),
        ],
        edges=[
            FlowEdge(id="e1", source="agent-1", target="task-1"),
        ],
    )


def test_converter_creates_crew():
    flow = _make_flow()
    converter = FlowConverter(flow)
    crew = converter.to_crew()
    assert len(crew.agents) == 1
    assert len(crew.tasks) == 1
    assert crew.agents[0].role == "Researcher"
    assert crew.tasks[0].description == "Research the topic"
    assert crew.tasks[0].agent == crew.agents[0]


def test_converter_empty_flow():
    flow = FlowJSON(nodes=[], edges=[])
    converter = FlowConverter(flow)
    with pytest.raises(ValueError, match="at least one agent and one task"):
        converter.to_crew()


def test_agent_with_tools_gets_tool_instances():
    flow = FlowJSON(
        nodes=[
            FlowNode(id="a1", type="agent", position={"x": 0, "y": 0}, data={
                "role": "Researcher", "goal": "Find info", "backstory": "Expert",
                "tools": ["FileReadTool"],
            }),
            FlowNode(id="t1", type="task", position={"x": 0, "y": 120}, data={
                "description": "Research", "expected_output": "Report",
            }),
        ],
        edges=[FlowEdge(id="e1", source="a1", target="t1")],
    )
    mock_tool = create_autospec(BaseTool)
    with patch("app.core.converter.create_tool", return_value=mock_tool):
        crew = FlowConverter(flow).to_crew()
    assert len(crew.agents[0].tools) == 1
    assert crew.agents[0].tools[0] is mock_tool


def test_agent_with_unknown_tool_skips():
    flow = FlowJSON(
        nodes=[
            FlowNode(id="a1", type="agent", position={"x": 0, "y": 0}, data={
                "role": "Researcher", "goal": "Find info", "backstory": "Expert",
                "tools": ["NonExistentTool"],
            }),
            FlowNode(id="t1", type="task", position={"x": 0, "y": 120}, data={
                "description": "Research", "expected_output": "Report",
            }),
        ],
        edges=[FlowEdge(id="e1", source="a1", target="t1")],
    )
    with patch("app.core.converter.create_tool", return_value=None):
        crew = FlowConverter(flow).to_crew()
    assert len(crew.agents[0].tools) == 0


def test_agent_with_no_tools_field():
    flow = FlowJSON(
        nodes=[
            FlowNode(id="a1", type="agent", position={"x": 0, "y": 0}, data={
                "role": "Researcher", "goal": "Find info", "backstory": "Expert",
            }),
            FlowNode(id="t1", type="task", position={"x": 0, "y": 120}, data={
                "description": "Research", "expected_output": "Report",
            }),
        ],
        edges=[FlowEdge(id="e1", source="a1", target="t1")],
    )
    crew = FlowConverter(flow).to_crew()
    assert crew.agents[0].tools == []


def test_agent_with_advanced_settings():
    flow = FlowJSON(
        nodes=[
            FlowNode(id="a1", type="agent", position={"x": 0, "y": 0}, data={
                "role": "Researcher", "goal": "Find info", "backstory": "Expert",
                "max_iter": 10, "allow_delegation": True, "verbose": True,
            }),
            FlowNode(id="t1", type="task", position={"x": 0, "y": 120}, data={
                "description": "Research", "expected_output": "Report",
            }),
        ],
        edges=[FlowEdge(id="e1", source="a1", target="t1")],
    )
    crew = FlowConverter(flow).to_crew()
    agent = crew.agents[0]
    assert agent.max_iter == 10
    assert agent.allow_delegation is True
    assert agent.verbose is True


def test_hierarchical_process_type():
    flow = FlowJSON(
        nodes=[
            FlowNode(id="a1", type="agent", position={"x": 0, "y": 0}, data={
                "role": "Researcher", "goal": "Find info", "backstory": "Expert",
            }),
            FlowNode(id="t1", type="task", position={"x": 0, "y": 120}, data={
                "description": "Research", "expected_output": "Report",
            }),
        ],
        edges=[FlowEdge(id="e1", source="a1", target="t1")],
    )
    crew = FlowConverter(flow).to_crew(process_type="hierarchical", manager_llm="gpt-4o")
    assert crew.process.value == "hierarchical"


def test_task_context_resolution():
    flow = FlowJSON(
        nodes=[
            FlowNode(id="a1", type="agent", position={"x": 0, "y": 0}, data={
                "role": "R", "goal": "G", "backstory": "B",
            }),
            FlowNode(id="t1", type="task", position={"x": 0, "y": 120}, data={
                "description": "First task", "expected_output": "Output 1",
            }),
            FlowNode(id="t2", type="task", position={"x": 0, "y": 240}, data={
                "description": "Second task", "expected_output": "Output 2",
                "context": ["t1"],
            }),
        ],
        edges=[
            FlowEdge(id="e1", source="a1", target="t1"),
            FlowEdge(id="e2", source="a1", target="t2"),
        ],
    )
    crew = FlowConverter(flow).to_crew()
    assert len(crew.tasks) == 2
    assert crew.tasks[1].context is not None
    assert len(crew.tasks[1].context) == 1


def test_agent_with_knowledge_source(tmp_path):
    """Agent with knowledge_sources gets them attached."""
    txt_file = tmp_path / "test.txt"
    txt_file.write_text("This is test knowledge content.")

    converter = FlowConverter(FlowJSON(nodes=[], edges=[]))
    mock_ks = MagicMock()
    with patch(
        "crewai.knowledge.source.text_file_knowledge_source.TextFileKnowledgeSource",
        return_value=mock_ks,
    ):
        ks = converter._load_knowledge_source(str(txt_file))
    assert ks is mock_ks


def test_converter_task_without_agent():
    flow = FlowJSON(
        nodes=[
            FlowNode(
                id="task-1",
                type="task",
                position={"x": 0, "y": 0},
                data={
                    "description": "Do something",
                    "expected_output": "Result",
                },
            ),
        ],
        edges=[],
    )
    converter = FlowConverter(flow)
    with pytest.raises(ValueError, match="at least one agent and one task"):
        converter.to_crew()
