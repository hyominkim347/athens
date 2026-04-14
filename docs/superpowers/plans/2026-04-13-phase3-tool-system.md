# Phase 3: Tool System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enable CrewAI agents to use real tools (web search, file read/write, scraping) via the visual workflow editor.

**Architecture:** Single TOOL_REGISTRY dict serves both the catalog API and the FlowConverter. Frontend stores tool.type strings in node.data.tools. Converter reads these, instantiates tool objects via factory functions, and passes them to CrewAI Agent(tools=[...]). Unknown/failed tools skip gracefully with user notification.

**Tech Stack:** crewai-tools (vendored at lib/crewai-tools), FastAPI, React/Zustand, Vitest, pytest

---

## File Map

| File | Action | Responsibility |
|------|--------|---------------|
| `backend/app/tools.py` | **Create** | TOOL_REGISTRY definition + helper functions |
| `backend/app/core/converter.py` | **Modify** | Read node.data.tools, instantiate via registry, pass to Agent |
| `backend/app/api/tools.py` | **Modify** | Serve catalog from TOOL_REGISTRY (remove hardcoded list) |
| `backend/app/services/chat_service.py` | **Modify** | Inject available tool list into system prompt |
| `backend/app/config.py` | **Modify** | Add serper_api_key setting |
| `backend/tests/test_tools.py` | **Create** | Tests for TOOL_REGISTRY and catalog API |
| `backend/tests/test_converter.py` | **Modify** | Add tool integration tests |
| `frontend/src/components/FlowEditor/panels/ToolCatalog.tsx` | **Modify** | Use tool.type as key |
| `frontend/src/components/FlowEditor/panels/PropertiesPanel.tsx` | **Modify** | Show assigned tools read-only |
| `frontend/src/components/FlowEditor/panels/__tests__/ToolCatalog.test.tsx` | **Create** | ToolCatalog toggle tests |
| `frontend/src/components/FlowEditor/panels/__tests__/PropertiesPanel.test.tsx` | **Create** | PropertiesPanel tool display tests |

---

### Task 1: Install crewai-tools dependency

**Files:**
- Modify: `backend/app/config.py`

- [ ] **Step 1: Install crewai-tools from vendored source**

```bash
cd /Users/kimhyomin/conductor/workspaces/crewai/almaty
pip install -e lib/crewai-tools
```

- [ ] **Step 2: Verify import works**

```bash
python3 -c "from crewai_tools import SerperDevTool, FileReadTool, FileWriterTool, ScrapeWebsiteTool; print('OK')"
```

Expected: `OK`

- [ ] **Step 3: Install beautifulsoup4 (ScrapeWebsiteTool dependency)**

```bash
pip install beautifulsoup4
```

- [ ] **Step 4: Add serper_api_key to config**

Modify `backend/app/config.py`:

```python
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    supabase_url: str = ""
    supabase_key: str = ""
    openai_api_key: str = ""
    serper_api_key: str = ""
    cors_origins: list[str] = ["http://localhost:5173"]

    model_config = {"env_file": ".env"}


settings = Settings()
```

- [ ] **Step 5: Commit**

```bash
git add backend/app/config.py
git commit -m "chore: install crewai-tools and add serper_api_key config"
```

---

### Task 2: Create TOOL_REGISTRY

**Files:**
- Create: `backend/app/tools.py`
- Create: `backend/tests/test_tools.py`

- [ ] **Step 1: Write failing test for TOOL_REGISTRY**

Create `backend/tests/test_tools.py`:

