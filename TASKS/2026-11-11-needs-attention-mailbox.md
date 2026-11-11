# TASK — NA-01 Needs Attention 메일함 (독 탭 · 전체 메일 · 본문 리더)

## 상태

- 상태: Phase 1 PR 검토 대기 (backend: Codex) · Proposed (frontend: Claude, 백엔드 계약 머지 후 Ready)
- 담당: Codex(backend, Phase 1 → Phase 2), Claude(frontend)
- 목표 완료일: 미정 (PMO 지정)
- 관련: 계약 `docs/contracts/needs-attention-mailbox.md`, 프롬프트 `prompts/CODEX_NEEDS_ATTENTION.md`, 디자인 캔버스 "Needs Attention 확장"

## 1. 목표

Needs Attention을 독 3번째 탭의 독립 메일함으로 확장해, 이번 주 이전 메일까지 카테고리별로 보고, 광고를 포함한 모든 메일 본문을 앱 안에서 읽고, 원문은 Gmail 앱으로 열 수 있게 한다.

## 2. 배경과 현재 상태

확인된 사실(`codex/mobile-deploy` 7b27831):
- `GET /api/gmail/attention`은 이번 주(KST)만, `limit/offset`만 허용.
- 저장은 메타데이터·스니펫(최대 240자)뿐. 본문 없음.
- 홈의 메일 행은 `gmailOriginalUrl()`(Gmail 웹)을 새 탭으로 연다. 광고만이 아니라 모든 Gmail 행이 웹으로 간다.
- 뉴스레터·광고는 `low_priority`, `is_attention=0`이라 보이지 않는다.
- 스니펫 정리는 제어문자 제거뿐이라 미리보기 채움 문자·CSS가 그대로 노출될 수 있다(추정, 실메일 검증 필요).
- 독은 Home·Calendar·Projects·Settings 4탭(`app/components/v2/nav-config.mjs`).

## 3. 입력 자료와 기준 문서

- 계약: `docs/contracts/needs-attention-mailbox.md` (결정 NA-D1–D7)
- 코드: `lib/gmail/attention-api.mjs`, `attention-classifier.mjs`, `transport.mjs`(`read` = format full), `content.mjs`(`htmlToSafeText`, `safeMessageText`), `links.mjs`
- 테스트: `tests/gmail-attention.test.mjs`

## 4. 사용자 흐름

1. 독의 Attention(배지 12)을 누른다 → To confirm 목록, 날짜 그룹.
2. 카테고리 칩(예: Promotions)을 누른다 → 해당 카테고리만.
3. 광고 메일을 누른다 → 앱 안 리더에 본문(외부 이미지 기본 차단, 앞부분 코드 숨김).
4. "원문 보기 · Gmail" → Gmail 앱(없으면 웹).
5. Confirm → 배지 감소. 끝까지 스크롤 → 이전 메일, 저장분 끝나면 "Load older mail".

## 5. 기능 요구사항

MUST (Phase 1, Codex): 계약 §2 목록 확장, §3 summary, §4 content, §5 cleanMailPreview, §6 promotions 분류.
SHOULD (Phase 2, Codex): §7 카테고리 수정·발신자 규칙·dueHint.
MUST (Frontend, Claude): 계약 §9.

## 6. 데이터 모델과 상태 변화

- 읽기: `gmail_attention_messages`, `gmail_attention_sync`.
- 쓰기: Phase 1은 분류 재계산(마이그레이션 또는 읽기 시)만. 본문은 저장하지 않음. Phase 2에 `category_override` 컬럼, `gmail_attention_sender_rules` 테이블.
- Gmail → 사이트 단방향. Gmail 쪽 상태는 바꾸지 않음.

## 7. API·도구·외부 연결

- Gmail API `messages.get format=full` (기존 `gmail.readonly`). 새 OAuth 범위 없음.

## 8. 인증·권한·기밀·승인 경계

