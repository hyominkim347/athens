# Athens Phase 2 — Design Spec

## Overview

Phase 1 MVP (FlowEditor + CrewAI 실행) 위에 3가지 핵심 기능 추가:
1. AI 채팅 어시스턴트 (좌측 패널 교체)
2. 실시간 WebSocket 스트리밍 (폴링 → WebSocket)
3. LoginPage → App 연결 (Supabase Auth 가드)

---

## 1. AI 채팅 어시스턴트

### 범위
- **생성 + 수정**: 자연어로 Agent/Task 노드 생성, 기존 노드 속성 편집
- 실행/분석 제어는 Phase 3으로 보류

### UI 레이아웃
- 좌측 `NodePalette` → `ChatPanel`로 교체
- 채팅 패널: `min-width: 280px`, `max-width: 360px`, 리사이즈 핸들
- 캔버스: `flex: 1` (항상 나머지 공간 차지)
- 수동 노드 추가: 캔버스 상단 미니 툴바로 이동

### 백엔드 LLM: OpenAI Function Calling

**Functions:**

| Function | Parameters | 설명 |
|----------|-----------|------|
| `create_agent` | `role`, `goal`, `backstory`, `tools[]` | Agent 노드 생성 |
| `create_task` | `description`, `expected_output`, `agent_role` | Task 노드 생성, agent_role로 자동 연결 |
| `update_node` | `node_identifier`, `updates{}` | 기존 노드 속성 수정 |
| `delete_node` | `node_identifier` | 노드 삭제 |

**node_identifier 매칭**: 현재 캔버스 노드 목록을 system prompt에 포함시켜 LLM이 컨텍스트로 정확한 node_id를 반환.

**System prompt 구조:**
```
너는 AI Agent 플로우 디자이너다. 현재 캔버스 상태:
- Agent: {id: "abc", role: "접수 에이전트", goal: "..."}
- Task: {id: "ghi", description: "분류 태스크", agent_id: "abc"}
사용자의 요청에 따라 적절한 function을 호출하라.
```

### 채팅 ↔ 캔버스 동기화
- AI 응답의 `actions` 배열을 프론트엔드에서 처리
- Zustand store (`flowStore`) 직접 업데이트 → ReactFlow 캔버스 즉시 반영
- 새 노드 자동 배치: 기존 노드 하단에 순차 배치

---

## 2. WebSocket 스트리밍

### 아키텍처: 단일 허브
- 엔드포인트: `WS /ws/{session_id}`
- 하나의 연결로 채팅/실행/로그 모두 처리
- 메시지 `type` 필드로 라우팅

### 메시지 프로토콜

**클라이언트 → 서버:**
```json
{ "type": "chat", "message": "고객지원 자동화 만들어줘" }
{ "type": "execute", "crew_id": "uuid" }
```

**서버 → 클라이언트:**
```json
{ "type": "chat_token", "token": "3개" }
{ "type": "chat_done", "actions": [{ "action": "create_node", ... }] }
{ "type": "exec_status", "status": "running" }
{ "type": "exec_log", "agent": "접수봇", "log": "..." }
{ "type": "exec_complete", "outputs": {} }
{ "type": "error", "message": "..." }
```

### 채팅 응답 플로우
1. 사용자 채팅 입력 → `chat` 메시지 전송
2. 서버에서 OpenAI function calling 호출 → 토큰을 `chat_token`으로 스트리밍
3. Function call 결과 → `chat_done`에 `actions` 배열 포함
4. 프론트엔드가 actions 처리 → Zustand store 업데이트 → 캔버스 반영

### 실행 스트리밍 플로우
1. `execute` 메시지 수신 → CrewAI kickoff 시작
2. 실행 중 `exec_status`, `exec_log` 실시간 전송
3. 완료 시 `exec_complete` 전송
4. 기존 2초 폴링 제거

### 백엔드 구현
- FastAPI `WebSocket` 엔드포인트
- `WebSocketManager`: 연결 관리, 메시지 라우팅
- `ChatHandler`: OpenAI streaming + function calling 처리
- `ExecutionHandler`: CrewAI 실행 + 로그 캡처

---

## 3. LoginPage → App 연결

### Auth 가드
- `supabase.auth.onAuthStateChange()`로 세션 감지
- `session === null` → `<LoginPage />` 렌더
- `session !== null` → `<MainApp />` 렌더
- TopBar 우측에 로그아웃 버튼 추가
- `supabase.auth.signOut()` → session null → LoginPage

### WebSocket 인증
- 연결: `ws://host/ws/{session_id}?token={supabase_jwt}`
- 백엔드에서 JWT 검증 후 연결 허용/거부
- 토큰 만료 시 WebSocket 끊김 → 프론트에서 재인증 후 재연결

### 스코프 제한
- org_id 연동, RBAC는 Phase 3 멀티테넌트에서 처리
- Phase 2에서는 인증 게이트 + 로그아웃만

---

## 파일 변경 예상

### 신규 파일
- `frontend/src/components/ChatPanel/ChatPanel.tsx` — AI 채팅 UI
- `frontend/src/components/ChatPanel/ChatMessage.tsx` — 메시지 컴포넌트
- `frontend/src/hooks/useWebSocket.ts` — WebSocket 연결 관리 훅
- `backend/app/api/websocket.py` — WebSocket 엔드포인트 + Manager
- `backend/app/services/chat_service.py` — OpenAI function calling 서비스