```python
from app.tools import TOOL_REGISTRY, get_catalog, create_tool


def test_registry_has_four_tools():
    assert len(TOOL_REGISTRY) == 4
    types = [t["type"] for t in TOOL_REGISTRY]
    assert "SerperDevTool" in types
    assert "FileReadTool" in types
    assert "FileWriterTool" in types
    assert "ScrapeWebsiteTool" in types


def test_registry_entries_have_required_fields():
    for entry in TOOL_REGISTRY:
        assert "type" in entry
        assert "name" in entry
        assert "description" in entry
        assert "category" in entry
        assert "factory" in entry
        assert callable(entry["factory"])


def test_get_catalog_excludes_factory():
    catalog = get_catalog()
    for item in catalog:
        assert "factory" not in item
        assert "type" in item
        assert "name" in item


def test_create_tool_known_type():
    tool = create_tool("FileReadTool")
    assert tool is not None


def test_create_tool_unknown_type():
    tool = create_tool("NonExistentTool")
    assert tool is None


def test_create_tool_caching():
    cache = {}
    tool1 = create_tool("FileReadTool", cache=cache)
    tool2 = create_tool("FileReadTool", cache=cache)
    assert tool1 is tool2
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd /Users/kimhyomin/conductor/workspaces/crewai/almaty
python -m pytest backend/tests/test_tools.py -v
```

Expected: FAIL — `ModuleNotFoundError: No module named 'app.tools'`

- [ ] **Step 3: Implement TOOL_REGISTRY**

Create `backend/app/tools.py`:

```python
from __future__ import annotations

import logging
from typing import Any

logger = logging.getLogger(__name__)


def _make_registry() -> list[dict[str, Any]]:
    """Build tool registry. Imports are inside the function so missing
    optional deps don't crash the entire module."""
    from crewai_tools import (
        FileReadTool,
        FileWriterTool,
        ScrapeWebsiteTool,
        SerperDevTool,
    )

    return [
        {
            "type": "SerperDevTool",
            "name": "웹 검색",
            "description": "Search the web using Serper API",
            "category": "Search",
            "factory": lambda: SerperDevTool(),
        },
        {
            "type": "FileReadTool",
            "name": "파일 읽기",
            "description": "Read content from a file",
            "category": "File",
            "factory": lambda: FileReadTool(),
        },
        {
            "type": "FileWriterTool",
            "name": "파일 쓰기",
            "description": "Write content to a file",
            "category": "File",
            "factory": lambda: FileWriterTool(),
        },
        {
            "type": "ScrapeWebsiteTool",
            "name": "웹 스크래핑",
            "description": "Scrape content from a website URL",
            "category": "Search",
            "factory": lambda: ScrapeWebsiteTool(),
        },
    ]


TOOL_REGISTRY = _make_registry()

_FACTORY_MAP: dict[str, Any] = {entry["type"]: entry["factory"] for entry in TOOL_REGISTRY}


def get_catalog() -> list[dict[str, str]]:
    """Return tool metadata for the catalog API (no factory exposed)."""
    return [
        {
            "type": entry["type"],
            "name": entry["name"],
            "description": entry["description"],
            "category": entry["category"],
        }
        for entry in TOOL_REGISTRY
    ]


def create_tool(tool_type: str, cache: dict | None = None) -> Any | None:
    """Instantiate a tool by type string. Returns None for unknown types.

    If cache dict is provided, reuses existing instances for the same type.
    """
    if cache is not None and tool_type in cache:
        return cache[tool_type]

    factory = _FACTORY_MAP.get(tool_type)
    if factory is None:
        logger.warning("Unknown tool type: %s — skipping", tool_type)
        return None

    try:
        tool = factory()
    except Exception:
        logger.warning("Failed to create tool %s — skipping", tool_type, exc_info=True)
        return None

    if cache is not None:
        cache[tool_type] = tool
    return tool


def get_available_tool_types() -> list[str]:
    """Return list of available tool type strings (for system prompt injection)."""
    return [f"{e['type']} ({e['name']})" for e in TOOL_REGISTRY]
```

- [ ] **Step 4: Run tests**

```bash
python -m pytest backend/tests/test_tools.py -v
```

Expected: 6 PASS

- [ ] **Step 5: Commit**

```bash
git add backend/app/tools.py backend/tests/test_tools.py
git commit -m "feat: add TOOL_REGISTRY with 4 tools and factory functions"
```

---

### Task 3: Wire TOOL_REGISTRY into catalog API

**Files:**
- Modify: `backend/app/api/tools.py`

