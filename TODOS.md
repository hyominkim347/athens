# TODOS

## Phase 3: Tool System (next up)

### P0: crewai-tools 설치
- **What:** lib/crewai-tools를 Python path에 추가 (pip install -e lib/crewai-tools 또는 pyproject.toml dependency)
- **Why:** 현재 import 실패. Tool 시스템 전체가 이것에 의존
- **Depends on:** Phase 3 구현 시작 전 선행 작업

### P1: FileReadTool/FileWriterTool 보안 샌드박싱
- **What:** 사내 서버에서 Agent가 접근 가능한 디렉토리를 제한
- **Why:** Agent가 /etc/passwd를 읽거나 시스템 파일을 덮어쓰면 보안 사고
- **How:** crewai-tools FileReadTool의 directory 파라미터로 경로 제한, 또는 Docker container에서 실행
- **Depends on:** Phase 3 구현 + 배포 환경 결정

## Phase 4: Agent 고도화
- **What:** 3사 LLM 지원 (OpenAI + Anthropic + Google via litellm), max_iter, allow_delegation, temperature 등 고급 설정
- **Why:** 팀원들이 다양한 모델을 비교하고 agent 동작을 세밀하게 조정하기 위해
- **Depends on:** Phase 3 완료

## Phase 5: Crew 실행 방식 확장
- **What:** Hierarchical process, manager agent, input variables, for_each 반복 실행, Task context 의존성
- **Why:** 순차 실행만으로는 복잡한 워크플로우를 표현할 수 없음
- **Depends on:** Phase 4 완료

## Phase 6: 운영 기능
- **What:** 실행 이력 페이지, Task별 step-by-step 로그, 토큰 비용 추적 대시보드
- **Why:** 팀이 반복 사용하려면 실행 결과를 리뷰하고 비용을 관리할 수 있어야 함
- **Depends on:** Phase 5 완료

## Phase 7: Flow 시스템
- **What:** 여러 Crew를 조건분기/파이프라인으로 연결하는 비주얼 오케스트레이션
- **Why:** 복잡한 멀티스텝 자동화 (리서치 → 품질 판단 → 보고서 또는 추가 조사)
- **Depends on:** Phase 6 완료

## Phase 8: Knowledge & Training
- **What:** 문서/PDF/CSV 업로드 → Agent에 지식 연결, 실행 결과 피드백 → crew.train()
- **Why:** Agent가 팀의 도메인 지식을 활용하고 반복적으로 개선되기 위해
- **Depends on:** Phase 7 완료