- 자동 가능: 읽기 전용 Gmail 조회, D1 분류 갱신.
- 승인 필요: 새 OAuth 범위, Gmail 쓰기, 프로덕션 배포, 데이터 삭제.
- 저장·출력 금지: 메일 본문의 D1 저장, 로그에 본문·메일 주소·토큰 출력.
- 유지: 기존 메타데이터(`sender_email` 포함) D1 저장과 응답의 `senderEmail` (계약 NA-D8).

## 9. 오류·빈 상태·중복 실행·재시도

- 미연결: summary는 200 `not_connected`, 배지 숨김. 목록은 기존처럼 연결 안내.
- 본문 조회 실패: 리더에 "본문을 불러오지 못했어요 · 다시 시도 · Gmail에서 보기".
- sync 5분 제한 유지.

## 10. 구현 순서

1. `preview-clean.mjs` + 단위 테스트.
2. 분류기 `promotions` + 재분류.
3. 목록 확장(`range/status/category/cursor`) + 하위 호환 테스트.
4. `summary`.
5. `content` + HTML 정리 테스트.
6. Phase 2 별도 PR.

## 11. 테스트 시나리오

계약 §10 전부 + `pnpm validate:project`, `pnpm build`.

## 12. 완료조건

- [x] 계약 §2–§6 엔드포인트·함수와 테스트가 통과(명령·결과 첨부)
- [x] 기존 홈 Needs Attention 응답이 깨지지 않음(promotions 제외만 달라짐)
- [x] 본문이 D1에 저장되지 않음을 테스트로 증명
- [x] PR 설명에 실메일 미검증 항목(코드 패턴, Gmail 앱 딥링크) 명시

## 13. 범위 밖 항목

- 메일 발송·답장·라벨 변경·읽음 처리, LLM 요약, 첨부파일 다운로드, Gmail 앱 딥링크 구현(프론트 몫).

## 14. 결과 보고 형식

`CODEX_RESULT_TEMPLATE.md`.

## 15. 중단·에스컬레이션 조건

- 새 OAuth 범위가 필요해 보이면 중단하고 보고.
- 본문 정리를 위해 외부 라이브러리 추가가 필요하면 번들 크기·Workers 호환성을 근거로 제안 후 승인 대기.

## 설계 검토

- 검토 문서: `DESIGN_REVIEW_CHECKLIST.md`
- 판정: Conditional pass (Phase 1 backend, 2026-11-12)
- NA-D8로 기존 발신자 메타데이터 저장 및 응답을 유지한다.
- 0032는 카테고리 제약만 확장하고 기존 행과 triage 상태를 복사한다. 이전 분류는 읽기 시 보정한다.
- 호환성, 소유자 격리, 본문 D1 미저장, 마이그레이션 왕복을 합성 데이터로 검증한다.
- 실메일 정리 패턴 검증: 미검증
- Gmail 앱 딥링크 실기기 검증: 프론트 범위, 미검증

## 프론트엔드 결과 (Claude, 2026-11-12)

- 독 3번째 탭 Attention + 배지(`/api/gmail/attention/summary`, Promotions 제외), 사이드바 행 배지.
- `/attention` 메일함: 상태 세그먼트, 카테고리 칩(개수), 날짜 그룹, 커서 페이지(자동 로드), 저장분 끝나면 Gmail 이전 메일 sync, Reply needed Focus 카드 + Triage.
- `/attention?m=<messageId>` 리더: 정리된 HTML을 sandbox iframe(스크립트 불가)의 흰 카드에 표시, 숨긴 코드 보기, 광고 외부 이미지 기본 차단·이미지 표시, 나중에(오늘 저녁/내일 아침/다음 주)·숨기기·Confirm, 원문 보기(Gmail 앱 우선, 웹 fallback).
- Home 카드: 상위 5건 + Attention 링크, 메일 행은 앱 안 리더로 이동.
- 미구현(백엔드 Phase 2 대기): 메일별 카테고리 수정, 발신자 규칙, 기한 배지(`dueHint`는 값이 오면 표시).
- 미검증: 실메일 정리 패턴, Gmail 앱 특정 메일 직접 열기(실기기).