- [ ] **Step 1: Update tools API to use registry**

Replace `backend/app/api/tools.py`:

```python
from __future__ import annotations

from fastapi import APIRouter

from app.models.schemas import ToolInfo
from app.tools import get_catalog

router = APIRouter(prefix="/api/tools", tags=["tools"])


@router.get("/catalog", response_model=list[ToolInfo])
def get_tool_catalog():
    return get_catalog()
```

- [ ] **Step 2: Run existing test to verify no regression**

```bash
python -m pytest backend/tests/ -v
```

Expected: All existing tests PASS

- [ ] **Step 3: Commit**

```bash
git add backend/app/api/tools.py
git commit -m "refactor: serve tool catalog from TOOL_REGISTRY"
```

---

### Task 4: Add tool instantiation to FlowConverter

**Files:**
- Modify: `backend/app/core/converter.py`
- Modify: `backend/tests/test_converter.py`

- [ ] **Step 1: Write failing tests for tool integration**

Add to `backend/tests/test_converter.py`:

```python
from unittest.mock import patch, MagicMock


def test_agent_with_tools_gets_tool_instances():
    """Agent nodes with tools in data get CrewAI tool instances."""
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

    mock_tool = MagicMock()
    with patch("app.core.converter.create_tool", return_value=mock_tool):
        crew = FlowConverter(flow).to_crew()

    assert len(crew.agents[0].tools) == 1
    assert crew.agents[0].tools[0] is mock_tool


def test_agent_with_unknown_tool_skips():
    """Unknown tool types are skipped, agent still created."""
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
    """Agent without tools field works as before (empty tools list)."""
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
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
python -m pytest backend/tests/test_converter.py -v -k "tools"
```

Expected: FAIL

- [ ] **Step 3: Update FlowConverter to instantiate tools**

Replace `backend/app/core/converter.py`:

```python
from __future__ import annotations

from crewai import Agent, Crew, Process, Task

from app.models.schemas import FlowJSON
from app.tools import create_tool


class FlowConverter:
    """Converts a FlowJSON (GUI node graph) into CrewAI objects."""

    def __init__(self, flow: FlowJSON) -> None:
        self.flow = flow

    def to_crew(self) -> Crew:
        agent_nodes = [n for n in self.flow.nodes if n.type == "agent"]
        task_nodes = [n for n in self.flow.nodes if n.type == "task"]

        if not agent_nodes or not task_nodes:
            raise ValueError("Flow must contain at least one agent and one task")

        # Tool instance cache — same type reused across agents
        tool_cache: dict = {}

        # Build agents keyed by node id
        agents: dict[str, Agent] = {}
        for node in agent_nodes:
            tool_types = node.data.get("tools", [])
            tools = []
            for tool_type in tool_types:
                tool = create_tool(tool_type, cache=tool_cache)
                if tool is not None:
                    tools.append(tool)

            agents[node.id] = Agent(
                role=node.data["role"],
                goal=node.data["goal"],
                backstory=node.data["backstory"],
                llm=node.data.get("llm", "gpt-4o"),
                tools=tools,
                verbose=False,
            )

        # Build edge map: source → [targets]
        edge_map: dict[str, list[str]] = {}
        for edge in self.flow.edges:
            edge_map.setdefault(edge.source, []).append(edge.target)

        # Assign agents to tasks via edges (agent → task)
        task_agent_map: dict[str, Agent] = {}
        for agent_id, agent in agents.items():
            for target_id in edge_map.get(agent_id, []):
                if target_id in {n.id for n in task_nodes}:
                    task_agent_map[target_id] = agent

        # Build tasks in order of appearance
        tasks: list[Task] = []
        for node in task_nodes:
            tasks.append(
                Task(
                    description=node.data["description"],
                    expected_output=node.data["expected_output"],
                    agent=task_agent_map.get(node.id),
                )
            )

        return Crew(
            agents=list(agents.values()),
            tasks=tasks,
            process=Process.sequential,
            verbose=False,
        )
```