### 수정 파일
- `frontend/src/App.tsx` — Auth 가드 추가
- `frontend/src/components/FlowEditor/FlowEditor.tsx` — NodePalette → ChatPanel
- `frontend/src/components/FlowEditor/TopBar.tsx` — 로그아웃 버튼, 미니 노드 추가 툴바
- `frontend/src/components/ExecutionView/ExecutionView.tsx` — 폴링 → WebSocket
- `frontend/src/stores/flowStore.ts` — chat actions 처리 함수 추가
- `backend/app/main.py` — WebSocket 라우트 등록
- `backend/app/services/execution_service.py` — WebSocket 로그 전송 연동

---

## Eng Review 반영 사항 (2026-04-13)

### 아키텍처 추가
- **비동기 실행**: `asyncio.to_thread(crew.kickoff)` + `ThreadPoolExecutor(max_workers=5)`. 풀 포화 시 503 반환.
- **WebSocket 재연결**: Exponential backoff (1s→2s→4s→max 30s) + 연결 상태 UI 표시
- **채팅 히스토리**: Supabase `chat_messages` 테이블 (crew_id, role, content, actions, created_at)
- **동시 실행 방지**: 실행 중 버튼 비활성화 + AI 채팅에 "실행 중입니다" 응답
- **노드 ID**: 글로벌 카운터 → UUID (`crypto.randomUUID()`)
- **WebSocket 인증**: query param → 첫 메시지 `type:"auth"` 패턴. 검증 전 다른 메시지 차단.
- **Actions 트랜잭션**: 하나라도 실패 시 전체 롤백
- **Undo/Redo**: Zustand middleware로 구현

### 코드 품질
- `pyproject.toml`에 `crewai`, `openai`, `websockets` 추가
- `chat_messages` Supabase migration SQL 작성
- 에러 처리 패턴: 백엔드 `type:"error"`, 프론트 에러 메시지 표시

### 성능
- 캔버스 상태를 요약 형식으로 OpenAI에 전달 (id, type, role/description만)

### 테스트
- 백엔드: pytest (test_chat_service, test_websocket, test_execution_async)
- 프론트: Vitest 설치 (useWebSocket, ChatPanel, App auth, flowStore)

---

## Design Review 반영 사항 (2026-04-13)

### 디자인 토큰 (최소)
- 배경: `#0d0d1a`, 패널: `#1a1a2e`, 카드: `#2a2a4a`
- 액센트: `#4a6cf7`, 텍스트: `#e0e0e0`, 보조: `#888`
- 성공: `#22c55e`, 에러: `#ef4444`, 경고: `#f59e0b`
- 간격: 4/8/12/16/24px, 글꼴: `system-ui, -apple-system, sans-serif`
- 스타일: 데스크톱 전용 dev tool (VS Code/Linear 느낌)

### 정보 계층
```
TopBar: [crew name] ────── [+Agent] [+Task] [Save] [Run ▶] [👤 Logout]
├── ChatPanel (280-360px, 리사이즈)
│   1st: 입력바 (하단 고정)
│   2nd: AI 최신 응답
│   3rd: 대화 히스토리 (스크롤)
│   Footer: 연결 상태 배지
├── Flow Canvas (flex: 1)
│   1st: 노드 그래프
│   2nd: 미니맵 (하단 우측)
│   3rd: 줌 컨트롤
└── Properties Panel (240px)
    1st: 선택 노드 속성 편집
    2nd: 도구 카탈로그
```

### 인터랙션 상태
| Feature | Loading | Empty | Error | Success | Partial |
|---------|---------|-------|-------|---------|---------|
| ChatPanel | 타이핑 인디케이터 (점 3개 애니메이션) | "AI에게 에이전트를 만들어달라고 해보세요" | "연결 오류" 배너 + 재연결 카운트다운 | 메시지 표시 | 스트리밍 중 커서 깜빡임 |
| 캔버스 | — | 중앙 안내: "좌측 채팅으로 플로우를 시작하세요" | 토스트 에러 3초 | 노드 페이드인 애니메이션 | 일부 노드만 생성 (트랜잭션 롤백) |
| 실행 | 에이전트별 스피너 + 진행 표시 | — | 빨간 배지 + 에러 메시지 | 초록 완료 배지 | 실행 중 로그 스트리밍 |
| Auth | 스플래시 로딩 | — | "인증 실패" + 재시도 | 메인앱 렌더 | — |
| WebSocket | "연결 중..." 노란 배지 | — | "재연결 중 (3s)" 빨간 배지 | 초록 점 (연결됨) | — |

### UX 결정
- **스트리밍 중 입력**: 비활성화 + Stop 버튼 표시 (ChatGPT 패턴)
- **AI 액션 결과**: 채팅 내 컴팩트 카드 (✨ 3개 에이전트 생성됨 → 펼치면 상세)
- **실행 로그**: 에이전트별 접이식 섹션, 타임스탬프 + 색상 구분
- **노드 등장**: 캔버스에 fade-in + 잠깐 하이라이트 애니메이션
- **키보드**: Enter 전송, Shift+Enter 줄바꿈, Ctrl+Z/Y Undo/Redo

### 승인된 목업
Variant C 선택: `~/.gstack/projects/crewaiinc-crewai/designs/chat-panel-layout-20260413/variant-C.png`

---

## Phase 3 보류 항목
- 풀 오케스트레이션 (실행/분석을 채팅으로 제어)
- org_id 연동 + 멀티테넌트
- RBAC (역할 기반 권한)
- Hierarchical 프로세스 타입
- Celery/작업 큐 (대규모 동시 실행)
