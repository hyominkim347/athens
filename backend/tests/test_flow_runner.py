from unittest.mock import patch, MagicMock
from app.core.flow_runner import FlowRunner
from app.models.schemas import FlowJSON, FlowNode, FlowEdge


def test_flow_runner_no_routers_delegates_to_simple():
    flow = FlowJSON(
        nodes=[
            FlowNode(id="a1", type="agent", position={"x": 0, "y": 0}, data={
                "role": "R", "goal": "G", "backstory": "B",
            }),
            FlowNode(id="t1", type="task", position={"x": 0, "y": 120}, data={
                "description": "Do work", "expected_output": "Done",
            }),
        ],
        edges=[FlowEdge(id="e1", source="a1", target="t1")],
    )
    runner = FlowRunner(flow)
    assert not runner.has_routers()


def test_flow_runner_detects_routers():
    flow = FlowJSON(
        nodes=[
            FlowNode(id="a1", type="agent", position={"x": 0, "y": 0}, data={
                "role": "R", "goal": "G", "backstory": "B",
            }),
            FlowNode(id="t1", type="task", position={"x": 0, "y": 120}, data={
                "description": "Do work", "expected_output": "Done",
            }),
            FlowNode(id="r1", type="router", position={"x": 0, "y": 240}, data={
                "condition": '"good" in result', "router_type": "rule",
            }),
        ],
        edges=[
            FlowEdge(id="e1", source="a1", target="t1"),
            FlowEdge(id="e2", source="t1", target="r1"),
        ],
    )
    runner = FlowRunner(flow)
    assert runner.has_routers()


def test_evaluate_rule_true():
    assert FlowRunner._evaluate_rule('"approved" in result', "The proposal is approved") is True


def test_evaluate_rule_false():
    assert FlowRunner._evaluate_rule('"approved" in result', "The proposal is rejected") is False


def test_evaluate_rule_empty_defaults_true():
    assert FlowRunner._evaluate_rule("", "anything") is True


def test_evaluate_rule_invalid_defaults_true():
    assert FlowRunner._evaluate_rule("invalid python {{{", "anything") is True
