# Athens MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an MVP web platform where users can visually design and execute CrewAI agent workflows via a browser.

**Architecture:** React frontend with React Flow node editor communicates with a FastAPI backend. The backend stores workflow definitions as JSON in Supabase and converts them to CrewAI objects for execution. CrewAI core is used as-is via editable install.

**Tech Stack:** React + React Flow + TypeScript, FastAPI + Python 3.12, Supabase (PostgreSQL + Auth), CrewAI (local editable install)

---

## File Structure

```
athens-v1/
├── frontend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   ├── index.html
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── api/
│       │   └── client.ts                 # Axios client for FastAPI
│       ├── components/
│       │   ├── FlowEditor/
│       │   │   ├── FlowEditor.tsx        # Main React Flow canvas
│       │   │   ├── nodes/
│       │   │   │   ├── AgentNode.tsx      # Agent node component
│       │   │   │   ├── TaskNode.tsx       # Task node component
│       │   │   │   └── nodeTypes.ts       # Node type registry
│       │   │   ├── panels/
│       │   │   │   ├── NodePalette.tsx    # Left: draggable node palette
│       │   │   │   ├── PropertiesPanel.tsx # Right: selected node settings
│       │   │   │   └── ToolCatalog.tsx    # Right: tool catalog
│       │   │   └── TopBar.tsx            # Top bar with save/run
│       │   ├── ExecutionView/
│       │   │   └── ExecutionView.tsx      # Execution results & logs
│       │   └── Auth/
│       │       └── LoginPage.tsx          # Supabase auth login
│       ├── stores/
│       │   └── flowStore.ts              # Zustand store for flow state
│       ├── types/
│       │   └── flow.ts                   # TypeScript types for nodes/edges
│       └── lib/
│           └── supabase.ts               # Supabase client init
├── backend/
│   ├── pyproject.toml
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py                       # FastAPI app entry
│   │   ├── config.py                     # Settings (env vars)
│   │   ├── api/
│   │   │   ├── __init__.py
│   │   │   ├── crews.py                  # Crew CRUD routes
│   │   │   ├── executions.py             # Execution routes
│   │   │   └── tools.py                  # Tool catalog routes
│   │   ├── core/
│   │   │   ├── __init__.py
│   │   │   └── converter.py              # flow_json → CrewAI objects
│   │   ├── models/
│   │   │   ├── __init__.py
│   │   │   └── schemas.py                # Pydantic request/response models
│   │   └── services/
│   │       ├── __init__.py
│   │       ├── crew_service.py           # Crew CRUD logic
│   │       └── execution_service.py      # CrewAI execution logic
│   └── tests/
│       ├── __init__.py
│       ├── test_converter.py             # Converter unit tests
│       ├── test_crews_api.py             # Crew API integration tests
│       └── test_execution.py             # Execution tests
└── supabase/
    └── migrations/
        └── 001_initial_schema.sql        # Tables + RLS
```

---

### Task 1: Backend 프로젝트 셋업

**Files:**
- Create: `backend/pyproject.toml`
- Create: `backend/app/__init__.py`
- Create: `backend/app/main.py`
- Create: `backend/app/config.py`

- [ ] **Step 1: backend/pyproject.toml 생성**

```toml
[project]
name = "athens-backend"
version = "0.1.0"
requires-python = ">=3.12"
dependencies = [
    "fastapi>=0.115.0",
    "uvicorn[standard]>=0.30.0",
    "supabase>=2.0.0",
    "pydantic>=2.0.0",
    "pydantic-settings>=2.0.0",
    "python-dotenv>=1.0.0",
]

[project.optional-dependencies]
dev = [
    "pytest>=8.0.0",
    "pytest-asyncio>=0.24.0",
    "httpx>=0.27.0",
]

[build-system]
requires = ["hatchling"]
build-backend = "hatchling.build"
```

- [ ] **Step 2: backend/app/config.py 생성**

```python
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    supabase_url: str
    supabase_key: str
    openai_api_key: str = ""
    cors_origins: list[str] = ["http://localhost:5173"]

    model_config = {"env_file": ".env"}


settings = Settings()
```

- [ ] **Step 3: backend/app/main.py 생성**

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings

app = FastAPI(title="Athens API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok"}
```

- [ ] **Step 4: __init__.py 생성**

```bash
touch backend/app/__init__.py
```

- [ ] **Step 5: 의존성 설치 및 서버 실행 확인**

```bash
cd backend && uv pip install -e ".[dev]" && cd ..
cd backend && uvicorn app.main:app --reload --port 8000 &
curl http://localhost:8000/health
# Expected: {"status":"ok"}
kill %1
```

- [ ] **Step 6: 커밋**

```bash
git add backend/
git commit -m "feat: scaffold backend with FastAPI + config"
```

---

### Task 2: Supabase 스키마 + Pydantic 모델

**Files:**
- Create: `supabase/migrations/001_initial_schema.sql`
- Create: `backend/app/models/__init__.py`
- Create: `backend/app/models/schemas.py`

- [ ] **Step 1: SQL 마이그레이션 작성**

```sql
-- supabase/migrations/001_initial_schema.sql

-- Organizations
create table organizations (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    plan text not null default 'free',
    api_keys_encrypted jsonb default '{}',
    created_at timestamptz not null default now()
);

