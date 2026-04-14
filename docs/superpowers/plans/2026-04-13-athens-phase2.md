# Athens Phase 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add AI chat assistant, WebSocket streaming, and auth guard to the Athens agent orchestration platform.

**Architecture:** Single WebSocket hub (`/ws/{session_id}`) handles chat streaming (OpenAI function calling) and execution logs. Supabase auth guard on frontend. Zustand store extended with undo/redo and action processing.

**Tech Stack:** FastAPI, OpenAI API, WebSocket, React 18, ReactFlow 12, Zustand 4, Supabase, Vitest

---

## File Structure

### New Files
| File | Responsibility |
|------|---------------|
| `backend/app/api/websocket.py` | WebSocket endpoint, manager, message routing |
| `backend/app/services/chat_service.py` | OpenAI function calling, action generation |
| `supabase/migrations/002_chat_messages.sql` | chat_messages table |
| `frontend/src/hooks/useWebSocket.ts` | WebSocket connection, reconnect, message dispatch |
| `frontend/src/components/ChatPanel/ChatPanel.tsx` | Chat UI with streaming |
| `frontend/src/components/ChatPanel/ChatMessage.tsx` | Individual message rendering |
| `frontend/src/styles/tokens.ts` | Design tokens (colors, spacing) |
| `frontend/vitest.config.ts` | Vitest configuration |
| `frontend/src/stores/__tests__/flowStore.test.ts` | Store tests |
| `frontend/src/hooks/__tests__/useWebSocket.test.ts` | WebSocket hook tests |
| `frontend/src/components/ChatPanel/__tests__/ChatPanel.test.tsx` | Chat panel tests |
| `frontend/src/components/__tests__/App.test.tsx` | Auth guard tests |
| `backend/tests/test_chat_service.py` | Chat service tests |
| `backend/tests/test_websocket.py` | WebSocket handler tests |

### Modified Files
| File | Change |
|------|--------|
| `backend/pyproject.toml` | Add crewai, openai, websockets deps |
| `backend/app/main.py` | Register WebSocket route |
| `backend/app/services/execution_service.py` | Async execution with log callback |
| `frontend/package.json` | Add vitest, @testing-library/react |
| `frontend/src/App.tsx` | Auth guard, layout restructure |
| `frontend/src/stores/flowStore.ts` | Undo/redo, addNode, removeNode, applyActions |
| `frontend/src/components/FlowEditor/TopBar.tsx` | +Agent/+Task buttons, logout, run lock |
| `frontend/src/components/FlowEditor/FlowEditor.tsx` | Remove NodePalette import |
| `frontend/src/types/flow.ts` | ChatMessage type |
| `frontend/src/components/ExecutionView/ExecutionView.tsx` | WebSocket-based updates |

---

## Task 1: Backend Dependencies & Migration

**Files:**
- Modify: `backend/pyproject.toml:5-12`
- Create: `supabase/migrations/002_chat_messages.sql`

- [ ] **Step 1: Update pyproject.toml dependencies**

```toml
dependencies = [
    "fastapi>=0.115.0",
    "uvicorn[standard]>=0.30.0",
    "supabase>=2.0.0",
    "pydantic>=2.0.0",
    "pydantic-settings>=2.0.0",
    "python-dotenv>=1.0.0",
    "crewai>=0.80.0",
    "openai>=1.50.0",
    "websockets>=13.0",
]
```

- [ ] **Step 2: Write chat_messages migration**

```sql
-- supabase/migrations/002_chat_messages.sql
create table chat_messages (
    id uuid primary key default gen_random_uuid(),
    crew_id uuid not null references crews(id) on delete cascade,
    role text not null check (role in ('user', 'assistant')),
    content text not null default '',
    actions jsonb,
    created_at timestamptz not null default now()
);

create index idx_chat_messages_crew_id on chat_messages(crew_id);

alter table chat_messages enable row level security;
```

- [ ] **Step 3: Install backend deps**

Run: `cd backend && pip install -e .`
Expected: All deps installed successfully

- [ ] **Step 4: Commit**

```bash
git add backend/pyproject.toml supabase/migrations/002_chat_messages.sql
git commit -m "chore: add crewai, openai, websockets deps and chat_messages migration"
```

---

## Task 2: Design Tokens & Frontend Test Setup

**Files:**
- Create: `frontend/src/styles/tokens.ts`
- Create: `frontend/vitest.config.ts`
- Modify: `frontend/package.json`

- [ ] **Step 1: Create design tokens**

```typescript
// frontend/src/styles/tokens.ts
export const colors = {
  bg: "#0d0d1a",
  panel: "#1a1a2e",
  card: "#2a2a4a",
  accent: "#4a6cf7",
  text: "#e0e0e0",
  textMuted: "#888888",
  success: "#22c55e",
  error: "#ef4444",
  warning: "#f59e0b",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
} as const;

export const fonts = {
  base: 'system-ui, -apple-system, sans-serif',
  mono: 'ui-monospace, "SF Mono", monospace',
} as const;
```