- [ ] **Step 4: Run all converter tests**

```bash
python -m pytest backend/tests/test_converter.py -v
```

Expected: All PASS (existing + 3 new)

- [ ] **Step 5: Commit**

```bash
git add backend/app/core/converter.py backend/tests/test_converter.py
git commit -m "feat: wire tool instantiation into FlowConverter"
```

---

### Task 5: Inject tool list into chat system prompt

**Files:**
- Modify: `backend/app/services/chat_service.py`

- [ ] **Step 1: Write failing test**

Add to `backend/tests/test_chat_service.py`:

```python
def test_system_prompt_includes_available_tools():
    service = ChatService(api_key="test")
    prompt = service.build_system_prompt([])
    assert "SerperDevTool" in prompt
    assert "FileReadTool" in prompt
    assert "FileWriterTool" in prompt
    assert "ScrapeWebsiteTool" in prompt
```

- [ ] **Step 2: Run test to verify it fails**

```bash
python -m pytest backend/tests/test_chat_service.py::test_system_prompt_includes_available_tools -v
```

Expected: FAIL — tool names not in prompt

- [ ] **Step 3: Update system prompt**

In `backend/app/services/chat_service.py`, add import at top:

```python
from app.tools import get_available_tool_types
```

Replace the `SYSTEM_PROMPT_TEMPLATE` string (line 90-103):

```python
SYSTEM_PROMPT_TEMPLATE = """너는 CrewAI 기반 AI Agent 플로우 디자이너다. 사용자가 자동화 워크플로우를 요청하면 완전한 crew를 설계하라.

현재 캔버스 상태:
{canvas_state}

사용 가능한 도구:
{available_tools}

규칙:
- 워크플로우 요청 시 Agent와 그에 대응하는 Task를 반드시 함께 생성하라
- 각 Agent에는 구체적인 role, goal, backstory를 부여하라
- Agent 생성 시 tools 필드에 위 도구의 type명을 정확히 사용하라 (예: ["SerperDevTool", "FileReadTool"])
- 위 목록에 없는 도구 이름을 사용하지 마라
- 각 Agent마다 반드시 1개 이상의 Task를 create_task로 생성하고, agent_role에 해당 Agent의 role을 정확히 넣어라
- 최소 2-3개의 Agent와 각각의 Task를 만들어 협업 구조를 설계하라
- Agent를 먼저 모두 생성한 뒤 Task를 생성하라 (순서 중요)
- 단순 질문에는 텍스트로 답하고, 생성 요청에만 function을 호출하라
- 기존 노드를 수정할 때는 update_node에 정확한 node ID를 넣어
- 노드를 삭제할 때는 delete_node에 정확한 node ID를 넣어"""
```

Update `build_system_prompt` method:

```python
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
```

- [ ] **Step 4: Run all chat service tests**

```bash
python -m pytest backend/tests/test_chat_service.py -v
```

Expected: All PASS

- [ ] **Step 5: Commit**

```bash
git add backend/app/services/chat_service.py backend/tests/test_chat_service.py
git commit -m "feat: inject available tool list into chat system prompt"
```

---

### Task 6: Frontend — ToolCatalog uses tool.type

**Files:**
- Modify: `frontend/src/components/FlowEditor/panels/ToolCatalog.tsx`
- Create: `frontend/src/components/FlowEditor/panels/__tests__/ToolCatalog.test.tsx`

- [ ] **Step 1: Write failing tests**

Create `frontend/src/components/FlowEditor/panels/__tests__/ToolCatalog.test.tsx`:

```tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ToolCatalog } from "../ToolCatalog";
import { useFlowStore } from "../../../../stores/flowStore";
import type { Node } from "@xyflow/react";
import type { FlowNodeData } from "../../../../types/flow";

// Mock the API
vi.mock("../../../../api/client", () => ({
  toolsApi: {
    catalog: () =>
      Promise.resolve([
        { type: "SerperDevTool", name: "웹 검색", description: "Search", category: "Search" },
        { type: "FileReadTool", name: "파일 읽기", description: "Read files", category: "File" },
      ]),
  },
}));

describe("ToolCatalog", () => {
  beforeEach(() => {
    useFlowStore.setState({
      nodes: [
        {
          id: "a1",
          type: "agent",
          position: { x: 0, y: 0 },
          data: { role: "Researcher", tools: [] },
        },
      ] as Node<FlowNodeData>[],
      edges: [],
      selectedNodeId: "a1",
    });
  });

  it("adds tool.type (not tool.name) when clicked", async () => {
    render(<ToolCatalog />);

    // Wait for catalog to load
    const toolItem = await screen.findByText("웹 검색");
    fireEvent.click(toolItem);

    const node = useFlowStore.getState().nodes[0];
    const tools = node.data.tools as string[];
    expect(tools).toContain("SerperDevTool");
    expect(tools).not.toContain("웹 검색");
  });

  it("removes tool.type when clicking active tool", async () => {
    useFlowStore.setState({
      nodes: [
        {
          id: "a1",
          type: "agent",
          position: { x: 0, y: 0 },
          data: { role: "Researcher", tools: ["SerperDevTool"] },
        },
      ] as Node<FlowNodeData>[],
      selectedNodeId: "a1",
    });

    render(<ToolCatalog />);

    const toolItem = await screen.findByText("웹 검색");
    fireEvent.click(toolItem);

    const node = useFlowStore.getState().nodes[0];
    const tools = node.data.tools as string[];
    expect(tools).not.toContain("SerperDevTool");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd /Users/kimhyomin/conductor/workspaces/crewai/almaty/frontend
npx vitest run src/components/FlowEditor/panels/__tests__/ToolCatalog.test.tsx
```

Expected: FAIL — ToolCatalog uses tool.name not tool.type

- [ ] **Step 3: Update ToolCatalog to use tool.type**

In `frontend/src/components/FlowEditor/panels/ToolCatalog.tsx`, make these changes:

Change line 17 (agentTools check):
```tsx
  const agentTools = (selectedNode?.data?.tools as string[]) || [];
```
This stays the same — it reads tool.type strings now.

Change line 19-26 (handleToolClick to use tool.type):
```tsx
  const handleToolClick = (toolType: string) => {
    if (!isAgentSelected || !selectedNodeId) return;
    const current = (selectedNode?.data?.tools as string[]) || [];
    if (current.includes(toolType)) {
      updateNodeData(selectedNodeId, { tools: current.filter((t) => t !== toolType) });
    } else {
      updateNodeData(selectedNodeId, { tools: [...current, toolType] });
    }
  };
```

Change line 50 (isActive check):
```tsx
            const isActive = agentTools.includes(tool.type);
```

Change line 54 (onClick):
```tsx
                onClick={() => handleToolClick(tool.type)}
```

- [ ] **Step 4: Run tests**

```bash
npx vitest run src/components/FlowEditor/panels/__tests__/ToolCatalog.test.tsx
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/FlowEditor/panels/ToolCatalog.tsx frontend/src/components/FlowEditor/panels/__tests__/ToolCatalog.test.tsx
git commit -m "feat: ToolCatalog stores tool.type instead of tool.name"
```

---

### Task 7: Frontend — PropertiesPanel shows assigned tools

**Files:**
- Modify: `frontend/src/components/FlowEditor/panels/PropertiesPanel.tsx`
- Create: `frontend/src/components/FlowEditor/panels/__tests__/PropertiesPanel.test.tsx`

- [ ] **Step 1: Write failing test**

Create `frontend/src/components/FlowEditor/panels/__tests__/PropertiesPanel.test.tsx`:

