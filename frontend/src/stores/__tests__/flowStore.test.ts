import { describe, it, expect, beforeEach } from "vitest";
import { useFlowStore } from "../flowStore";
import type { Node } from "@xyflow/react";
import type { FlowNodeData, NodeAction } from "../../types/flow";

describe("flowStore", () => {
  beforeEach(() => {
    useFlowStore.setState({
      nodes: [],
      edges: [],
      crew: null,
      selectedNodeId: null,
      past: [],
      future: [],
    });
  });

  describe("addNode", () => {
    it("adds an agent node with UUID id", () => {
      useFlowStore.getState().addNode("agent", {
        role: "Researcher",
        goal: "Find info",
        backstory: "Expert",
        llm: "gpt-4o",
      });
      const nodes = useFlowStore.getState().nodes;
      expect(nodes).toHaveLength(1);
      expect(nodes[0].type).toBe("agent");
      expect(nodes[0].data.role).toBe("Researcher");
      expect(nodes[0].id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
      );
    });
  });

  describe("removeNode", () => {
    it("removes a node and its connected edges", () => {
      useFlowStore.setState({
        nodes: [
          { id: "a1", type: "agent", position: { x: 0, y: 0 }, data: { role: "R" } },
          { id: "t1", type: "task", position: { x: 0, y: 120 }, data: { description: "D" } },
        ] as Node<FlowNodeData>[],
        edges: [{ id: "e1", source: "a1", target: "t1" }],
      });
      useFlowStore.getState().removeNode("a1");
      expect(useFlowStore.getState().nodes).toHaveLength(1);
      expect(useFlowStore.getState().edges).toHaveLength(0);
    });
  });

  describe("applyActions", () => {
    it("creates agent and task nodes from actions", () => {
      const actions: NodeAction[] = [
        {
          action: "create_agent",
          data: { role: "Researcher", goal: "Find info", backstory: "Expert" },
        },
        {
          action: "create_task",
          data: { description: "Research topic", expected_output: "A report", agent_role: "Researcher" },
        },
      ];
      useFlowStore.getState().applyActions(actions);
      const { nodes, edges } = useFlowStore.getState();
      expect(nodes).toHaveLength(2);
      expect(nodes[0].type).toBe("agent");
      expect(nodes[1].type).toBe("task");
      expect(edges).toHaveLength(1);
    });

    it("rolls back all actions if one fails", () => {
      useFlowStore.setState({
        nodes: [
          { id: "a1", type: "agent", position: { x: 0, y: 0 }, data: { role: "R" } },
        ] as Node<FlowNodeData>[],
        edges: [],
      });
      const actions: NodeAction[] = [
        { action: "create_agent", data: { role: "New" } },
        { action: "update_node", node_id: "nonexistent", data: { role: "X" } },
      ];
      useFlowStore.getState().applyActions(actions);
      expect(useFlowStore.getState().nodes).toHaveLength(1);
      expect(useFlowStore.getState().nodes[0].data.role).toBe("R");
    });
  });

  describe("undo/redo", () => {
    it("undoes addNode", () => {
      useFlowStore.getState().addNode("agent", { role: "R" });
      expect(useFlowStore.getState().nodes).toHaveLength(1);
      useFlowStore.getState().undo();
      expect(useFlowStore.getState().nodes).toHaveLength(0);
    });

    it("redoes after undo", () => {
      useFlowStore.getState().addNode("agent", { role: "R" });
      useFlowStore.getState().undo();
      useFlowStore.getState().redo();
      expect(useFlowStore.getState().nodes).toHaveLength(1);
    });
  });
});