- [ ] **Step 2: Install test dependencies**

Run: `cd frontend && npm install -D vitest @testing-library/react @testing-library/jest-dom jsdom @testing-library/user-event`

- [ ] **Step 3: Create vitest config**

```typescript
// frontend/vitest.config.ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: [],
  },
});
```

- [ ] **Step 4: Add test script to package.json**

Add to `"scripts"` in `frontend/package.json`:
```json
"test": "vitest run",
"test:watch": "vitest"
```

- [ ] **Step 5: Verify vitest runs**

Run: `cd frontend && npx vitest run`
Expected: "No test files found" (no tests yet, but vitest works)

- [ ] **Step 6: Commit**

```bash
git add frontend/src/styles/tokens.ts frontend/vitest.config.ts frontend/package.json frontend/package-lock.json
git commit -m "chore: add design tokens and vitest setup"
```

---

## Task 3: Zustand Store — Undo/Redo & Action Processing

**Files:**
- Create: `frontend/src/stores/__tests__/flowStore.test.ts`
- Modify: `frontend/src/stores/flowStore.ts`
- Modify: `frontend/src/types/flow.ts`

- [ ] **Step 1: Add ChatMessage type to flow.ts**

Add at the end of `frontend/src/types/flow.ts`:

```typescript
export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  actions?: NodeAction[];
  createdAt: string;
}

export interface NodeAction {
  action: "create_agent" | "create_task" | "update_node" | "delete_node";
  node_type?: "agent" | "task";
  node_id?: string;
  data?: Record<string, unknown>;
}
```

- [ ] **Step 2: Write failing tests for store**

