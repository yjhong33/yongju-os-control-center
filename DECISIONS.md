# Decisions

## D-001 설계 우선

중요 기능은 실행용 설계 프롬프트와 독립 검토 후 구현한다.

## D-002 제품 본부와 개발팀

Work는 제품·PMO·승인을, Codex는 저장소 기반 구현·테스트를 맡는다.

## D-003 비공개 기본값

사이트와 저장소는 owner-only/private를 기본으로 한다.

## D-004 데이터 전환

Notion을 초기 원천으로 재사용하고, 실행 데이터는 사이트 DB로 점진적으로 이동한다.

## D-005 외부 행동

메일 발송, 외부 공개, 비용, 제출과 삭제는 명시적 승인 없이는 실행하지 않는다.

## D-006 Git 작업 계약

TASK 하나당 독립 브랜치와 PR을 기본으로 하고 필수 검증과 검토가 통과한 변경만 main에 squash merge한다.

## D-007 연결 상태의 증거

GitHub, Codex Cloud, Notion 연결은 실제 run ID, 권한 확인 또는 실데이터 결과가 있을 때만 완료로 기록한다. 준비된 adapter와 문서는 연결 증거가 아니다.

## D-008 교차 저장소 배포 출처

GitHub와 Sites의 내부 소스 저장소는 독립된 Git 이력을 사용하므로 커밋 SHA의 문자열 동일성을 배포 완료조건으로 삼지 않는다. 대신 GitHub merge SHA, Sites source SHA, 빌드 archive SHA-256, deployment ID와 검증 결과를 한 묶음으로 기록해 동일 변경의 전달 경로를 재현한다.

## D-009 Notion 캐시의 정직한 표시

ChatGPT Notion 연결로 실제 조회한 데이터라도 배포 런타임이 같은 OAuth를 재사용하지 못하면 `notion_cache/cached`로 표시한다. 조회 시각을 함께 노출하고 `connected` 또는 실시간으로 표현하지 않는다.

## D-010 Notion live 인증 경로

ChatGPT Notion OAuth는 Sites 런타임 재사용 경로가 공식 문서에 확인되지 않았으므로 사용하지 않는다. live 읽기는 Read content만 부여한 Notion internal connection과 Sites의 hosted secret `NOTION_API_TOKEN`, environment value `NOTION_DATA_SOURCE_ID` 조합으로 구성한다.

## D-011 Notion snapshot 영속 경로

Sites가 공식 지원하는 D1을 YQ-20·YQ-14·YQ-8의 정규화된 마지막 성공 snapshot과 최근 읽기 상태에만 사용한다. live 실패는 성공 snapshot을 덮어쓰지 않으며, 표시 가능 기간은 24시간, 보존 기간은 7일로 제한한다. 배포 시점 snapshot은 비상 fallback일 뿐 영속 마지막 성공 원장이 아니며, 외부 중계 저장소는 별도 승인 전 사용하지 않는다.

## D-012 Persistence 관측 경계

Mission Control은 Notion live 상태와 D1 persistence 상태를 별도 모델과 UI로 표시한다. 관측은 기존 schema의 version·성공/시도 시각·정규화 failure만 읽고 Quest 내용이나 원본 오류를 포함하지 않는다. persistence 장애는 live 성공을 변경하지 않으며, 요청 내 자동 재시도나 오류 원문 logging 없이 `unavailable`로 축약한다.

## D-013 Recovery Check 실행 경계

Recovery Check는 기존 persistence metadata를 행동 가능한 권장 조치로 번역하는 inspection-only 파생 모델이다. 추가 Notion/D1 요청, 이력 row, mutation endpoint나 자동 rollback을 만들지 않는다. `schema_mismatch`와 `migration_missing`은 검토 필요 상태이며 production migration·Worker rollback·삭제는 정확한 영향과 복구 가능성을 제시한 뒤 명시적 승인을 받아야 한다.

## D-014 AI 모델 제공자: Gemini

사용자 확인에 따라 AI 작업실의 모델 제공자를 OpenAI Responses API에서 Gemini(`generateContent`, `GEMINI_API_KEY`)로 전환한다(Task 28). 요청 과정에는 역할·목표·프로젝트 선택을 두지 않고 단일 내부 처리로 단순화한다. 비용·요청 크기/빈도 제한, 도구 없음, store 없음 등 기존 안전 경계는 제공자와 무관하게 유지한다.

## D-015 홈은 날짜 중심 개인 브리핑

홈은 Notion 기반 운영 상태판이 아니라 사용자가 직접 남긴 목표 날짜·메모·학습 기록만으로 계산하는 "오늘/내일" 브리핑이다(Task 28, 사용자 확인: Google Calendar는 구조만 먼저 준비). 내부 운영 전용 상태(실행 보드, Phase 표시, 기능 카탈로그)는 홈 1차 화면에 노출하지 않으며, Notion 연결·persistence 진실성 표시(D-009, D-012)는 유지하되 최소 노출로 접어 둔다. 실제 Calendar/Gmail 연동 전까지 자동 동기화로 오인되지 않게 UI에 명시한다.

## D-016 생성형 AI의 실행 위치

2026-10-05 사용자 결정으로 YONGJU OS 사이트 내부의 OpenAI·Gemini·Anthropic 등 생성형 모델 API 호출을 현재 제품 범위에서 제외한다. 용주는 ChatGPT 또는 Claude 프로젝트에서 지침과 자료를 사용해 AI 작업을 직접 실행하고, 사이트는 일정·프로젝트·자료·저장된 결과와 이력을 관리한다. D-014의 Gemini provider 선택은 이전 실행안으로 보존하되 현재 제품 방향에서는 superseded다. 기존 Gemini runtime 및 secret은 별도 Ready TASK에서 사용처·데이터·배포 영향을 확인하고 정리하며, 본 결정만으로 production secret이나 데이터를 삭제하지 않는다. Calendar·Notion 등 업무 데이터 연결은 LLM 호출과 별개로 각기 검토한다.

## D-020 지인 배포판(service edition) 분리

2026-11-22 사용자 요청에 따라 같은 코드베이스에 `APP_EDITION` 설정을 두고, 기본값 `personal`은 기존 ChatGPT Sites 배포를 그대로 유지한다. `service`는 사용자의 별도 Cloudflare 계정(Workers + D1)에 배포하며 Google 로그인(OIDC 코드 흐름 + PKCE, 기본 scope만), 사용자별 시간대 설정, 앱 내 계정 삭제, PWA 설치를 제공하고 AI 작업실·로드맵·Notion 진단은 숨긴다. 첫 목표는 Play 내부 테스트 트랙으로 지인 몇 명에게 배포하는 것이며 정식 출시·결제·Calendar 연동은 범위 밖이다. 인증·스키마·배포 설정은 원래 Codex 소유이지만 사용자가 "코드 작업을 전부 진행"하도록 지시해 Claude Code가 구현했고, 병합 전 Codex 검토를 권장한다. 번호 D-018·D-019는 미병합 Task 29용으로 비워 둔다(`docs/redesign/00-audit.md` A6).
