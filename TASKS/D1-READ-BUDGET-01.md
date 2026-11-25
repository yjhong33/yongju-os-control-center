# TASK — D1 읽기량 줄이기 (Gmail Attention 전체 메일함 스캔)

## 상태

- 상태: Completed
- 담당: Codex (backend · D1). 프론트 쪽 완화는 Claude가 이미 반영(아래 2절).
- 목표 완료일: 가능한 빨리 — 같은 일이 반복되면 매일 KST 오전 9시 전까지 두 앱이 데이터를 못 읽는다.
- 관련 실행: friends 배포 run 45415093193 (2026-11-24 14:33 UTC) `D1 free tier daily row read limit exceeded [code: 7500]`.

## 1. 목표

Cloudflare 계정 전체가 D1 무료 한도(하루 읽기 행 약 500만)를 넘지 않도록, 사용자 몇 명 규모에서 하루 읽기 행 수를
한도의 10% 이하로 낮춘다. 데이터·화면 결과는 그대로 둔다.

## 2. 배경과 현재 상태

- 2026-11-24 저녁, 계정 전체가 하루 읽기 행 한도를 넘겨 친구용 배포의 migration 확인 단계가 실패했다.
  한도는 계정 단위라 개인 앱·친구용 앱 모두 그 시간 이후 D1 읽기가 실패했을 가능성이 크다.
- 유력 원인(코드 읽기로 추정, 계측 전): `lib/gmail/attention-query.mjs`의 `cohort()`가 매 요청마다
  `gmail_attention_messages WHERE user_id=?` **전체**에 `row_number() OVER (PARTITION BY thread_id …)`를 돌린다
  (range=all이면 기간 제한 없음). D1은 반환 행이 아니라 **스캔한 행**을 센다.
  - 목록 `GET /api/gmail/attention`: 같은 cohort를 3번(목록 · count · pinned) → 요청당 약 3×N 행.
  - 요약 `GET /api/gmail/attention/summary`: category 집계 + label 집계(json_each) → 요청당 약 2×N 행 이상.
  - Home bootstrap의 attention 5건 미리보기도 같은 경로.
  - N = 사용자가 동기화한 메일 수(배지 99+ 사용자 기준 수만 건 가능) → 홈 한 번 열 때 수십만 행.
- 프론트에서 이미 반영한 완화(claude/friendly-ptolemy-37h1pi):
  - 5분 Gmail 자동 동기화가 **실제로 메일이 바뀐 경우에만** `yongju-gmail-refresh`를 보낸다(예전엔 매번 → 메일 화면 전체 재조회).
  - 배지 요약 캐시 20초 → 2분, 앱 복귀 시 3분. 사용자의 확인·삭제 등 변경 이벤트는 즉시 갱신.

## 3. 입력 자료와 기준 문서

- 필수 입력: `lib/gmail/attention-query.mjs`, `lib/gmail/attention-api.mjs`, `drizzle/0027_gmail_attention_inbox.sql`,
  `drizzle/0028…`, `drizzle/0032_gmail_attention_promotions.sql`, Home bootstrap(`/api/home/bootstrap`).
- 재사용할 코드·문서: 기존 index `gmail_attention_owner_received_idx`, `gmail_attention_owner_thread_idx`.

## 4. 사용자 흐름

변화 없음. Attention 목록·배지·라벨 탭·Home 미리보기의 내용과 순서가 지금과 같아야 한다.

## 5. 기능 요구사항

- MUST: 먼저 계측 — 엔드포인트별 `meta.rows_read`(D1 결과 meta)를 로그로 남겨 하루 상위 5개를 확인하고 결과를 보고.
- MUST: 스레드 최신 메일 판정을 요청마다 window 함수로 다시 계산하지 않는다. 예: 동기화 시 `is_thread_latest` 열을
  갱신하고 `(user_id, is_thread_latest, received_at)` index로 읽기, 또는 동등한 방법.