```tsx
import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { PropertiesPanel } from "../PropertiesPanel";
import { useFlowStore } from "../../../../stores/flowStore";
import type { Node } from "@xyflow/react";
import type { FlowNodeData } from "../../../../types/flow";

describe("PropertiesPanel", () => {
  it("shows assigned tools for agent node", () => {
    useFlowStore.setState({
      nodes: [
        {
          id: "a1",
          type: "agent",
          position: { x: 0, y: 0 },
          data: { role: "Researcher", goal: "Find", backstory: "Expert", tools: ["SerperDevTool", "FileReadTool"] },
        },
      ] as Node<FlowNodeData>[],
      selectedNodeId: "a1",
    });

    render(<PropertiesPanel />);

    expect(screen.getByText("SerperDevTool")).toBeTruthy();
    expect(screen.getByText("FileReadTool")).toBeTruthy();
  });

  it("shows no tools section when agent has no tools", () => {
    useFlowStore.setState({
      nodes: [
        {
          id: "a1",
          type: "agent",
          position: { x: 0, y: 0 },
          data: { role: "Researcher", goal: "Find", backstory: "Expert" },
        },
      ] as Node<FlowNodeData>[],
      selectedNodeId: "a1",
    });

    render(<PropertiesPanel />);

    expect(screen.queryByText("할당된 도구")).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx vitest run src/components/FlowEditor/panels/__tests__/PropertiesPanel.test.tsx
```

Expected: FAIL — PropertiesPanel doesn't show tools

- [ ] **Step 3: Add tool display to PropertiesPanel**

In `frontend/src/components/FlowEditor/panels/PropertiesPanel.tsx`, after the LLM dropdown `</div>` (line 42) and before the closing `</>` (line 43), add:

```tsx
          {(data.tools as string[] | undefined)?.length ? (
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 4 }}>할당된 도구</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                {(data.tools as string[]).map((t) => (
                  <span
                    key={t}
                    style={{
                      fontSize: 11,
                      background: "rgba(103, 58, 183, 0.08)",
                      color: colors.accent,
                      padding: "2px 8px",
                      borderRadius: 4,
                    }}
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
```

- [ ] **Step 4: Run tests**

```bash
npx vitest run src/components/FlowEditor/panels/__tests__/PropertiesPanel.test.tsx
```

Expected: PASS

- [ ] **Step 5: Run all frontend tests**

```bash
npx vitest run
```

Expected: All PASS

- [ ] **Step 6: Commit**

```bash
git add frontend/src/components/FlowEditor/panels/PropertiesPanel.tsx frontend/src/components/FlowEditor/panels/__tests__/PropertiesPanel.test.tsx
git commit -m "feat: show assigned tools in PropertiesPanel"
```

---

### Task 8: Add tools field to FlowNodeData type

**Files:**
- Modify: `frontend/src/types/flow.ts`

- [ ] **Step 1: Add tools field**

In `frontend/src/types/flow.ts`, add `tools` to `FlowNodeData`:

```typescript
export interface FlowNodeData extends Record<string, unknown> {
  role?: string;
  goal?: string;
  backstory?: string;
  llm?: string;
  description?: string;
  expected_output?: string;
  label?: string;
  tools?: string[];
}
```

- [ ] **Step 2: Run TypeScript check**

```bash
cd /Users/kimhyomin/conductor/workspaces/crewai/almaty/frontend
npx tsc --noEmit
```

Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add frontend/src/types/flow.ts
git commit -m "feat: add tools field to FlowNodeData type"
```

---

### Task 9: Run full test suite and verify

**Files:** None (verification only)

- [ ] **Step 1: Run all backend tests**

```bash
cd /Users/kimhyomin/conductor/workspaces/crewai/almaty
python -m pytest backend/tests/ -v
```

Expected: All PASS (existing + new)

- [ ] **Step 2: Run all frontend tests**

```bash
cd /Users/kimhyomin/conductor/workspaces/crewai/almaty/frontend
npx vitest run
```

Expected: All PASS

- [ ] **Step 3: Run TypeScript check**

```bash
npx tsc --noEmit
```

Expected: No errors

- [ ] **Step 4: Run frontend build**

```bash
npm run build
```

Expected: Build succeeds

- [ ] **Step 5: Final commit if any fixes needed**

```bash
git add -A
git commit -m "fix: address test/build issues from Phase 3"
```
