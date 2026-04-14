# Athens — AI 에이전트 오케스트레이션 SaaS 플랫폼

## 개요

CrewAI 코어를 래핑하여 기업 고객이 GUI로 AI 에이전트 워크플로우를 설계·실행할 수 있는 SaaS 플랫폼. CrewAI Enterprise를 레퍼런스로 하며, Allganize가 호스팅하고 고객은 웹으로 접속한다.

## 기술 스택

- **Frontend**: React + React Flow (노드 에디터)
- **Backend**: FastAPI (Python)
- **Database & Auth**: Supabase (PostgreSQL + Auth)
- **에이전트 엔진**: CrewAI (editable install, 로컬 소스 기반)
- **비동기 큐**: Redis (MVP 이후)
- **스토리지**: Supabase Storage / S3 (실행 결과, 파일)

## 아키텍처

```
React UI → FastAPI → CrewAI Python SDK → LLM Provider
              ↕
          Supabase (DB + Auth)
```

### 아키텍처 결정

- **CrewAI 코어 래핑 방식**: CrewAI의 Crew/Flow 엔진을 그대로 사용하고 웹 레이어를 얹는다. 업스트림 업데이트 수용 가능하고, 검증된 에이전트 실행 엔진을 활용한다.
- **변환 엔진이 핵심**: GUI의 flow_json을 CrewAI 객체로 변환하는 중간 레이어가 시스템의 핵심 컴포넌트.

## UI 레이아웃 (CrewAI Enterprise 레퍼런스)

3패널 구조:

- **좌측 — AI 채팅 패널**: 대화형으로 Crew를 구성. Thought process 표시. 채팅 입력창.
- **중앙 — Visual Editor**: React Flow 기반 노드 그래프. Visual Editor / Execution 탭 전환. Version, Process Type 표시. 줌/팬 지원.
- **우측 — Tool 카탈로그**: 카테고리별 도구 목록 (Automation & Integration, Database & Data, File & Document 등). 드래그로 에이전트에 연결.
- **상단 바**: 프로젝트명, 설정, 채팅, 실행 버튼.
- **라이트 테마** 사용 (CrewAI Enterprise 동일).

### 노드 타입

| 노드 | 설명 | CrewAI 매핑 |
|------|------|------------|
| Agent | AI 에이전트 | `crewai.Agent(role, goal, backstory, llm, tools)` |
| Task | 작업 정의 | `crewai.Task(description, agent, expected_output)` |
| Tool | 도구 연결 | `crewai.tools.*` |
| Router | 조건 분기 | Flow router |
| Input/Output | 시작/종료점 | Flow start/end |

## 데이터 모델 (Supabase)

### users
Supabase Auth 기본 제공. `id, email, org_id, role`.

### organizations
테넌트 (기업 고객). `id, name, plan, api_keys_encrypted`.

### crews
워크플로우 정의. `id, org_id, name, description, version, process_type, flow_json, status`.
- `flow_json`: GUI에서 만든 노드/엣지 구조를 JSON으로 저장.

### crew_executions
실행 이력. `id, crew_id, started_at, finished_at, status, inputs, outputs, token_usage, error`.

### tool_configs
에이전트에 연결된 도구 설정. `id, org_id, tool_type, config_json, credentials_encrypted`.

## API 엔드포인트 (FastAPI)

### Crew 관리
- `GET /api/crews` — 목록 조회
- `POST /api/crews` — 생성
- `PUT /api/crews/{id}` — 수정
- `DELETE /api/crews/{id}` — 삭제

### 실행
- `POST /api/crews/{id}/execute` — 실행 요청
- `GET /api/executions/{id}` — 실행 결과 조회
- `GET /api/executions/{id}/logs` — 로그 조회
- `WS /ws/executions/{id}` — 실시간 스트리밍 (Phase 2)

### 도구
- `GET /api/tools/catalog` — 도구 카탈로그
- `POST /api/tools/configure` — 도구 설정

### AI 어시스턴트 (Phase 2)
- `POST /api/chat` — 채팅
- `WS /ws/chat` — 스트리밍

## 실행 파이프라인

1. UI에서 실행 요청 (flow_json + inputs)
2. FastAPI 수신 — 검증 + execution 레코드 생성
3. **변환 엔진** — flow_json → CrewAI Agent, Task, Crew 객체 생성
4. CrewAI 실행 — `crew.kickoff(inputs)`
5. 결과 저장 & 클라이언트 전송 (DB 저장, HTTP 응답 / WebSocket)

### 변환 엔진 상세

```python
# Agent 노드 → CrewAI Agent
Agent(role=node.role, goal=node.goal, backstory=node.backstory, llm=node.llm, tools=[...])

# Task 노드 → CrewAI Task
Task(description=node.description, agent=agent, expected_output=node.expected_output)

# 엣지 연결 → 실행 순서/의존성
```

## MVP 범위 (Phase 1)

### 포함
- Flow Editor (React Flow 기반 노드 에디터)
- Agent/Task 노드 생성 및 설정
- Sequential 프로세스 실행
- 기본 Tool 카탈로그: SerperSearch, FileReader, CSVSearch, WebScraper, JSONSearch (CrewAI 내장 도구 중 선별)
- 실행 결과 조회 & 로그
- Supabase Auth 기반 로그인
- 단일 Organization 지원

### Phase 2 이후
- AI 채팅 어시스턴트 (대화형 Crew 생성)
- Hierarchical 프로세스
- 실시간 WebSocket 스트리밍
- 멀티테넌트 & 권한 관리
- 버전 관리 & 히스토리
- 커스텀 Tool 업로드
- 실행 스케줄링 (Cron)
- 사용량 분석 대시보드

## 프로젝트 구조 (예상)

```
athens-v1/
├── frontend/              # React 앱
│   ├── src/
│   │   ├── components/
│   │   │   ├── FlowEditor/    # React Flow 에디터
│   │   │   ├── ChatPanel/     # AI 채팅 (Phase 2)
│   │   │   ├── ToolCatalog/   # 도구 카탈로그
│   │   │   └── ExecutionView/ # 실행 결과
│   │   ├── api/               # FastAPI 클라이언트
│   │   └── stores/            # 상태 관리
│   └── package.json
├── backend/               # FastAPI 서버
│   ├── app/
│   │   ├── api/               # 라우터
│   │   ├── core/              # 변환 엔진
│   │   ├── models/            # Pydantic 모델
│   │   └── services/          # 비즈니스 로직
│   └── pyproject.toml
├── lib/crewai/            # CrewAI 코어 (editable install)
└── supabase/              # 마이그레이션, RLS 정책
```