- MUST: count/요약을 매 요청 전체 재집계하지 않는다(동기화·확인 시 갱신되는 사용자별 요약 행, 또는 동등한 캐시).
- MUST: 다른 상위 원인(계측에서 나온 것)이 있으면 같은 기준으로 줄인다.
- SHOULD: 계정 하루 rows_read를 확인할 수 있는 방법을 docs에 남긴다(Cloudflare 대시보드/GraphQL Analytics).

## 6. 데이터 모델과 상태 변화

- 쓰는 데이터: 새 열·요약 테이블이 필요하면 migration 추가(원격 적용은 기존 배포 파이프라인 규칙대로).
- 원장과 동기화 방향: Gmail → D1 단방향, 기존과 같음.

## 7. API·도구·외부 연결

- 내부 인터페이스: 응답 계약(필드·의미)은 바꾸지 않는다.
- 외부 서비스: 없음. 비용 발생 변경(유료 플랜) 없음.

## 8. 인증·권한·기밀·승인 경계

- 자동 실행 가능: 코드·테스트·로컬 D1 측정.
- 사용자 승인 필요: Cloudflare 플랜 변경, 운영 D1 직접 조회/수정.
- 저장하거나 출력하면 안 되는 정보: 메일 제목·본문·주소를 로그에 남기지 않는다(rows_read 숫자와 경로만).

## 9. 오류·빈 상태·중복 실행·재시도

- 예상 오류와 사용자 표시: 기존과 같음.
- idempotency/중복 방지: `is_thread_latest`(또는 대안) 갱신은 같은 동기화를 두 번 돌려도 같은 결과.
- 재시도 횟수와 중단 조건: 기존 동기화 규칙 유지.

## 10. 구현 순서

1. 계측 → 상위 원인 보고. 2. 스레드 최신 판정 저장. 3. 요약 캐시. 4. 전후 rows_read 비교.

## 11. 테스트 시나리오

- 정상: 같은 메일 데이터로 바꾸기 전후 목록·요약·라벨 결과가 같다(스냅샷 비교).
- 빈 상태: 메일 0건, 연결 안 됨.
- 권한/연결 실패: 기존 테스트 유지.
- 회귀: `tests/*attention*`, Home bootstrap 테스트.
- 보안·승인 경계: 다른 사용자 메일이 섞이지 않는다(user_id 경계).

## 12. 완료조건

- 메일 2만 건 합성 데이터에서 Home 한 번 열기(bootstrap + summary)의 rows_read가 바꾸기 전 대비 90% 이상 감소한 수치 보고.
- 결과 동일성 테스트 통과, validate/test/build 통과.

## 13. 범위 밖

UI 변경, Cloudflare 플랜 변경, 새 외부 서비스.

## 14. 보고

docs/results/D1-READ-BUDGET-01.md에 엔드포인트별 전후 rows_read 표.

## 15. 중단·에스컬레이션 조건

응답 계약을 바꿔야 하거나 운영 D1 직접 작업이 필요하면 구현하지 않고 대안을 보고.

## 설계 검토 (2026-11-25)

Pass. 명시된 사용자 구현 승인 범위에서 Ready로 정리. 요청별 meta.rows_read 계측을 먼저 합성 2만 메일로 실행한다. 원격 D1/실운영 하루 상위 순위는 조회하지 않는다. all-time 및 KST 주간 thread head와 작은 집계 bucket을 트리거로 원자적으로 유지하여 sync/확인/라벨/삭제 경로의 누락을 방지한다. 주간 최신, snooze 시간 만료, 원래 pinned/label 필터를 보존한다. migration은 추가만 하며 로컬에서 backfill/복구를 검증한다.

## 완료 증거

- docs/results/D1-READ-BUDGET-01.md: Home+summary 489,369→119 rows_read (99.976%), 응답 JSON 동일.
- 최종 전체 테스트 731/731, validate/typecheck/build 통과. 새 migration 0036은 로컬에서만 검증. 운영 일간 순위·적용·배포는 미검증.