-- Crews (workflow definitions)
create table crews (
    id uuid primary key default gen_random_uuid(),
    org_id uuid not null references organizations(id) on delete cascade,
    name text not null,
    description text default '',
    version int not null default 1,
    process_type text not null default 'sequential',
    flow_json jsonb not null default '{"nodes":[],"edges":[]}',
    status text not null default 'draft',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- Crew executions
create table crew_executions (
    id uuid primary key default gen_random_uuid(),
    crew_id uuid not null references crews(id) on delete cascade,
    status text not null default 'pending',
    inputs jsonb default '{}',
    outputs jsonb,
    logs jsonb default '[]',
    token_usage int default 0,
    error text,
    started_at timestamptz not null default now(),
    finished_at timestamptz
);

-- Tool configurations
create table tool_configs (
    id uuid primary key default gen_random_uuid(),
    org_id uuid not null references organizations(id) on delete cascade,
    tool_type text not null,
    config_json jsonb default '{}',
    credentials_encrypted text,
    created_at timestamptz not null default now()
);

-- Enable RLS
alter table organizations enable row level security;
alter table crews enable row level security;
alter table crew_executions enable row level security;
alter table tool_configs enable row level security;
```

- [ ] **Step 2: Pydantic 스키마 작성**

```python
# backend/app/models/schemas.py
from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, Field


# --- Flow JSON types ---

class FlowNode(BaseModel):
    id: str
    type: str  # "agent" | "task"
    position: dict  # {"x": float, "y": float}
    data: dict  # node-specific config


class FlowEdge(BaseModel):
    id: str
    source: str
    target: str


class FlowJSON(BaseModel):
    nodes: list[FlowNode] = []
    edges: list[FlowEdge] = []


# --- Crew ---

class CrewCreate(BaseModel):
    name: str
    description: str = ""
    process_type: str = "sequential"
    flow_json: FlowJSON = Field(default_factory=FlowJSON)


class CrewUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    process_type: str | None = None
    flow_json: FlowJSON | None = None
    status: str | None = None


class CrewResponse(BaseModel):
    id: uuid.UUID
    org_id: uuid.UUID
    name: str
    description: str
    version: int
    process_type: str
    flow_json: FlowJSON
    status: str
    created_at: datetime
    updated_at: datetime


# --- Execution ---

class ExecutionCreate(BaseModel):
    inputs: dict = {}


class ExecutionResponse(BaseModel):
    id: uuid.UUID
    crew_id: uuid.UUID
    status: str
    inputs: dict
    outputs: dict | None
    logs: list
    token_usage: int
    error: str | None
    started_at: datetime
    finished_at: datetime | None


# --- Tool Catalog ---

class ToolInfo(BaseModel):
    type: str
    name: str
    description: str
    category: str
```

- [ ] **Step 3: __init__.py 생성**

```bash
touch backend/app/models/__init__.py
```

- [ ] **Step 4: 커밋**

```bash
git add supabase/ backend/app/models/
git commit -m "feat: add Supabase schema and Pydantic models"
```

---

### Task 3: 변환 엔진 (flow_json → CrewAI 객체)

**Files:**
- Create: `backend/app/core/__init__.py`
- Create: `backend/app/core/converter.py`
- Create: `backend/tests/__init__.py`
- Create: `backend/tests/test_converter.py`

- [ ] **Step 1: 테스트 작성**

```python
# backend/tests/test_converter.py
import pytest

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
```

- [ ] **Step 2: 테스트가 실패하는지 확인**

```bash
cd backend && python -m pytest tests/test_converter.py -v
# Expected: FAIL — ModuleNotFoundError: No module named 'app.core.converter'
```

- [ ] **Step 3: 변환 엔진 구현**

```python
# backend/app/core/__init__.py
```

```python
# backend/app/core/converter.py
from __future__ import annotations

from crewai import Agent, Crew, Process, Task

from app.models.schemas import FlowJSON


class FlowConverter:
    """Converts a FlowJSON (GUI node graph) into CrewAI objects."""

    def __init__(self, flow: FlowJSON) -> None:
        self.flow = flow

    def to_crew(self) -> Crew:
        agent_nodes = [n for n in self.flow.nodes if n.type == "agent"]
        task_nodes = [n for n in self.flow.nodes if n.type == "task"]

        if not agent_nodes or not task_nodes:
            raise ValueError("Flow must contain at least one agent and one task")

        # Build agents keyed by node id
        agents: dict[str, Agent] = {}
        for node in agent_nodes:
            agents[node.id] = Agent(
                role=node.data["role"],
                goal=node.data["goal"],
                backstory=node.data["backstory"],
                llm=node.data.get("llm", "gpt-4o"),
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

- [ ] **Step 4: 테스트 통과 확인**

```bash
cd backend && python -m pytest tests/test_converter.py -v
# Expected: 3 passed
```

- [ ] **Step 5: 커밋**

```bash
git add backend/app/core/ backend/tests/
git commit -m "feat: add flow_json to CrewAI converter with tests"
```

---

### Task 4: Crew CRUD API

**Files:**
- Create: `backend/app/api/__init__.py`
- Create: `backend/app/api/crews.py`
- Create: `backend/app/services/__init__.py`
- Create: `backend/app/services/crew_service.py`
- Modify: `backend/app/main.py`
- Create: `backend/tests/test_crews_api.py`

- [ ] **Step 1: crew_service 작성**

```python
# backend/app/services/__init__.py
```

```python
# backend/app/services/crew_service.py
from __future__ import annotations

import uuid

from supabase import Client

from app.models.schemas import CrewCreate, CrewUpdate


class CrewService:
    def __init__(self, db: Client) -> None:
        self.db = db

    def list_crews(self, org_id: uuid.UUID) -> list[dict]:
        result = (
            self.db.table("crews")
            .select("*")
            .eq("org_id", str(org_id))
            .order("created_at", desc=True)
            .execute()
        )
        return result.data

    def get_crew(self, crew_id: uuid.UUID) -> dict | None:
        result = (
            self.db.table("crews")
            .select("*")
            .eq("id", str(crew_id))
            .single()
            .execute()
        )
        return result.data

    def create_crew(self, org_id: uuid.UUID, data: CrewCreate) -> dict:
        result = (
            self.db.table("crews")
            .insert(
                {
                    "org_id": str(org_id),
                    "name": data.name,
                    "description": data.description,
                    "process_type": data.process_type,
                    "flow_json": data.flow_json.model_dump(),
                }
            )
            .execute()
        )
        return result.data[0]

    def update_crew(self, crew_id: uuid.UUID, data: CrewUpdate) -> dict:
        update_data = data.model_dump(exclude_none=True)
        if "flow_json" in update_data:
            update_data["flow_json"] = data.flow_json.model_dump()
        result = (
            self.db.table("crews")
            .update(update_data)
            .eq("id", str(crew_id))
            .execute()
        )
        return result.data[0]

    def delete_crew(self, crew_id: uuid.UUID) -> None:
        self.db.table("crews").delete().eq("id", str(crew_id)).execute()
```

- [ ] **Step 2: API 라우터 작성**

```python
# backend/app/api/__init__.py
```

```python
# backend/app/api/crews.py
from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException

from app.models.schemas import CrewCreate, CrewResponse, CrewUpdate
from app.services.crew_service import CrewService
from app.dependencies import get_crew_service

router = APIRouter(prefix="/api/crews", tags=["crews"])

# MVP: hardcoded org_id (single tenant)
DEFAULT_ORG_ID = uuid.UUID("00000000-0000-0000-0000-000000000001")


@router.get("", response_model=list[CrewResponse])
def list_crews(service: CrewService = Depends(get_crew_service)):
    return service.list_crews(DEFAULT_ORG_ID)


@router.post("", response_model=CrewResponse, status_code=201)
def create_crew(
    data: CrewCreate,
    service: CrewService = Depends(get_crew_service),
):
    return service.create_crew(DEFAULT_ORG_ID, data)


@router.get("/{crew_id}", response_model=CrewResponse)
def get_crew(
    crew_id: uuid.UUID,
    service: CrewService = Depends(get_crew_service),
):
    crew = service.get_crew(crew_id)
    if not crew:
        raise HTTPException(status_code=404, detail="Crew not found")
    return crew


@router.put("/{crew_id}", response_model=CrewResponse)
def update_crew(
    crew_id: uuid.UUID,
    data: CrewUpdate,
    service: CrewService = Depends(get_crew_service),
):
    return service.update_crew(crew_id, data)


@router.delete("/{crew_id}", status_code=204)
def delete_crew(
    crew_id: uuid.UUID,
    service: CrewService = Depends(get_crew_service),
):
    service.delete_crew(crew_id)
```

- [ ] **Step 3: dependencies.py 생성 (DI)**

```python
# backend/app/dependencies.py
from supabase import create_client

from app.config import settings
from app.services.crew_service import CrewService


def get_supabase():
    return create_client(settings.supabase_url, settings.supabase_key)


def get_crew_service():
    return CrewService(get_supabase())
```

- [ ] **Step 4: main.py에 라우터 등록**

`backend/app/main.py` 끝에 추가:

```python
from app.api.crews import router as crews_router

app.include_router(crews_router)
```

- [ ] **Step 5: API 테스트 작성**

```python
# backend/tests/test_crews_api.py
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
```

- [ ] **Step 6: 테스트 실행**

```bash
cd backend && python -m pytest tests/test_crews_api.py -v
# Expected: 1 passed
```

- [ ] **Step 7: 커밋**

```bash
git add backend/
git commit -m "feat: add Crew CRUD API with Supabase service"
```

---

### Task 5: 실행 API

**Files:**
- Create: `backend/app/api/executions.py`
- Create: `backend/app/services/execution_service.py`
- Modify: `backend/app/main.py`

- [ ] **Step 1: execution_service 작성**

```python
# backend/app/services/execution_service.py
from __future__ import annotations

import traceback
import uuid
from datetime import datetime, timezone

from supabase import Client

from app.core.converter import FlowConverter
from app.models.schemas import FlowJSON


class ExecutionService:
    def __init__(self, db: Client) -> None:
        self.db = db

    def execute_crew(self, crew_id: uuid.UUID, inputs: dict) -> dict:
        # Fetch crew
        crew_data = (
            self.db.table("crews")
            .select("*")
            .eq("id", str(crew_id))
            .single()
            .execute()
        ).data

        # Create execution record
        execution = (
            self.db.table("crew_executions")
            .insert(
                {
                    "crew_id": str(crew_id),
                    "status": "running",
                    "inputs": inputs,
                }
            )
            .execute()
        ).data[0]

        execution_id = execution["id"]

        try:
            # Convert flow_json to CrewAI objects
            flow = FlowJSON(**crew_data["flow_json"])
            converter = FlowConverter(flow)
            crew = converter.to_crew()

            # Execute
            result = crew.kickoff(inputs=inputs)

            # Update execution with results
            self.db.table("crew_executions").update(
                {
                    "status": "completed",
                    "outputs": {"result": str(result)},
                    "finished_at": datetime.now(timezone.utc).isoformat(),
                }
            ).eq("id", execution_id).execute()

        except Exception as e:
            self.db.table("crew_executions").update(
                {
                    "status": "failed",
                    "error": str(e),
                    "finished_at": datetime.now(timezone.utc).isoformat(),
                }
            ).eq("id", execution_id).execute()

        # Return updated execution
        return (
            self.db.table("crew_executions")
            .select("*")
            .eq("id", execution_id)
            .single()
            .execute()
        ).data

    def get_execution(self, execution_id: uuid.UUID) -> dict | None:
        result = (
            self.db.table("crew_executions")
            .select("*")
            .eq("id", str(execution_id))
            .single()
            .execute()
        )
        return result.data

    def list_executions(self, crew_id: uuid.UUID) -> list[dict]:
        result = (
            self.db.table("crew_executions")
            .select("*")
            .eq("crew_id", str(crew_id))
            .order("started_at", desc=True)
            .execute()
        )
        return result.data
```

- [ ] **Step 2: executions 라우터 작성**

```python
# backend/app/api/executions.py
from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException

from app.models.schemas import ExecutionCreate, ExecutionResponse
from app.services.execution_service import ExecutionService
from app.dependencies import get_execution_service

router = APIRouter(prefix="/api", tags=["executions"])


@router.post(
    "/crews/{crew_id}/execute",
    response_model=ExecutionResponse,
    status_code=201,
)
def execute_crew(
    crew_id: uuid.UUID,
    data: ExecutionCreate,
    service: ExecutionService = Depends(get_execution_service),
):
    return service.execute_crew(crew_id, data.inputs)


@router.get("/executions/{execution_id}", response_model=ExecutionResponse)
def get_execution(
    execution_id: uuid.UUID,
    service: ExecutionService = Depends(get_execution_service),
):
    execution = service.get_execution(execution_id)
    if not execution:
        raise HTTPException(status_code=404, detail="Execution not found")
    return execution


@router.get(
    "/crews/{crew_id}/executions",
    response_model=list[ExecutionResponse],
)
def list_executions(
    crew_id: uuid.UUID,
    service: ExecutionService = Depends(get_execution_service),
):
    return service.list_executions(crew_id)
```

- [ ] **Step 3: dependencies.py에 execution_service 추가**

`backend/app/dependencies.py`에 추가:

```python
from app.services.execution_service import ExecutionService


def get_execution_service():
    return ExecutionService(get_supabase())
```

- [ ] **Step 4: main.py에 라우터 등록**

`backend/app/main.py`에 추가:

```python
from app.api.executions import router as executions_router

app.include_router(executions_router)
```

- [ ] **Step 5: 커밋**

```bash
git add backend/
git commit -m "feat: add execution API with CrewAI kickoff"
```

---

### Task 6: Tool 카탈로그 API

**Files:**
- Create: `backend/app/api/tools.py`
- Modify: `backend/app/main.py`

- [ ] **Step 1: tools 라우터 작성**

```python
# backend/app/api/tools.py
from __future__ import annotations

from fastapi import APIRouter

from app.models.schemas import ToolInfo

router = APIRouter(prefix="/api/tools", tags=["tools"])

# MVP: static catalog of built-in CrewAI tools
TOOL_CATALOG: list[ToolInfo] = [
    ToolInfo(
        type="SerperDevTool",
        name="SerperSearch",
        description="Search the web using Serper API",
        category="Automation & Integration",
    ),
    ToolInfo(
        type="FileReadTool",
        name="Read a file's content",
        description="A tool that reads the content of a file",
        category="File & Document",
    ),
    ToolInfo(
        type="CSVSearchTool",
        name="Search a CSV's content",
        description="A tool that can be used to semantic search a CSV file",
        category="File & Document",
    ),
    ToolInfo(
        type="ScrapeWebsiteTool",
        name="WebScraper",
        description="Scrape content from a website URL",
        category="Automation & Integration",
    ),
    ToolInfo(
        type="JSONSearchTool",
        name="JSONSearch",
        description="Search and extract data from JSON files",
        category="File & Document",
    ),
]


@router.get("/catalog", response_model=list[ToolInfo])
def get_tool_catalog():
    return TOOL_CATALOG
```

- [ ] **Step 2: main.py에 라우터 등록**

`backend/app/main.py`에 추가:

```python
from app.api.tools import router as tools_router

app.include_router(tools_router)
```

- [ ] **Step 3: 수동 확인**

```bash
cd backend && uvicorn app.main:app --port 8000 &
curl http://localhost:8000/api/tools/catalog | python -m json.tool
# Expected: JSON array with 5 tools
kill %1
```

- [ ] **Step 4: 커밋**

```bash
git add backend/app/api/tools.py backend/app/main.py
git commit -m "feat: add static tool catalog API"
```

---

### Task 7: Frontend 프로젝트 셋업

**Files:**
- Create: `frontend/package.json`
- Create: `frontend/vite.config.ts`
- Create: `frontend/tsconfig.json`
- Create: `frontend/index.html`
- Create: `frontend/src/main.tsx`
- Create: `frontend/src/App.tsx`

- [ ] **Step 1: Vite + React 프로젝트 스캐폴딩**

```bash
cd frontend-tmp && npm create vite@latest . -- --template react-ts
# Then move files to frontend/ directory
```

또는 직접 생성:

```bash
mkdir -p frontend/src
```

```json
// frontend/package.json
{
  "name": "athens-frontend",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "@xyflow/react": "^12.0.0",
    "@supabase/supabase-js": "^2.45.0",
    "axios": "^1.7.0",
    "react": "^18.3.0",
    "react-dom": "^18.3.0",
    "zustand": "^4.5.0"
  },
  "devDependencies": {
    "@types/react": "^18.3.0",
    "@types/react-dom": "^18.3.0",
    "@vitejs/plugin-react": "^4.3.0",
    "typescript": "^5.5.0",
    "vite": "^5.4.0"
  }
}
```

- [ ] **Step 2: vite.config.ts 생성**

```typescript
// frontend/vite.config.ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:8000",
    },
  },
});
```

- [ ] **Step 3: index.html + main.tsx + App.tsx 생성**

```html
<!-- frontend/index.html -->
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Athens</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

```tsx
// frontend/src/main.tsx
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

```tsx
// frontend/src/App.tsx
export default function App() {
  return <div>Athens — AI Agent Orchestration</div>;
}
```

- [ ] **Step 4: 의존성 설치 및 실행 확인**

```bash
cd frontend && npm install && npm run dev &
# Open http://localhost:5173 — should show "Athens — AI Agent Orchestration"
kill %1
```

- [ ] **Step 5: 커밋**

```bash
git add frontend/
git commit -m "feat: scaffold frontend with Vite + React + TypeScript"
```

---

### Task 8: TypeScript 타입 + API 클라이언트 + Zustand 스토어

**Files:**
- Create: `frontend/src/types/flow.ts`
- Create: `frontend/src/api/client.ts`
- Create: `frontend/src/stores/flowStore.ts`

- [ ] **Step 1: TypeScript 타입 정의**

```typescript
// frontend/src/types/flow.ts
export interface FlowNodeData {
  // Agent fields
  role?: string;
  goal?: string;
  backstory?: string;
  llm?: string;
  // Task fields
  description?: string;
  expected_output?: string;
  // Shared
  label?: string;
}

export interface FlowJSON {
  nodes: Array<{
    id: string;
    type: string;
    position: { x: number; y: number };
    data: FlowNodeData;
  }>;
  edges: Array<{
    id: string;
    source: string;
    target: string;
  }>;
}

export interface Crew {
  id: string;
  org_id: string;
  name: string;
  description: string;
  version: number;
  process_type: string;
  flow_json: FlowJSON;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface Execution {
  id: string;
  crew_id: string;
  status: string;
  inputs: Record<string, unknown>;
  outputs: Record<string, unknown> | null;
  logs: unknown[];
  token_usage: number;
  error: string | null;
  started_at: string;
  finished_at: string | null;
}

export interface ToolInfo {
  type: string;
  name: string;
  description: string;
  category: string;
}
```

- [ ] **Step 2: API 클라이언트 작성**

```typescript
// frontend/src/api/client.ts
import axios from "axios";
import type { Crew, Execution, FlowJSON, ToolInfo } from "../types/flow";

const api = axios.create({ baseURL: "/api" });

export const crewsApi = {
  list: () => api.get<Crew[]>("/crews").then((r) => r.data),
  get: (id: string) => api.get<Crew>(`/crews/${id}`).then((r) => r.data),
  create: (data: { name: string; description?: string }) =>
    api.post<Crew>("/crews", data).then((r) => r.data),
  update: (id: string, data: { flow_json?: FlowJSON; name?: string }) =>
    api.put<Crew>(`/crews/${id}`, data).then((r) => r.data),
  delete: (id: string) => api.delete(`/crews/${id}`),
};

export const executionsApi = {
  execute: (crewId: string, inputs: Record<string, unknown> = {}) =>
    api
      .post<Execution>(`/crews/${crewId}/execute`, { inputs })
      .then((r) => r.data),
  get: (id: string) =>
    api.get<Execution>(`/executions/${id}`).then((r) => r.data),
  list: (crewId: string) =>
    api.get<Execution[]>(`/crews/${crewId}/executions`).then((r) => r.data),
};

export const toolsApi = {
  catalog: () => api.get<ToolInfo[]>("/tools/catalog").then((r) => r.data),
};
```

- [ ] **Step 3: Zustand 스토어 작성**

```typescript
// frontend/src/stores/flowStore.ts
import { create } from "zustand";
import type { Node, Edge } from "@xyflow/react";
import type { Crew, FlowNodeData } from "../types/flow";

interface FlowState {
  crew: Crew | null;
  nodes: Node<FlowNodeData>[];
  edges: Edge[];
  selectedNodeId: string | null;

  setCrew: (crew: Crew) => void;
  setNodes: (nodes: Node<FlowNodeData>[]) => void;
  setEdges: (edges: Edge[]) => void;
  setSelectedNodeId: (id: string | null) => void;
  updateNodeData: (id: string, data: Partial<FlowNodeData>) => void;
}

export const useFlowStore = create<FlowState>((set) => ({
  crew: null,
  nodes: [],
  edges: [],
  selectedNodeId: null,

  setCrew: (crew) => set({ crew }),
  setNodes: (nodes) => set({ nodes }),
  setEdges: (edges) => set({ edges }),
  setSelectedNodeId: (id) => set({ selectedNodeId: id }),
  updateNodeData: (id, data) =>
    set((state) => ({
      nodes: state.nodes.map((node) =>
        node.id === id
          ? { ...node, data: { ...node.data, ...data } }
          : node
      ),
    })),
}));
```

- [ ] **Step 4: 커밋**

```bash
git add frontend/src/
git commit -m "feat: add TypeScript types, API client, and Zustand store"
```

---

### Task 9: Flow Editor 캔버스 + 커스텀 노드

**Files:**
- Create: `frontend/src/components/FlowEditor/FlowEditor.tsx`
- Create: `frontend/src/components/FlowEditor/nodes/AgentNode.tsx`
- Create: `frontend/src/components/FlowEditor/nodes/TaskNode.tsx`
- Create: `frontend/src/components/FlowEditor/nodes/nodeTypes.ts`
- Modify: `frontend/src/App.tsx`

- [ ] **Step 1: AgentNode 컴포넌트**

```tsx
// frontend/src/components/FlowEditor/nodes/AgentNode.tsx
import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { FlowNodeData } from "../../../types/flow";

export function AgentNode({ data, selected }: NodeProps) {
  const d = data as FlowNodeData;
  return (
    <div
      style={{
        background: "#fff",
        border: selected ? "2px solid #3b82f6" : "1px solid #e5e7eb",
        borderRadius: 10,
        padding: "12px 18px",
        minWidth: 140,
        boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
      }}
    >
      <div style={{ fontSize: 11, color: "#6b7280" }}>🤖 Agent</div>
      <div style={{ fontSize: 13, color: "#111", fontWeight: 500 }}>
        {d.role || "Untitled Agent"}
      </div>
      <div style={{ fontSize: 10, color: "#9ca3af", marginTop: 2 }}>
        {d.llm || "gpt-4o"}
      </div>
      <Handle type="target" position={Position.Top} />
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}
```

- [ ] **Step 2: TaskNode 컴포넌트**

```tsx
// frontend/src/components/FlowEditor/nodes/TaskNode.tsx
import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { FlowNodeData } from "../../../types/flow";

export function TaskNode({ data, selected }: NodeProps) {
  const d = data as FlowNodeData;
  return (
    <div
      style={{
        background: "#fff",
        border: selected ? "2px solid #3b82f6" : "1px solid #e5e7eb",
        borderRadius: 10,
        padding: "12px 18px",
        minWidth: 140,
        boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
      }}
    >
      <div style={{ fontSize: 11, color: "#6b7280" }}>📋 Task</div>
      <div style={{ fontSize: 13, color: "#111", fontWeight: 500 }}>
        {d.label || d.description?.slice(0, 30) || "Untitled Task"}
      </div>
      <Handle type="target" position={Position.Top} />
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}
```

- [ ] **Step 3: nodeTypes 등록**

```typescript
// frontend/src/components/FlowEditor/nodes/nodeTypes.ts
import { AgentNode } from "./AgentNode";
import { TaskNode } from "./TaskNode";

export const nodeTypes = {
  agent: AgentNode,
  task: TaskNode,
};
```

- [ ] **Step 4: FlowEditor 메인 컴포넌트**

```tsx
// frontend/src/components/FlowEditor/FlowEditor.tsx
import {
  ReactFlow,
  Background,
  Controls,
  addEdge,
  useNodesState,
  useEdgesState,
  type Connection,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useCallback } from "react";

import { nodeTypes } from "./nodes/nodeTypes";
import { useFlowStore } from "../../stores/flowStore";

export function FlowEditor() {
  const { nodes, edges, setNodes, setEdges, setSelectedNodeId } =
    useFlowStore();
  const [rfNodes, , onNodesChange] = useNodesState(nodes);
  const [rfEdges, , onEdgesChange] = useEdgesState(edges);

  const onConnect = useCallback(
    (params: Connection) => {
      const newEdges = addEdge(params, rfEdges);
      setEdges(newEdges);
    },
    [rfEdges, setEdges]
  );

  const onNodeClick = useCallback(
    (_: React.MouseEvent, node: { id: string }) => {
      setSelectedNodeId(node.id);
    },
    [setSelectedNodeId]
  );

  return (
    <div style={{ width: "100%", height: "100%" }}>
      <ReactFlow
        nodes={rfNodes}
        edges={rfEdges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeClick={onNodeClick}
        nodeTypes={nodeTypes}
        fitView
      >
        <Background gap={24} size={1} />
        <Controls />
      </ReactFlow>
    </div>
  );
}
```

- [ ] **Step 5: App.tsx 업데이트**

```tsx
// frontend/src/App.tsx
import { FlowEditor } from "./components/FlowEditor/FlowEditor";
import { useFlowStore } from "./stores/flowStore";
import { useEffect } from "react";

const DEMO_NODES = [
  {
    id: "agent-1",
    type: "agent",
    position: { x: 250, y: 50 },
    data: { role: "Researcher", goal: "Find info", backstory: "Expert", llm: "gpt-4o" },
  },
  {
    id: "task-1",
    type: "task",
    position: { x: 250, y: 200 },
    data: { description: "Research the topic", expected_output: "A report", label: "Research" },
  },
];

const DEMO_EDGES = [{ id: "e1", source: "agent-1", target: "task-1" }];

export default function App() {
  const { setNodes, setEdges } = useFlowStore();

  useEffect(() => {
    setNodes(DEMO_NODES as any);
    setEdges(DEMO_EDGES);
  }, [setNodes, setEdges]);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
      <header
        style={{
          background: "#fff",
          borderBottom: "1px solid #e5e7eb",
          padding: "8px 16px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <span style={{ fontWeight: "bold" }}>Athens</span>
        <button
          style={{
            background: "#FF5A50",
            color: "white",
            border: "none",
            borderRadius: 6,
            padding: "6px 16px",
            cursor: "pointer",
          }}
        >
          ▶ 실행
        </button>
      </header>
      <div style={{ flex: 1 }}>
        <FlowEditor />
      </div>
    </div>
  );
}
```

- [ ] **Step 6: 실행 확인**

```bash
cd frontend && npm run dev &
# Open http://localhost:5173 — should show React Flow canvas with 2 nodes
kill %1
```

- [ ] **Step 7: 커밋**

```bash
git add frontend/src/
git commit -m "feat: add Flow Editor with Agent and Task nodes"
```

---

### Task 10: 노드 팔레트 + 속성 패널 + Tool 카탈로그

**Files:**
- Create: `frontend/src/components/FlowEditor/panels/NodePalette.tsx`
- Create: `frontend/src/components/FlowEditor/panels/PropertiesPanel.tsx`
- Create: `frontend/src/components/FlowEditor/panels/ToolCatalog.tsx`
- Modify: `frontend/src/App.tsx`

- [ ] **Step 1: NodePalette (좌측 — AI 채팅 영역 위치, MVP에서는 드래그 팔레트)**

```tsx
// frontend/src/components/FlowEditor/panels/NodePalette.tsx
import { useFlowStore } from "../../../stores/flowStore";

let nodeIdCounter = 100;

export function NodePalette() {
  const { nodes, setNodes } = useFlowStore();

  const addNode = (type: "agent" | "task") => {
    const id = `${type}-${++nodeIdCounter}`;
    const newNode = {
      id,
      type,
      position: { x: 250, y: nodes.length * 120 + 50 },
      data:
        type === "agent"
          ? { role: "", goal: "", backstory: "", llm: "gpt-4o" }
          : { description: "", expected_output: "", label: "" },
    };
    setNodes([...nodes, newNode as any]);
  };

  return (
    <div
      style={{
        width: 220,
        background: "#fff",
        borderRight: "1px solid #e5e7eb",
        padding: 12,
        overflowY: "auto",
      }}
    >
      <div
        style={{
          fontSize: 11,
          color: "#6b7280",
          textTransform: "uppercase",
          marginBottom: 12,
        }}
      >
        노드 추가
      </div>

      <button
        onClick={() => addNode("agent")}
        style={{
          display: "block",
          width: "100%",
          background: "#f9fafb",
          border: "1px solid #e5e7eb",
          borderRadius: 8,
          padding: "10px 12px",
          marginBottom: 8,
          cursor: "pointer",
          textAlign: "left",
        }}
      >
        <div style={{ color: "#3b82f6", fontSize: 13, fontWeight: 500 }}>
          🤖 Agent
        </div>
        <div style={{ color: "#9ca3af", fontSize: 11 }}>AI 에이전트 노드</div>
      </button>

      <button
        onClick={() => addNode("task")}
        style={{
          display: "block",
          width: "100%",
          background: "#f9fafb",
          border: "1px solid #e5e7eb",
          borderRadius: 8,
          padding: "10px 12px",
          cursor: "pointer",
          textAlign: "left",
        }}
      >
        <div style={{ color: "#10b981", fontSize: 13, fontWeight: 500 }}>
          📋 Task
        </div>
        <div style={{ color: "#9ca3af", fontSize: 11 }}>작업 정의</div>
      </button>
    </div>
  );
}
```

- [ ] **Step 2: PropertiesPanel (우측 상단)**

```tsx
// frontend/src/components/FlowEditor/panels/PropertiesPanel.tsx
import { useFlowStore } from "../../../stores/flowStore";

export function PropertiesPanel() {
  const { nodes, selectedNodeId, updateNodeData } = useFlowStore();
  const node = nodes.find((n) => n.id === selectedNodeId);

  if (!node) {
    return (
      <div style={{ padding: 16, color: "#9ca3af", fontSize: 13 }}>
        노드를 선택하세요
      </div>
    );
  }

  const data = node.data;
  const isAgent = node.type === "agent";

  const onChange = (field: string, value: string) => {
    updateNodeData(node.id, { [field]: value });
  };

  return (
    <div style={{ padding: 12 }}>
      <div
        style={{
          fontSize: 11,
          color: "#6b7280",
          textTransform: "uppercase",
          marginBottom: 12,
        }}
      >
        {isAgent ? "Agent 설정" : "Task 설정"}
      </div>

      {isAgent ? (
        <>
          <Field label="역할 (Role)" value={data.role || ""} onChange={(v) => onChange("role", v)} />
          <Field label="목표 (Goal)" value={data.goal || ""} onChange={(v) => onChange("goal", v)} />
          <Field label="배경 (Backstory)" value={data.backstory || ""} onChange={(v) => onChange("backstory", v)} />
          <Field label="LLM 모델" value={data.llm || "gpt-4o"} onChange={(v) => onChange("llm", v)} />
        </>
      ) : (
        <>
          <Field label="설명 (Description)" value={data.description || ""} onChange={(v) => onChange("description", v)} />
          <Field label="기대 출력" value={data.expected_output || ""} onChange={(v) => onChange("expected_output", v)} />
        </>
      )}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 11, color: "#6b7280", marginBottom: 4 }}>
        {label}
      </div>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{
          width: "100%",
          border: "1px solid #d1d5db",
          borderRadius: 6,
          padding: "6px 10px",
          fontSize: 12,
        }}
      />
    </div>
  );
}
```

- [ ] **Step 3: ToolCatalog (우측 하단)**

```tsx
// frontend/src/components/FlowEditor/panels/ToolCatalog.tsx
import { useEffect, useState } from "react";
import { toolsApi } from "../../../api/client";
import type { ToolInfo } from "../../../types/flow";

export function ToolCatalog() {
  const [tools, setTools] = useState<ToolInfo[]>([]);

  useEffect(() => {
    toolsApi.catalog().then(setTools).catch(() => {});
  }, []);

  const categories = [...new Set(tools.map((t) => t.category))];

  return (
    <div style={{ padding: 12, borderTop: "1px solid #e5e7eb" }}>
      <div
        style={{
          fontSize: 11,
          color: "#6b7280",
          textTransform: "uppercase",
          marginBottom: 12,
        }}
      >
        도구 카탈로그
      </div>

      {categories.map((cat) => (
        <div key={cat} style={{ marginBottom: 14 }}>
          <div
            style={{ fontSize: 12, fontWeight: 600, color: "#111", marginBottom: 6 }}
          >
            {cat}
          </div>
          {tools
            .filter((t) => t.category === cat)
            .map((tool) => (
              <div
                key={tool.type}
                style={{
                  border: "1px solid #e5e7eb",
                  borderRadius: 8,
                  padding: "8px 10px",
                  marginBottom: 6,
                }}
              >
                <div style={{ fontSize: 12, color: "#111", fontWeight: 500 }}>
                  {tool.name}
                </div>
                <div style={{ fontSize: 10, color: "#6b7280" }}>
                  {tool.description}
                </div>
              </div>
            ))}
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 4: App.tsx를 3패널 레이아웃으로 업데이트**

```tsx
// frontend/src/App.tsx
import { FlowEditor } from "./components/FlowEditor/FlowEditor";
import { NodePalette } from "./components/FlowEditor/panels/NodePalette";
import { PropertiesPanel } from "./components/FlowEditor/panels/PropertiesPanel";
import { ToolCatalog } from "./components/FlowEditor/panels/ToolCatalog";
import { useFlowStore } from "./stores/flowStore";
import { useEffect } from "react";

const DEMO_NODES = [
  {
    id: "agent-1",
    type: "agent",
    position: { x: 250, y: 50 },
    data: { role: "Researcher", goal: "Find info", backstory: "Expert", llm: "gpt-4o" },
  },
  {
    id: "task-1",
    type: "task",
    position: { x: 250, y: 200 },
    data: { description: "Research the topic", expected_output: "A report", label: "Research" },
  },
];

const DEMO_EDGES = [{ id: "e1", source: "agent-1", target: "task-1" }];

export default function App() {
  const { setNodes, setEdges } = useFlowStore();

  useEffect(() => {
    setNodes(DEMO_NODES as any);
    setEdges(DEMO_EDGES);
  }, [setNodes, setEdges]);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
      {/* Top Bar */}
      <header
        style={{
          background: "#fff",
          borderBottom: "1px solid #e5e7eb",
          padding: "8px 16px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <span style={{ fontWeight: "bold", color: "#111" }}>Athens</span>
          <span
            style={{
              color: "#111",
              borderLeft: "1px solid #e5e7eb",
              paddingLeft: 16,
            }}
          >
            Untitled Crew
          </span>
        </div>
        <button
          style={{
            background: "#FF5A50",
            color: "white",
            border: "none",
            borderRadius: 6,
            padding: "6px 16px",
            cursor: "pointer",
          }}
        >
          ▶ 실행
        </button>
      </header>

      {/* Tab bar */}
      <div
        style={{
          background: "#fff",
          borderBottom: "1px solid #e5e7eb",
          padding: "0 16px",
          display: "flex",
        }}
      >
        <div
          style={{
            padding: "8px 16px",
            color: "#FF5A50",
            borderBottom: "2px solid #FF5A50",
            fontSize: 13,
            fontWeight: 500,
          }}
        >
          Visual Editor
        </div>
        <div style={{ padding: "8px 16px", color: "#6b7280", fontSize: 13 }}>
          Execution
        </div>
      </div>

      {/* Main 3-panel layout */}
      <div style={{ flex: 1, display: "flex", background: "#f9fafb" }}>
        {/* Left: Node Palette */}
        <NodePalette />

        {/* Center: Flow Editor */}
        <div style={{ flex: 1 }}>
          <FlowEditor />
        </div>

        {/* Right: Properties + Tool Catalog */}
        <div
          style={{
            width: 240,
            background: "#fff",
            borderLeft: "1px solid #e5e7eb",
            overflowY: "auto",
          }}
        >
          <PropertiesPanel />
          <ToolCatalog />
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 5: 실행 확인**

```bash
cd frontend && npm run dev &
# Open http://localhost:5173
# Should show: 3-panel layout matching CrewAI Enterprise style
kill %1
```

- [ ] **Step 6: 커밋**

```bash
git add frontend/src/
git commit -m "feat: add 3-panel layout with NodePalette, PropertiesPanel, ToolCatalog"
```

---

### Task 11: 저장 & 실행 연동

**Files:**
- Create: `frontend/src/components/FlowEditor/TopBar.tsx`
- Create: `frontend/src/components/ExecutionView/ExecutionView.tsx`
- Modify: `frontend/src/App.tsx`

- [ ] **Step 1: TopBar 컴포넌트 (저장 + 실행 버튼)**

```tsx
// frontend/src/components/FlowEditor/TopBar.tsx
import { useState } from "react";
import { crewsApi, executionsApi } from "../../api/client";
import { useFlowStore } from "../../stores/flowStore";

export function TopBar({
  onExecutionStart,
}: {
  onExecutionStart: (executionId: string) => void;
}) {
  const { crew, nodes, edges, setCrew } = useFlowStore();
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    const flowJson = {
      nodes: nodes.map((n) => ({
        id: n.id,
        type: n.type!,
        position: n.position,
        data: n.data,
      })),
      edges: edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
      })),
    };

    if (crew) {
      const updated = await crewsApi.update(crew.id, { flow_json: flowJson });
      setCrew(updated);
    } else {
      const created = await crewsApi.create({ name: "Untitled Crew" });
      const updated = await crewsApi.update(created.id, {
        flow_json: flowJson,
      });
      setCrew(updated);
    }
    setSaving(false);
  };

  const handleRun = async () => {
    if (!crew) {
      await handleSave();
    }
    setRunning(true);
    const execution = await executionsApi.execute(crew!.id);
    onExecutionStart(execution.id);
    setRunning(false);
  };

  return (
    <header
      style={{
        background: "#fff",
        borderBottom: "1px solid #e5e7eb",
        padding: "8px 16px",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <span style={{ fontWeight: "bold", color: "#111" }}>Athens</span>
        <span
          style={{
            color: "#111",
            borderLeft: "1px solid #e5e7eb",
            paddingLeft: 16,
          }}
        >
          {crew?.name || "Untitled Crew"}
        </span>
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <button
          onClick={handleSave}
          disabled={saving}
          style={{
            background: "#fff",
            color: "#374151",
            border: "1px solid #d1d5db",
            borderRadius: 6,
            padding: "6px 14px",
            cursor: "pointer",
            fontSize: 13,
          }}
        >
          {saving ? "저장 중..." : "저장"}
        </button>
        <button
          onClick={handleRun}
          disabled={running}
          style={{
            background: "#FF5A50",
            color: "white",
            border: "none",
            borderRadius: 6,
            padding: "6px 16px",
            cursor: "pointer",
            fontSize: 13,
          }}
        >
          {running ? "실행 중..." : "▶ 실행"}
        </button>
      </div>
    </header>
  );
}
```

- [ ] **Step 2: ExecutionView 컴포넌트**

```tsx
// frontend/src/components/ExecutionView/ExecutionView.tsx
import { useEffect, useState } from "react";
import { executionsApi } from "../../api/client";
import type { Execution } from "../../types/flow";

export function ExecutionView({ executionId }: { executionId: string }) {
  const [execution, setExecution] = useState<Execution | null>(null);

  useEffect(() => {
    const poll = setInterval(async () => {
      const data = await executionsApi.get(executionId);
      setExecution(data);
      if (data.status === "completed" || data.status === "failed") {
        clearInterval(poll);
      }
    }, 2000);

    executionsApi.get(executionId).then(setExecution);
    return () => clearInterval(poll);
  }, [executionId]);

  if (!execution) return <div style={{ padding: 16 }}>Loading...</div>;

  return (
    <div style={{ padding: 16, overflowY: "auto", height: "100%" }}>
      <h3 style={{ margin: "0 0 12px", fontSize: 15 }}>실행 결과</h3>

      <div style={{ marginBottom: 12 }}>
        <span
          style={{
            display: "inline-block",
            padding: "2px 8px",
            borderRadius: 4,
            fontSize: 12,
            fontWeight: 500,
            background:
              execution.status === "completed"
                ? "#dcfce7"
                : execution.status === "failed"
                ? "#fee2e2"
                : "#fef3c7",
            color:
              execution.status === "completed"
                ? "#166534"
                : execution.status === "failed"
                ? "#991b1b"
                : "#92400e",
          }}
        >
          {execution.status}
        </span>
      </div>

      {execution.outputs && (
        <div style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 12, color: "#6b7280", marginBottom: 4 }}>
            출력
          </div>
          <pre
            style={{
              background: "#f9fafb",
              border: "1px solid #e5e7eb",
              borderRadius: 8,
              padding: 12,
              fontSize: 12,
              whiteSpace: "pre-wrap",
              maxHeight: 300,
              overflow: "auto",
            }}
          >
            {JSON.stringify(execution.outputs, null, 2)}
          </pre>
        </div>
      )}

      {execution.error && (
        <div>
          <div style={{ fontSize: 12, color: "#ef4444", marginBottom: 4 }}>
            에러
          </div>
          <pre
            style={{
              background: "#fef2f2",
              border: "1px solid #fecaca",
              borderRadius: 8,
              padding: 12,
              fontSize: 12,
              whiteSpace: "pre-wrap",
            }}
          >
            {execution.error}
          </pre>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 3: App.tsx에 TopBar와 ExecutionView 통합**

App.tsx에서 기존 `<header>` 블록을 `<TopBar>`로 교체하고, Execution 탭 클릭 시 ExecutionView 표시. 상태로 `activeTab`과 `executionId`를 관리:

```tsx
// frontend/src/App.tsx — 주요 변경점
import { useState } from "react";
import { TopBar } from "./components/FlowEditor/TopBar";
import { ExecutionView } from "./components/ExecutionView/ExecutionView";
// ... 기존 import 유지

export default function App() {
  const { setNodes, setEdges } = useFlowStore();
  const [activeTab, setActiveTab] = useState<"editor" | "execution">("editor");
  const [executionId, setExecutionId] = useState<string | null>(null);

  useEffect(() => {
    setNodes(DEMO_NODES as any);
    setEdges(DEMO_EDGES);
  }, [setNodes, setEdges]);

  const handleExecutionStart = (id: string) => {
    setExecutionId(id);
    setActiveTab("execution");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
      <TopBar onExecutionStart={handleExecutionStart} />

      {/* Tab bar */}
      <div style={{ background: "#fff", borderBottom: "1px solid #e5e7eb", padding: "0 16px", display: "flex" }}>
        <div
          onClick={() => setActiveTab("editor")}
          style={{
            padding: "8px 16px",
            color: activeTab === "editor" ? "#FF5A50" : "#6b7280",
            borderBottom: activeTab === "editor" ? "2px solid #FF5A50" : "2px solid transparent",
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
            color: activeTab === "execution" ? "#FF5A50" : "#6b7280",
            borderBottom: activeTab === "execution" ? "2px solid #FF5A50" : "2px solid transparent",
            fontSize: 13,
            cursor: "pointer",
          }}
        >
          Execution
        </div>
      </div>

      {/* Main content */}
      <div style={{ flex: 1, display: "flex", background: "#f9fafb" }}>
        {activeTab === "editor" ? (
          <>
            <NodePalette />
            <div style={{ flex: 1 }}><FlowEditor /></div>
            <div style={{ width: 240, background: "#fff", borderLeft: "1px solid #e5e7eb", overflowY: "auto" }}>
              <PropertiesPanel />
              <ToolCatalog />
            </div>
          </>
        ) : (
          executionId ? <ExecutionView executionId={executionId} /> : (
            <div style={{ padding: 16, color: "#9ca3af" }}>아직 실행 결과가 없습니다</div>
          )
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: 커밋**

```bash
git add frontend/src/
git commit -m "feat: add save/execute flow and execution results view"
```

---

### Task 12: 로그인 페이지 (Supabase Auth)

**Files:**
- Create: `frontend/src/lib/supabase.ts`
- Create: `frontend/src/components/Auth/LoginPage.tsx`
- Modify: `frontend/src/App.tsx`

- [ ] **Step 1: Supabase 클라이언트**

```typescript
// frontend/src/lib/supabase.ts
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "";
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

export const supabase = createClient(supabaseUrl, supabaseKey);
```

- [ ] **Step 2: LoginPage 컴포넌트**

```tsx
// frontend/src/components/Auth/LoginPage.tsx
import { useState } from "react";
import { supabase } from "../../lib/supabase";

export function LoginPage({ onLogin }: { onLogin: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setError(error.message);
    } else {
      onLogin();
    }
    setLoading(false);
  };

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        height: "100vh",
        background: "#f9fafb",
      }}
    >
      <form
        onSubmit={handleLogin}
        style={{
          background: "#fff",
          border: "1px solid #e5e7eb",
          borderRadius: 12,
          padding: 32,
          width: 360,
        }}
      >
        <h2 style={{ margin: "0 0 8px", fontSize: 20 }}>Athens</h2>
        <p style={{ margin: "0 0 24px", color: "#6b7280", fontSize: 14 }}>
          AI Agent Orchestration Platform
        </p>

        {error && (
          <div
            style={{
              background: "#fef2f2",
              color: "#991b1b",
              padding: 8,
              borderRadius: 6,
              fontSize: 13,
              marginBottom: 16,
            }}
          >
            {error}
          </div>
        )}

        <div style={{ marginBottom: 16 }}>
          <label style={{ fontSize: 13, color: "#374151", display: "block", marginBottom: 4 }}>
            Email
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={{
              width: "100%",
              border: "1px solid #d1d5db",
              borderRadius: 6,
              padding: "8px 12px",
              fontSize: 14,
            }}
          />
        </div>

        <div style={{ marginBottom: 24 }}>
          <label style={{ fontSize: 13, color: "#374151", display: "block", marginBottom: 4 }}>
            Password
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            style={{
              width: "100%",
              border: "1px solid #d1d5db",
              borderRadius: 6,
              padding: "8px 12px",
              fontSize: 14,
            }}
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          style={{
            width: "100%",
            background: "#FF5A50",
            color: "white",
            border: "none",
            borderRadius: 6,
            padding: "10px",
            fontSize: 14,
            cursor: "pointer",
          }}
        >
          {loading ? "로그인 중..." : "로그인"}
        </button>
      </form>
    </div>
  );
}
```

- [ ] **Step 3: App.tsx에 인증 게이트 추가**

App.tsx의 최상위에 auth 상태 추가:

```tsx
import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";
import { LoginPage } from "./components/Auth/LoginPage";

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => setSession(session)
    );
    return () => subscription.unsubscribe();
  }, []);

  if (loading) return null;
  if (!session) return <LoginPage onLogin={() => {}} />;

  // ... rest of the app (flow editor layout)
}
```

- [ ] **Step 4: 커밋**

```bash
git add frontend/src/
git commit -m "feat: add Supabase auth login page"
```

---

### Task 13: 통합 테스트 & 환경 설정

**Files:**
- Create: `backend/.env.example`
- Create: `frontend/.env.example`
- Modify: `.gitignore`

- [ ] **Step 1: 환경변수 예시 파일 생성**

```bash
# backend/.env.example
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your-anon-key
OPENAI_API_KEY=sk-your-key
```

```bash
# frontend/.env.example
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

- [ ] **Step 2: .gitignore 업데이트**

`.gitignore`에 추가:

```
# Athens
backend/.env
frontend/.env
frontend/node_modules/
frontend/dist/
.superpowers/
```

- [ ] **Step 3: 전체 테스트 실행**

```bash
cd backend && python -m pytest tests/ -v
# Expected: all tests pass
```

- [ ] **Step 4: 프론트엔드 빌드 확인**

```bash
cd frontend && npm run build
# Expected: build succeeds
```

- [ ] **Step 5: 커밋**

```bash
git add backend/.env.example frontend/.env.example .gitignore
git commit -m "chore: add env examples and update gitignore"
```

---

## Verification

전체 동작 확인 순서:

1. **Supabase 프로젝트 생성** → SQL 마이그레이션 실행 → organizations 테이블에 default org 추가
2. **백엔드**: `cd backend && cp .env.example .env` → 실제 값 입력 → `uvicorn app.main:app --reload --port 8000`
3. **프론트엔드**: `cd frontend && cp .env.example .env` → 실제 값 입력 → `npm run dev`
4. **브라우저**: http://localhost:5173 접속 → 로그인 → Flow Editor에서 노드 추가/연결 → 저장 → 실행 → Execution 탭에서 결과 확인
