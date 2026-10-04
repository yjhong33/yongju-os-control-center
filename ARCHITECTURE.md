# Architecture

## 실행 단위

- **기준 저장소:** private GitHub `yjhong33/yongju-os-control-center`
- **배포 앱:** Vinext/React UI와 Cloudflare Worker 서버를 포함한 Sites 앱
- **데이터:** Cloudflare Sites D1 binding `DB`
- **UI와 backend:** 한 앱·한 빌드로 배포한다. frontend/backend를 독립 저장소로 나누려면 별도 인증·도메인·배포 설계가 먼저 필요하다.

## 계층

- **Web UI:** 오늘, 캘린더, 프로젝트, 학습·자료, AI 프로젝트 handoff, 승인·연결 상태
- **Application API:** 로그인한 사용자 범위의 일정·프로젝트·기록·자료 CRUD와 검증
- **Persistence:** D1 schema, migrations, user-scoped queries와 복구 검증
- **External data connectors:** Notion·Calendar·Drive·Gmail은 각 서비스 권한과 필요성을 별도로 검토한다. 우선 읽기 전용이며 연결 상태를 과장하지 않는다.
- **AI execution:** ChatGPT/Claude 프로젝트에서 사용자가 직접 수행한다. YONGJU OS 서버는 OpenAI·Anthropic·Google LLM API를 호출하지 않는다.
- **History:** 실행 요청, AI 결과, 파일·학습자료, 결정과 다음 행동을 프로젝트 및 날짜별로 저장한다.
- **Policy:** 인증, 최소 권한, 사용자 데이터 범위, 승인·감사 경계.

## 데이터와 기준 원장

- 코드·개발 문서: GitHub 저장소.
- 사용자별 목표·프로젝트·일정·기록: 사이트 D1이 저장을 맡는 범위를 명확히 유지한다.
- Notion·Drive 등 기존 원천은 실제 연결이 확인된 경우에만 source label과 마지막 동기화 시각을 기록한다.
- AI 결과는 사용자가 YONGJU OS에 저장한 경우에만 사이트 기록으로 간주한다.

## AI provider key 정책

생성형 AI API key는 현재 제품 runtime에 필요하지 않다. 이전 Task 28에서 추가된 Gemini runtime 경로는 기존 구현으로 기록하고, D-016을 반영하는 별도 정리 TASK에서 코드·환경변수 사용처·UI를 확인한 후 비활성화 계획을 검증한다. 이 문서 PR에서는 비밀값이나 production 설정을 변경하지 않는다.
