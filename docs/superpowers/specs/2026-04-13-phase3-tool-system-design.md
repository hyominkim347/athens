# Phase 3: Tool System Design

**Date:** 2026-04-13
**Branch:** hyominkim347/athens-phase2
**Status:** Eng review CLEARED, ready for implementation

## Problem

Athens agents are currently decorative. Users can create agents and tasks, but agents have no tools — they can't search the web, read files, or scrape websites. Without tools, the platform is a prompt editor, not an orchestration platform.

## Goal

Enable agents to perform real work by connecting CrewAI tools to the visual workflow.

## Design

### TOOL_REGISTRY (Single Source of Truth)

One registry serves both the catalog API and the FlowConverter:

```python
# backend/app/tools.py (new file, replaces api/tools.py catalog logic)

TOOL_REGISTRY = [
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
```

### Tool Flow

```
Frontend                     Backend                        CrewAI
────────                     ───────                        ──────
ToolCatalog                  GET /api/tools/catalog
  fetches ──────────────────> returns [{type,name,desc,category}]
                              (no factory exposed)

User clicks tool             
  stores ───> node.data.tools = ["SerperDevTool"]

Save crew ───────────────────> flow_json saved to DB

Run crew ────────────────────> FlowConverter.to_crew()
                                │
                                ├─ read node.data.tools
                                ├─ lookup TOOL_REGISTRY by type
                                ├─ call factory() (with caching)
                                ├─ unknown type? skip + warning + WS message to user
                                └─ Agent(tools=[serper_instance, ...])
                                │
                                crew.kickoff() ── agents USE tools ──> results
```

### Frontend Changes

1. **ToolCatalog.tsx**: `handleToolClick(tool.type)` instead of `handleToolClick(tool.name)`. `isActive` check uses `tool.type`.
2. **PropertiesPanel.tsx**: Show assigned tools as read-only list below existing fields for agent nodes.

### Backend Changes

1. **backend/app/tools.py** (new): TOOL_REGISTRY definition + helper functions
2. **backend/app/api/tools.py**: Read catalog from TOOL_REGISTRY (remove hardcoded list)
3. **backend/app/core/converter.py**: Read `node.data.tools`, instantiate via registry, cache instances, pass to Agent
4. **backend/app/services/chat_service.py**: Inject available tool list into system prompt

### API Key Management

Environment variables only (MVP):
- `SERPER_API_KEY` — for SerperDevTool (crewai-tools reads this automatically)
- `OPENAI_API_KEY` — already exists, used by CSVSearchTool/PDFSearchTool in future

### Security

1. **FileReadTool/FileWriterTool**: Restrict to designated working directory (crewai-tools has built-in `validate_file_path`)
2. **ScrapeWebsiteTool**: URL allowlist — block private IPs (crewai-tools has `validate_url`, plus additional backend validation)
3. **Unknown tool types**: Skip with warning, send message to user via WebSocket

### Tool Instance Caching

Same tool type shared across agents within one crew execution. Safe because current execution is Process.sequential only. Must be revisited when adding parallel execution (Phase 5).

### Chat Integration

System prompt updated with available tool list from TOOL_REGISTRY:
```
사용 가능한 도구: SerperDevTool (웹 검색), FileReadTool (파일 읽기), ...
Agent 생성 시 tools 필드에 위 도구 type명을 정확히 사용하라.
```

If LLM suggests a tool type not in registry, skip it and send user-facing message: "도구 '{type}'은(는) 사용할 수 없습니다."

### Prerequisites

1. `pip install -e lib/crewai-tools` (or add to pyproject.toml)
2. `pip install beautifulsoup4` (for ScrapeWebsiteTool)
3. `SERPER_API_KEY` environment variable

## NOT in scope

- RAG-based tools (CSVSearchTool, PDFSearchTool) — deferred to Phase 8
- tool_configs table / per-org API keys — environment variables sufficient for MVP
- Tool parameter configuration UI — use defaults
- Custom tool definition — future phase
- Dynamic/user-contributed tools — TOOL_REGISTRY is hardcoded dict for now

## Tests (11 total)

### Backend (4)
1. Converter: Agent with tools → CrewAI Agent.tools has tool instances
2. Converter: Unknown tool type → skip + warning
3. Converter: Tool factory failure → graceful skip
4. Catalog API: Returns metadata without factory functions

### Frontend (4)
5. ToolCatalog: Click adds tool.type to node.data.tools
6. ToolCatalog: Click active tool removes from node.data.tools
7. ToolCatalog: Active state matches stored tool.type
8. PropertiesPanel: Shows tool names for agent nodes

### E2E (1)
9. Assign tool → save → execute → agent uses tool

### Security (2 — added per outside voice)
10. FileReadTool path traversal blocked
11. ScrapeWebsiteTool SSRF blocked

## Eng Review Decisions

| # | Issue | Decision |
|---|-------|----------|
| ARCH-1 | Tool key | tool.type 저장 |
| ARCH-2 | Factory pattern | TOOL_MAP dict (파일 1개) |
| ARCH-3 | API key 관리 | 환경변수만 |
| ARCH-4 | DRY violation | TOOL_REGISTRY 통합 |
| ARCH-5 | Tool 범위 | 4개만 (RAG → Phase 8) |
| CQ-1 | Unknown tool | skip + warning |
| CQ-2 | Tool 표시 | PropertiesPanel에 read-only 표시 |
| TEST-1 | 테스트 범위 | 13개 (4BE + 4FE + 1E2E + 2Security) |
| PERF-1 | 캐싱 | Tool 인스턴스 캐싱 |
| OV-1 | LLM 할루시네이션 | System prompt에 tool 목록 주입 |
| OV-2 | SSRF | URL allowlist 추가 |
| OV-3 | 캐싱 경합 | Sequential이므로 안전, Phase 5에서 재검토 |
