import { create } from "zustand";
import type { Node, Edge } from "@xyflow/react";
import type { Crew, FlowNodeData, NodeAction } from "../types/flow";

interface FlowState {
  crew: Crew | null;
  nodes: Node<FlowNodeData>[];
  edges: Edge[];
  selectedNodeId: string | null;
  past: Array<{ nodes: Node<FlowNodeData>[]; edges: Edge[] }>;
  future: Array<{ nodes: Node<FlowNodeData>[]; edges: Edge[] }>;

  setCrew: (crew: Crew) => void;
  setNodes: (nodes: Node<FlowNodeData>[]) => void;
  setEdges: (edges: Edge[]) => void;
  setSelectedNodeId: (id: string | null) => void;
  updateNodeData: (id: string, data: Partial<FlowNodeData>) => void;
  addNode: (type: "agent" | "task" | "router", data: Partial<FlowNodeData>) => void;
  removeNode: (id: string) => void;
  applyActions: (actions: NodeAction[]) => void;
  undo: () => void;
  redo: () => void;
}

function pushHistory(state: FlowState) {
  return {
    past: [...state.past.slice(-49), { nodes: state.nodes, edges: state.edges }],
    future: [],
  };
}

function nextNodePosition(nodes: Node<FlowNodeData>[]): { x: number; y: number } {
  if (nodes.length === 0) return { x: 250, y: 50 };
  const maxY = Math.max(...nodes.map((n) => n.position.y));
  return { x: 250, y: maxY + 140 };
}

export const useFlowStore = create<FlowState>((set, get) => ({
  crew: null,
  nodes: [],
  edges: [],
  selectedNodeId: null,
  past: [],
  future: [],

  setCrew: (crew) => set({ crew }),
  setNodes: (nodes) => set({ nodes }),
  setEdges: (edges) => set({ edges }),
  setSelectedNodeId: (id) => set({ selectedNodeId: id }),

  updateNodeData: (id, data) =>
    set((state) => ({
      ...pushHistory(state),
      nodes: state.nodes.map((node) =>
        node.id === id ? { ...node, data: { ...node.data, ...data } } : node
      ),
    })),

  addNode: (type, data) =>
    set((state) => {
      const id = crypto.randomUUID();
      const position = nextNodePosition(state.nodes);
      const nodeData: FlowNodeData =
        type === "agent"
          ? { role: "", goal: "", backstory: "", llm: "gpt-4o", ...data }
          : type === "router"
          ? { label: "조건 분기", condition: "", router_type: "rule", ...data }
          : { description: "", expected_output: "", label: "", ...data };
      const newNode: Node<FlowNodeData> = { id, type, position, data: nodeData };
      return {
        ...pushHistory(state),
        nodes: [...state.nodes, newNode],
      };
    }),

  removeNode: (id) =>
    set((state) => ({
      ...pushHistory(state),
      nodes: state.nodes.filter((n) => n.id !== id),
      edges: state.edges.filter((e) => e.source !== id && e.target !== id),
      selectedNodeId: state.selectedNodeId === id ? null : state.selectedNodeId,
    })),

  applyActions: (actions) => {
    const state = get();
    const snapshot = { nodes: [...state.nodes], edges: [...state.edges] };
    let nodes = [...state.nodes];
    let edges = [...state.edges];

    try {
      for (const action of actions) {
        if (action.action === "create_agent" || action.action === "create_task") {
          const type = action.action === "create_agent" ? "agent" : "task";
          const id = crypto.randomUUID();
          const position = nextNodePosition(nodes);
          const data: FlowNodeData =
            type === "agent"
              ? { role: "", goal: "", backstory: "", llm: "gpt-4o", ...action.data }
              : { description: "", expected_output: "", label: "", ...action.data };
          nodes.push({ id, type, position, data } as Node<FlowNodeData>);

          if (type === "task" && action.data?.agent_role) {
            const agent = nodes.find(
              (n) => n.type === "agent" && n.data.role === action.data!.agent_role
            );
            if (agent) {
              edges.push({ id: crypto.randomUUID(), source: agent.id, target: id });
            }
          }
        } else if (action.action === "update_node") {
          const idx = nodes.findIndex((n) => n.id === action.node_id);
          if (idx === -1) throw new Error(`Node ${action.node_id} not found`);
          nodes[idx] = { ...nodes[idx], data: { ...nodes[idx].data, ...action.data } };
        } else if (action.action === "delete_node") {
          const idx = nodes.findIndex((n) => n.id === action.node_id);
          if (idx === -1) throw new Error(`Node ${action.node_id} not found`);
          const nodeId = nodes[idx].id;
          nodes.splice(idx, 1);
          edges = edges.filter((e) => e.source !== nodeId && e.target !== nodeId);
        }
      }

      // Auto-generate: if agents were created without matching tasks, create tasks automatically
      const newAgents = actions.filter((a) => a.action === "create_agent");
      const newTasks = actions.filter((a) => a.action === "create_task");

      if (newAgents.length > 0 && newTasks.length === 0) {
        // LLM only created agents — auto-generate a task for each agent
        for (const agentAction of newAgents) {
          const role = (agentAction.data?.role as string) || "";
          const goal = (agentAction.data?.goal as string) || "";
          const agentNode = nodes.find((n) => n.type === "agent" && n.data.role === role);
          if (!agentNode) continue;

          const taskId = crypto.randomUUID();
          const taskPosition = { x: agentNode.position.x + 200, y: agentNode.position.y };
          const taskData: FlowNodeData = {
            description: `${role}의 작업: ${goal}`,
            expected_output: `${role}의 분석 결과 보고서`,
            label: `${role} Task`,
          };
          nodes.push({ id: taskId, type: "task", position: taskPosition, data: taskData } as Node<FlowNodeData>);
          edges.push({ id: crypto.randomUUID(), source: agentNode.id, target: taskId });
        }
      }

      // Auto-connect agents sequentially
      const newAgentIds = newAgents
        .map((a) => {
          const role = a.data?.role;
          return nodes.find((n) => n.type === "agent" && n.data.role === role)?.id;
        })
        .filter(Boolean) as string[];

      for (let i = 1; i < newAgentIds.length; i++) {
        const alreadyConnected = edges.some(
          (e) => e.source === newAgentIds[i - 1] && e.target === newAgentIds[i]
        );
        if (!alreadyConnected) {
          edges.push({ id: crypto.randomUUID(), source: newAgentIds[i - 1], target: newAgentIds[i] });
        }
      }

      set({
        past: [...state.past.slice(-49), { nodes: snapshot.nodes, edges: snapshot.edges }],
        future: [],
        nodes,
        edges,
      });
    } catch {
      // Rollback - keep original state
    }
  },

  undo: () =>
    set((state) => {
      if (state.past.length === 0) return state;
      const prev = state.past[state.past.length - 1];
      return {
        past: state.past.slice(0, -1),
        future: [{ nodes: state.nodes, edges: state.edges }, ...state.future],
        nodes: prev.nodes,
        edges: prev.edges,
      };
    }),

  redo: () =>
    set((state) => {
      if (state.future.length === 0) return state;
      const next = state.future[0];
      return {
        past: [...state.past, { nodes: state.nodes, edges: state.edges }],
        future: state.future.slice(1),
        nodes: next.nodes,
        edges: next.edges,
      };
    }),
}));