```typescript
// frontend/src/stores/__tests__/flowStore.test.ts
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
      // Should rollback — still just 1 node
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
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `cd frontend && npx vitest run src/stores/__tests__/flowStore.test.ts`
Expected: FAIL — `addNode`, `removeNode`, `applyActions`, `undo`, `redo` not defined

- [ ] **Step 4: Implement extended store**

Replace entire `frontend/src/stores/flowStore.ts`:

```typescript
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
  addNode: (type: "agent" | "task", data: Partial<FlowNodeData>) => void;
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

          // Auto-connect task to agent by agent_role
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

      set({
        past: [...state.past.slice(-49), { nodes: snapshot.nodes, edges: snapshot.edges }],
        future: [],
        nodes,
        edges,
      });
    } catch {
      // Rollback — keep original state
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
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `cd frontend && npx vitest run src/stores/__tests__/flowStore.test.ts`
Expected: All 5 tests PASS

- [ ] **Step 6: Commit**

```bash
git add frontend/src/stores/flowStore.ts frontend/src/stores/__tests__/flowStore.test.ts frontend/src/types/flow.ts
git commit -m "feat: extend Zustand store with undo/redo and action processing"
```

---

## Task 4: Backend ChatService — OpenAI Function Calling

**Files:**
- Create: `backend/tests/test_chat_service.py`
- Create: `backend/app/services/chat_service.py`

- [ ] **Step 1: Write failing tests**

```python
# backend/tests/test_chat_service.py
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
    tool_calls = [
        MagicMock(
            function=MagicMock(
                name="create_agent",
                arguments=json.dumps({"role": "Writer", "goal": "Write", "backstory": "Pro"})
            )
        )
    ]
    actions = service.parse_tool_calls(tool_calls)
    assert len(actions) == 1
    assert actions[0]["action"] == "create_agent"
    assert actions[0]["data"]["role"] == "Writer"


def test_parse_actions_update_node():
    service = ChatService(api_key="test-key")
    tool_calls = [
        MagicMock(
            function=MagicMock(
                name="update_node",
                arguments=json.dumps({"node_identifier": "a1", "updates": {"role": "Editor"}})
            )
        )
    ]
    actions = service.parse_tool_calls(tool_calls)
    assert actions[0]["action"] == "update_node"
    assert actions[0]["node_id"] == "a1"
    assert actions[0]["data"]["role"] == "Editor"
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd backend && .venv/bin/python -m pytest tests/test_chat_service.py -v`
Expected: FAIL — module not found

- [ ] **Step 3: Implement ChatService**

```python
# backend/app/services/chat_service.py
from __future__ import annotations

import json
from typing import AsyncIterator

from openai import AsyncOpenAI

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

SYSTEM_PROMPT_TEMPLATE = """너는 AI Agent 플로우 디자이너다. 사용자의 요청에 따라 적절한 function을 호출하라.

현재 캔버스 상태:
{canvas_state}

규칙:
- 에이전트를 만들 때는 create_agent를 호출
- 태스크를 만들 때는 create_task를 호출하고, 담당 에이전트가 있으면 agent_role에 역할명을 넣어
- 기존 노드를 수정할 때는 update_node에 정확한 node ID를 넣어
- 노드를 삭제할 때는 delete_node에 정확한 node ID를 넣어
- 여러 노드를 한 번에 만들어도 됨"""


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
        return SYSTEM_PROMPT_TEMPLATE.format(canvas_state="\n".join(lines))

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
        """Yields dicts: {"type": "token", "token": str} or {"type": "done", "actions": list}"""
        system_prompt = self.build_system_prompt(canvas)
        full_messages = [{"role": "system", "content": system_prompt}] + messages

        stream = await self.client.chat.completions.create(
            model="gpt-4o",
            messages=full_messages,
            tools=TOOLS,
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

        # Build final actions from accumulated tool calls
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

        yield {"type": "done", "content": collected_content, "actions": actions}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd backend && .venv/bin/python -m pytest tests/test_chat_service.py -v`
Expected: All 4 tests PASS

- [ ] **Step 5: Commit**

```bash
git add backend/app/services/chat_service.py backend/tests/test_chat_service.py
git commit -m "feat: add ChatService with OpenAI function calling"
```

---

## Task 5: Backend WebSocket Endpoint

**Files:**
- Create: `backend/tests/test_websocket.py`
- Create: `backend/app/api/websocket.py`
- Modify: `backend/app/main.py`
- Modify: `backend/app/services/execution_service.py`

- [ ] **Step 1: Write failing tests**

```python
# backend/tests/test_websocket.py
import json
import pytest
from unittest.mock import AsyncMock, patch, MagicMock
from app.api.websocket import WebSocketManager


@pytest.mark.asyncio
async def test_manager_rejects_unauthenticated():
    manager = WebSocketManager()
    ws = AsyncMock()
    ws.receive_json = AsyncMock(return_value={"type": "chat", "message": "hi"})
    # No auth message first — should close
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd backend && .venv/bin/python -m pytest tests/test_websocket.py -v`
Expected: FAIL — module not found

- [ ] **Step 3: Implement WebSocket endpoint**

```python
# backend/app/api/websocket.py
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
from app.models.schemas import FlowJSON

logger = logging.getLogger(__name__)

_executor = ThreadPoolExecutor(max_workers=5)


class WebSocketManager:
    def __init__(self) -> None:
        self.chat_service = ChatService(api_key=settings.openai_api_key)

    async def handle_connection(self, ws: WebSocket) -> None:
        await ws.accept()

        # First message must be auth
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

        # Message loop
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
        """Verify Supabase JWT. Returns user_id or None."""
        if not token:
            return None
        # For Phase 2, accept any non-empty token
        # TODO: Phase 3 — verify with Supabase auth
        return "user-placeholder"

    async def _handle_chat(self, ws: WebSocket, msg: dict, user_id: str) -> None:
        canvas = msg.get("canvas", [])
        history = msg.get("history", [])
        user_message = msg.get("message", "")

        messages = []
        for h in history[-20:]:  # Last 20 messages for context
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

            # Insert execution record
            execution = (
                db.table("crew_executions")
                .insert({"crew_id": crew_id, "status": "running", "inputs": {}})
                .execute()
            ).data[0]

            execution_id = execution["id"]

            flow = FlowJSON(**crew_data["flow_json"])
            converter = FlowConverter(flow)
            crew = converter.to_crew()

            # Run in thread pool to avoid blocking
            loop = asyncio.get_event_loop()
            try:
                result = await asyncio.wait_for(
                    loop.run_in_executor(_executor, crew.kickoff),
                    timeout=600,  # 10 min max
                )

                db.table("crew_executions").update({
                    "status": "completed",
                    "outputs": {"result": str(result)},
                    "finished_at": datetime.now(timezone.utc).isoformat(),
                }).eq("id", execution_id).execute()

                await ws.send_json({
                    "type": "exec_complete",
                    "execution_id": execution_id,
                    "outputs": {"result": str(result)},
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
```

- [ ] **Step 4: Register WebSocket route in main.py**

Add at the end of `backend/app/main.py`:

```python
from fastapi import WebSocket
from app.api.websocket import manager

@app.websocket("/ws/{session_id}")
async def websocket_endpoint(websocket: WebSocket, session_id: str):
    await manager.handle_connection(websocket)
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `cd backend && .venv/bin/python -m pytest tests/test_websocket.py -v`
Expected: All 2 tests PASS

- [ ] **Step 6: Commit**

```bash
git add backend/app/api/websocket.py backend/app/main.py backend/tests/test_websocket.py
git commit -m "feat: add WebSocket endpoint with chat and execution handlers"
```

---

## Task 6: Frontend useWebSocket Hook

**Files:**
- Create: `frontend/src/hooks/__tests__/useWebSocket.test.ts`
- Create: `frontend/src/hooks/useWebSocket.ts`

- [ ] **Step 1: Write failing tests**

```typescript
// frontend/src/hooks/__tests__/useWebSocket.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useWebSocket } from "../useWebSocket";

// Mock WebSocket
class MockWebSocket {
  static instances: MockWebSocket[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  readyState = 0;
  sent: string[] = [];

  constructor(public url: string) {
    MockWebSocket.instances.push(this);
  }

  send(data: string) {
    this.sent.push(data);
  }

  close() {
    this.readyState = 3;
  }

  simulateOpen() {
    this.readyState = 1;
    this.onopen?.();
  }

  simulateMessage(data: object) {
    this.onmessage?.({ data: JSON.stringify(data) });
  }
}

vi.stubGlobal("WebSocket", MockWebSocket);

describe("useWebSocket", () => {
  beforeEach(() => {
    MockWebSocket.instances = [];
  });

  it("sends auth message on connect", () => {
    const { result } = renderHook(() =>
      useWebSocket({ token: "test-jwt", onMessage: vi.fn() })
    );

    const ws = MockWebSocket.instances[0];
    ws.simulateOpen();

    expect(ws.sent).toHaveLength(1);
    expect(JSON.parse(ws.sent[0])).toEqual({ type: "auth", token: "test-jwt" });
  });

  it("calls onMessage for incoming messages", () => {
    const onMessage = vi.fn();
    renderHook(() => useWebSocket({ token: "jwt", onMessage }));

    const ws = MockWebSocket.instances[0];
    ws.simulateOpen();
    ws.simulateMessage({ type: "auth_ok" });
    ws.simulateMessage({ type: "chat_token", token: "Hello" });

    expect(onMessage).toHaveBeenCalledWith({ type: "chat_token", token: "Hello" });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd frontend && npx vitest run src/hooks/__tests__/useWebSocket.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Implement useWebSocket hook**

```typescript
// frontend/src/hooks/useWebSocket.ts
import { useEffect, useRef, useCallback, useState } from "react";

export type WsStatus = "connecting" | "connected" | "disconnected" | "reconnecting";

interface UseWebSocketOptions {
  token: string;
  onMessage: (msg: Record<string, unknown>) => void;
}

export function useWebSocket({ token, onMessage }: UseWebSocketOptions) {
  const wsRef = useRef<WebSocket | null>(null);
  const [status, setStatus] = useState<WsStatus>("connecting");
  const retriesRef = useRef(0);
  const maxRetries = 10;
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;

  const connect = useCallback(() => {
    const sessionId = crypto.randomUUID();
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const host = window.location.host;
    const ws = new WebSocket(`${protocol}//${host}/ws/${sessionId}`);

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: "auth", token }));
      setStatus("connected");
      retriesRef.current = 0;
    };

    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        if (msg.type === "auth_ok") return; // Internal
        onMessageRef.current(msg);
      } catch {
        // Ignore malformed messages
      }
    };

    ws.onclose = () => {
      setStatus("disconnected");
      if (retriesRef.current < maxRetries) {
        const delay = Math.min(1000 * Math.pow(2, retriesRef.current), 30000);
        retriesRef.current++;
        setStatus("reconnecting");
        setTimeout(connect, delay);
      }
    };

    ws.onerror = () => {
      ws.close();
    };

    wsRef.current = ws;
  }, [token]);

  useEffect(() => {
    connect();
    return () => {
      wsRef.current?.close();
    };
  }, [connect]);

  const send = useCallback((msg: Record<string, unknown>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  return { send, status };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd frontend && npx vitest run src/hooks/__tests__/useWebSocket.test.ts`
Expected: All 2 tests PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/src/hooks/useWebSocket.ts frontend/src/hooks/__tests__/useWebSocket.test.ts
git commit -m "feat: add useWebSocket hook with exponential backoff reconnection"
```

---

## Task 7: ChatPanel Component

**Files:**
- Create: `frontend/src/components/ChatPanel/ChatMessage.tsx`
- Create: `frontend/src/components/ChatPanel/ChatPanel.tsx`

- [ ] **Step 1: Create ChatMessage component**

```tsx
// frontend/src/components/ChatPanel/ChatMessage.tsx
import { colors, fonts, spacing } from "../../styles/tokens";
import type { ChatMessage as ChatMessageType } from "../../types/flow";

export function ChatMessage({ message }: { message: ChatMessageType }) {
  const isUser = message.role === "user";

  return (
    <div style={{ marginBottom: spacing.sm }}>
      <div
        style={{
          background: isUser ? colors.card : "#1e3a5f",
          color: isUser ? colors.text : "#7cb3ff",
          padding: `${spacing.sm}px ${spacing.md}px`,
          borderRadius: 8,
          fontSize: 13,
          fontFamily: fonts.base,
          lineHeight: 1.5,
          whiteSpace: "pre-wrap",
        }}
      >
        {message.content}
      </div>
      {message.actions && message.actions.length > 0 && (
        <div
          style={{
            marginTop: spacing.xs,
            padding: `${spacing.xs}px ${spacing.sm}px`,
            background: "rgba(74, 108, 247, 0.1)",
            borderRadius: 6,
            fontSize: 11,
            color: colors.accent,
          }}
        >
          ✨ {message.actions.length}개 노드 작업 완료
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Create ChatPanel component**

```tsx
// frontend/src/components/ChatPanel/ChatPanel.tsx
import { useState, useRef, useEffect, useCallback } from "react";
import { ChatMessage } from "./ChatMessage";
import { useFlowStore } from "../../stores/flowStore";
import { colors, fonts, spacing } from "../../styles/tokens";
import type { ChatMessage as ChatMessageType, NodeAction } from "../../types/flow";
import type { WsStatus } from "../../hooks/useWebSocket";

interface ChatPanelProps {
  send: (msg: Record<string, unknown>) => void;
  status: WsStatus;
}

export function ChatPanel({ send, status }: ChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessageType[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [streamContent, setStreamContent] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const { nodes, applyActions } = useFlowStore();

  const scrollToBottom = () => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, streamContent]);

  const handleSend = () => {
    if (!input.trim() || streaming || status !== "connected") return;

    const userMsg: ChatMessageType = {
      id: crypto.randomUUID(),
      role: "user",
      content: input.trim(),
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setStreaming(true);
    setStreamContent("");

    // Build compact canvas state for the backend
    const canvas = nodes.map((n) => ({
      id: n.id,
      type: n.type,
      ...(n.type === "agent"
        ? { role: n.data.role, goal: n.data.goal }
        : { description: n.data.description }),
    }));

    send({
      type: "chat",
      message: input.trim(),
      canvas,
      history: messages.slice(-20).map((m) => ({ role: m.role, content: m.content })),
    });

    setInput("");
  };

  const handleWsMessage = useCallback(
    (msg: Record<string, unknown>) => {
      if (msg.type === "chat_token") {
        setStreamContent((prev) => prev + (msg.token as string));
      } else if (msg.type === "chat_done") {
        const actions = (msg.actions as NodeAction[]) || [];
        const content = (msg.content as string) || streamContent;

        const assistantMsg: ChatMessageType = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: content || (actions.length > 0 ? `${actions.length}개 노드 작업을 수행했습니다.` : ""),
          actions: actions.length > 0 ? actions : undefined,
          createdAt: new Date().toISOString(),
        };

        setMessages((prev) => [...prev, assistantMsg]);
        setStreaming(false);
        setStreamContent("");

        if (actions.length > 0) {
          applyActions(actions);
        }
      } else if (msg.type === "error") {
        const errorMsg: ChatMessageType = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: `⚠️ ${msg.message as string}`,
          createdAt: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, errorMsg]);
        setStreaming(false);
        setStreamContent("");
      }
    },
    [applyActions, streamContent]
  );

  // Expose handleWsMessage for parent to call
  useEffect(() => {
    (window as any).__chatPanelOnMessage = handleWsMessage;
    return () => {
      delete (window as any).__chatPanelOnMessage;
    };
  }, [handleWsMessage]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const statusColors: Record<WsStatus, string> = {
    connected: colors.success,
    connecting: colors.warning,
    reconnecting: colors.error,
    disconnected: colors.error,
  };

  const statusLabels: Record<WsStatus, string> = {
    connected: "연결됨",
    connecting: "연결 중...",
    reconnecting: "재연결 중...",
    disconnected: "연결 끊김",
  };

  return (
    <div
      style={{
        width: 320,
        minWidth: 280,
        maxWidth: 360,
        background: colors.panel,
        display: "flex",
        flexDirection: "column",
        height: "100%",
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: `${spacing.sm}px ${spacing.md}px`,
          borderBottom: `1px solid ${colors.card}`,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <span style={{ color: colors.textMuted, fontSize: 11, textTransform: "uppercase" }}>
          AI Assistant
        </span>
        <span
          style={{
            fontSize: 10,
            color: statusColors[status],
            display: "flex",
            alignItems: "center",
            gap: 4,
          }}
        >
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: "50%",
              background: statusColors[status],
              display: "inline-block",
            }}
          />
          {statusLabels[status]}
        </span>
      </div>

      {/* Messages */}
      <div ref={scrollRef} style={{ flex: 1, overflowY: "auto", padding: spacing.md }}>
        {messages.length === 0 && !streaming && (
          <div
            style={{
              textAlign: "center",
              color: colors.textMuted,
              fontSize: 13,
              marginTop: 40,
              lineHeight: 1.6,
            }}
          >
            AI에게 에이전트를 만들어달라고 해보세요
            <br />
            <span style={{ fontSize: 11, color: "#555" }}>
              예: "고객지원 자동화 만들어줘"
            </span>
          </div>
        )}
        {messages.map((msg) => (
          <ChatMessage key={msg.id} message={msg} />
        ))}
        {streaming && streamContent && (
          <div
            style={{
              background: "#1e3a5f",
              color: "#7cb3ff",
              padding: `${spacing.sm}px ${spacing.md}px`,
              borderRadius: 8,
              fontSize: 13,
              fontFamily: fonts.base,
              whiteSpace: "pre-wrap",
            }}
          >
            {streamContent}
            <span style={{ animation: "blink 1s infinite" }}>▊</span>
          </div>
        )}
        {streaming && !streamContent && (
          <div style={{ color: colors.textMuted, fontSize: 12 }}>⋯</div>
        )}
      </div>

      {/* Input */}
      <div style={{ padding: spacing.sm, borderTop: `1px solid ${colors.card}` }}>
        <div style={{ display: "flex", gap: spacing.xs }}>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={streaming || status !== "connected"}
            placeholder={streaming ? "응답 중..." : "메시지를 입력하세요..."}
            rows={1}
            style={{
              flex: 1,
              background: colors.card,
              color: colors.text,
              border: "none",
              borderRadius: 6,
              padding: `${spacing.sm}px ${spacing.md}px`,
              fontSize: 13,
              fontFamily: fonts.base,
              resize: "none",
              outline: "none",
            }}
          />
          {streaming ? (
            <button
              onClick={() => {
                setStreaming(false);
                setStreamContent("");
              }}
              style={{
                background: colors.error,
                color: "white",
                border: "none",
                borderRadius: 6,
                padding: `${spacing.sm}px ${spacing.md}px`,
                cursor: "pointer",
                fontSize: 12,
              }}
            >
              Stop
            </button>
          ) : (
            <button
              onClick={handleSend}
              disabled={!input.trim() || status !== "connected"}
              style={{
                background: colors.accent,
                color: "white",
                border: "none",
                borderRadius: 6,
                padding: `${spacing.sm}px ${spacing.md}px`,
                cursor: "pointer",
                fontSize: 12,
                opacity: !input.trim() || status !== "connected" ? 0.5 : 1,
              }}
            >
              →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/ChatPanel/ChatPanel.tsx frontend/src/components/ChatPanel/ChatMessage.tsx
git commit -m "feat: add ChatPanel with streaming, actions, and connection status"
```

---

## Task 8: Auth Guard & App Layout Restructure

**Files:**
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/components/FlowEditor/TopBar.tsx`

- [ ] **Step 1: Rewrite App.tsx with auth guard and new layout**

Replace entire `frontend/src/App.tsx`:

```tsx
import { useEffect, useState, useCallback } from "react";
import { FlowEditor } from "./components/FlowEditor/FlowEditor";
import { PropertiesPanel } from "./components/FlowEditor/panels/PropertiesPanel";
import { ToolCatalog } from "./components/FlowEditor/panels/ToolCatalog";
import { TopBar } from "./components/FlowEditor/TopBar";
import { ExecutionView } from "./components/ExecutionView/ExecutionView";
import { ChatPanel } from "./components/ChatPanel/ChatPanel";
import { LoginPage } from "./components/Auth/LoginPage";
import { useFlowStore } from "./stores/flowStore";
import { useWebSocket } from "./hooks/useWebSocket";
import { supabase } from "./lib/supabase";
import { colors } from "./styles/tokens";
import type { Session } from "@supabase/supabase-js";

export default function App() {
  const { setNodes, setEdges } = useFlowStore();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"editor" | "execution">("editor");
  const [executionId, setExecutionId] = useState<string | null>(null);

  // Auth state
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  // WebSocket message handler
  const handleWsMessage = useCallback((msg: Record<string, unknown>) => {
    const chatHandler = (window as any).__chatPanelOnMessage;
    if (msg.type === "chat_token" || msg.type === "chat_done" || msg.type === "error") {
      chatHandler?.(msg);
    } else if (msg.type === "exec_status" || msg.type === "exec_log" || msg.type === "exec_complete") {
      const execHandler = (window as any).__execViewOnMessage;
      execHandler?.(msg);
    }
  }, []);

  const { send, status } = useWebSocket({
    token: session?.access_token || "",
    onMessage: handleWsMessage,
  });

  const handleExecutionStart = (id: string) => {
    setExecutionId(id);
    setActiveTab("execution");
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", background: colors.bg, color: colors.textMuted }}>
        Loading...
      </div>
    );
  }

  if (!session) {
    return <LoginPage onLogin={() => {}} />;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh", background: colors.bg }}>
      <TopBar onExecutionStart={handleExecutionStart} onLogout={handleLogout} wsSend={send} />

      <div style={{ background: colors.panel, borderBottom: `1px solid ${colors.card}`, padding: "0 16px", display: "flex" }}>
        <div
          onClick={() => setActiveTab("editor")}
          style={{
            padding: "8px 16px",
            color: activeTab === "editor" ? colors.accent : colors.textMuted,
            borderBottom: activeTab === "editor" ? `2px solid ${colors.accent}` : "2px solid transparent",
            fontSize: 13,
            fontWeight: 500,
            cursor: "pointer",
          }}
        >
          Visual Editor
        </div>
        <div
          onClick={() => setActiveTab("execution")}
          style={{
            padding: "8px 16px",
            color: activeTab === "execution" ? colors.accent : colors.textMuted,
            borderBottom: activeTab === "execution" ? `2px solid ${colors.accent}` : "2px solid transparent",
            fontSize: 13,
            cursor: "pointer",
          }}
        >
          Execution
        </div>
      </div>

      <div style={{ flex: 1, display: "flex" }}>
        {activeTab === "editor" ? (
          <>
            <ChatPanel send={send} status={status} />
            <div style={{ flex: 1 }}>
              <FlowEditor />
            </div>
            <div style={{ width: 240, background: colors.panel, borderLeft: `1px solid ${colors.card}`, overflowY: "auto" }}>
              <PropertiesPanel />
              <ToolCatalog />
            </div>
          </>
        ) : executionId ? (
          <ExecutionView executionId={executionId} />
        ) : (
          <div style={{ padding: 16, color: colors.textMuted }}>아직 실행 결과가 없습니다</div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Update TopBar with logout and mini toolbar**

Replace entire `frontend/src/components/FlowEditor/TopBar.tsx`:

```tsx
import { useState } from "react";
import { crewsApi } from "../../api/client";
import { useFlowStore } from "../../stores/flowStore";
import { colors, spacing } from "../../styles/tokens";

interface TopBarProps {
  onExecutionStart: (executionId: string) => void;
  onLogout: () => void;
  wsSend: (msg: Record<string, unknown>) => void;
}

export function TopBar({ onExecutionStart, onLogout, wsSend }: TopBarProps) {
  const { crew, nodes, edges, setCrew, addNode } = useFlowStore();
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      const flowJson = {
        nodes: nodes.map((n) => ({ id: n.id, type: n.type!, position: n.position, data: n.data })),
        edges: edges.map((e) => ({ id: e.id, source: e.source, target: e.target })),
      };

      if (crew) {
        const updated = await crewsApi.update(crew.id, { flow_json: flowJson });
        setCrew(updated);
      } else {
        const created = await crewsApi.create({ name: "Untitled Crew" });
        const updated = await crewsApi.update(created.id, { flow_json: flowJson });
        setCrew(updated);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRun = async () => {
    if (!crew) await handleSave();
    if (!crew) return;
    setRunning(true);
    wsSend({ type: "execute", crew_id: crew.id });
    onExecutionStart(crew.id);
    setRunning(false);
  };

  const buttonStyle = (bg: string, color: string) => ({
    background: bg,
    color,
    border: `1px solid ${colors.card}`,
    borderRadius: 6,
    padding: `${spacing.xs}px ${spacing.md}px`,
    cursor: "pointer",
    fontSize: 12,
  });

  return (
    <header
      style={{
        background: colors.panel,
        borderBottom: `1px solid ${colors.card}`,
        padding: `${spacing.sm}px ${spacing.lg}px`,
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: spacing.lg }}>
        <span style={{ fontWeight: "bold", color: colors.accent, fontSize: 15 }}>Athens</span>
        <span style={{ color: colors.text, borderLeft: `1px solid ${colors.card}`, paddingLeft: spacing.lg, fontSize: 13 }}>
          {crew?.name || "Untitled Crew"}
        </span>
      </div>

      <div style={{ display: "flex", gap: spacing.sm, alignItems: "center" }}>
        {/* Mini node toolbar */}
        <button onClick={() => addNode("agent", {})} style={buttonStyle(colors.card, "#3b82f6")}>
          + Agent
        </button>
        <button onClick={() => addNode("task", {})} style={buttonStyle(colors.card, "#10b981")}>
          + Task
        </button>

        <div style={{ width: 1, height: 20, background: colors.card }} />

        <button onClick={handleSave} disabled={saving} style={buttonStyle("transparent", colors.text)}>
          {saving ? "저장 중..." : "저장"}
        </button>
        <button onClick={handleRun} disabled={running} style={buttonStyle(colors.accent, "white")}>
          {running ? "실행 중..." : "▶ 실행"}
        </button>

        <div style={{ width: 1, height: 20, background: colors.card }} />

        <button onClick={onLogout} style={buttonStyle("transparent", colors.textMuted)}>
          로그아웃
        </button>
      </div>
    </header>
  );
}
```

- [ ] **Step 3: Remove NodePalette import from FlowEditor.tsx**

No change needed — `FlowEditor.tsx` doesn't import `NodePalette`. It's imported in `App.tsx` which is already replaced.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/App.tsx frontend/src/components/FlowEditor/TopBar.tsx
git commit -m "feat: add auth guard, dark theme layout, ChatPanel integration"
```

---

## Task 9: ExecutionView WebSocket Integration

**Files:**
- Modify: `frontend/src/components/ExecutionView/ExecutionView.tsx`

- [ ] **Step 1: Rewrite ExecutionView to use WebSocket**

Replace entire `frontend/src/components/ExecutionView/ExecutionView.tsx`:

```tsx
import { useEffect, useState, useCallback } from "react";
import { colors, spacing, fonts } from "../../styles/tokens";

interface LogEntry {
  agent: string;
  log: string;
  timestamp: string;
}

export function ExecutionView({ executionId }: { executionId: string }) {
  const [status, setStatus] = useState<string>("running");
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [outputs, setOutputs] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleWsMessage = useCallback((msg: Record<string, unknown>) => {
    if (msg.type === "exec_status") {
      setStatus(msg.status as string);
    } else if (msg.type === "exec_log") {
      setLogs((prev) => [
        ...prev,
        { agent: msg.agent as string, log: msg.log as string, timestamp: new Date().toISOString() },
      ]);
    } else if (msg.type === "exec_complete") {
      setStatus("completed");
      setOutputs(msg.outputs as Record<string, unknown>);
    } else if (msg.type === "error") {
      setStatus("failed");
      setError(msg.message as string);
    }
  }, []);

  useEffect(() => {
    (window as any).__execViewOnMessage = handleWsMessage;
    return () => {
      delete (window as any).__execViewOnMessage;
    };
  }, [handleWsMessage]);

  const statusColor =
    status === "completed" ? colors.success : status === "failed" ? colors.error : colors.warning;

  return (
    <div style={{ padding: spacing.lg, overflowY: "auto", height: "100%", background: colors.bg, color: colors.text }}>
      <h3 style={{ margin: `0 0 ${spacing.md}px`, fontSize: 15, color: colors.text }}>실행 결과</h3>
      <div style={{ marginBottom: spacing.md }}>
        <span
          style={{
            display: "inline-block",
            padding: `2px ${spacing.sm}px`,
            borderRadius: 4,
            fontSize: 12,
            fontWeight: 500,
            background: `${statusColor}22`,
            color: statusColor,
          }}
        >
          {status}
        </span>
      </div>

      {/* Logs */}
      {logs.length > 0 && (
        <div style={{ marginBottom: spacing.md }}>
          <div style={{ fontSize: 12, color: colors.textMuted, marginBottom: spacing.xs }}>실행 로그</div>
          {logs.map((log, i) => (
            <div
              key={i}
              style={{
                background: colors.card,
                borderRadius: 6,
                padding: spacing.sm,
                marginBottom: spacing.xs,
                fontSize: 12,
                fontFamily: fonts.mono,
              }}
            >
              <span style={{ color: colors.accent, marginRight: spacing.sm }}>[{log.agent}]</span>
              <span style={{ color: colors.text }}>{log.log}</span>
            </div>
          ))}
        </div>
      )}

      {outputs && (
        <div style={{ marginBottom: spacing.md }}>
          <div style={{ fontSize: 12, color: colors.textMuted, marginBottom: spacing.xs }}>출력</div>
          <pre
            style={{
              background: colors.card,
              borderRadius: 8,
              padding: spacing.md,
              fontSize: 12,
              fontFamily: fonts.mono,
              whiteSpace: "pre-wrap",
              maxHeight: 300,
              overflow: "auto",
              color: colors.text,
            }}
          >
            {JSON.stringify(outputs, null, 2)}
          </pre>
        </div>
      )}

      {error && (
        <div>
          <div style={{ fontSize: 12, color: colors.error, marginBottom: spacing.xs }}>에러</div>
          <pre
            style={{
              background: `${colors.error}11`,
              border: `1px solid ${colors.error}33`,
              borderRadius: 8,
              padding: spacing.md,
              fontSize: 12,
              fontFamily: fonts.mono,
              whiteSpace: "pre-wrap",
              color: colors.error,
            }}
          >
            {error}
          </pre>
        </div>
      )}

      {status === "running" && logs.length === 0 && (
        <div style={{ color: colors.textMuted, fontSize: 13 }}>실행 대기 중...</div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/ExecutionView/ExecutionView.tsx
git commit -m "feat: replace polling with WebSocket in ExecutionView"
```

---

## Task 10: Integration Test & Cleanup

**Files:**
- Run all tests
- Update `.context/progress.md`

- [ ] **Step 1: Run all backend tests**

Run: `cd backend && .venv/bin/python -m pytest tests/ --override-ini="addopts=" -v`
Expected: All tests PASS

- [ ] **Step 2: Run all frontend tests**

Run: `cd frontend && npx vitest run`
Expected: All tests PASS

- [ ] **Step 3: Verify frontend builds**

Run: `cd frontend && npm run build`
Expected: Build succeeds with no errors

- [ ] **Step 4: Update progress file**

Update `.context/progress.md` with Phase 2 completion status.

- [ ] **Step 5: Final commit**

```bash
git add .context/progress.md
git commit -m "docs: update progress with Phase 2 implementation status"
```

---

## Parallelization Strategy

```
Lane A: Task 1 (deps) → Task 4 (ChatService) → Task 5 (WebSocket backend)
Lane B: Task 2 (tokens/vitest) → Task 3 (store) → Task 6 (WS hook) → Task 7 (ChatPanel)
Lane C: Task 8 (auth/layout) + Task 9 (exec view) — depends on A + B
Lane D: Task 10 (integration) — depends on all

Launch A + B in parallel. Then C. Then D.
```
