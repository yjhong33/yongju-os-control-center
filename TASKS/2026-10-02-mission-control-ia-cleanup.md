# Task 27 — Mission Control 정보 구조 정비

- 상태: Partial (구현·검증 완료, owner-only 배포 미실행)
- 선행: Task 24 모바일 정보 위계 개선, Task 25 내부 Run·Review 흐름, Task 26 OpenAI Runtime

## 1. 목표

제품 마스터 프롬프트 기준 전체 감사에서 발견된 홈 화면 과밀, 죽은 네비게이션, 검색 부재 간극 중 **외부 연결 없이 지금 구현 가능한 세 가지**를 해소한다. Gmail·Drive·Calendar 연동과 AI 콘텐츠 인박스는 Site runtime에 실제 OAuth가 없는 상태에서 구현하면 "연결된 것처럼 보이는 가짜"가 되므로 이번 범위에서 제외한다.

## 2. 배경과 현재 상태

감사 결과(코드 직접 확인):

- 홈(`app/page.tsx`)은 12개 섹션(운영 보드, 8개 기능 카드, 4개 개입 타일, 진단 패널 등)이 상시 펼쳐져 PRODUCT.md의 "오늘 요약은 짧게" 원칙과 반대로 과밀했다.
- 사이드바에 `href: null`인 Approval Queue·Mail & Files·Runs가 "다음 개발 단계에서 연결됩니다" 툴팁과 함께 비활성 상태로 남아 있었다. 실제 approvals 데이터 모델은 어디에도 없고, 홈의 "승인 큐" 카드도 `approvals: []` 고정값으로 항상 빈 상태였다.
- 홈과 학습일지(`app/lam-journal/page.tsx`)가 각자 사이드바 마크업을 중복 작성했고, 학습일지 사이드바는 `/life`, `/workroom` 링크가 없어 2개 항목뿐이었다.
- 목표·프로젝트·발자취·Lam 학습일지·AI 요청이 모두 실데이터로 D1에 쌓이지만 통합 검색이 전혀 없었다.

## 3. 입력 자료와 기준 문서

- PRODUCT.md, Task 20 설계 문서(`TASKS/2026-09-29-yongju-os-life-operating-system.md`)의 핵심 UX 원칙
- 기존 `lib/life/life-data-store.mjs`, `lib/ai/ai-request-store.mjs`, `lib/lam/lam-journal-store.mjs`의 owner-scoped 쿼리 패턴
- `tests/d1-test-helper.mjs`의 D1 테스트 규약

## 4. 사용자 흐름

1. 사용자가 홈을 열면 지금 판단·오늘의 실행 보드·핵심 퀘스트·프로젝트 건강도·AI 작업 CTA만 먼저 보인다.
2. 기능 상태나 Notion/persistence/recovery 진단이 필요하면 해당 카드를 펼쳐 확인한다.
3. 사용자가 헤더 또는 사이드바의 검색 아이콘을 눌러 `/search`로 이동한다.
4. 검색어를 입력하면 본인 소유의 목표·프로젝트·발자취·Lam 학습일지·AI 요청 중 일치하는 항목을 날짜순으로 보고, 눌러서 원본 화면으로 이동한다.

## 5. 기능 요구사항

- MUST: 비활성 nav 항목과 항상 빈 승인 큐 카드를 제거한다.
- MUST: 홈의 기능 상태 그리드와 연결/이정표 진단을 기본 접힌 상태로 전환한다.
- MUST: 홈·학습일지 사이드바가 동일한 공통 nav 설정을 사용한다.
- MUST: `/search`가 인증된 소유자 범위에서만 결과를 반환한다.
- SHOULD: 모바일 하단 탭 4개 슬롯 구성은 변경하지 않는다.

## 6. 데이터 모델과 상태 변화

- 읽는 데이터: `life_goals`, `life_projects`, `life_journal_entries`, `lam_journal_entries`, `ai_requests` (모두 기존 테이블, 읽기 전용 LIKE 검색).
- 쓰는 데이터: 없음. 새 테이블·migration 없음.
- 허용 상태 전이: 없음(조회 기능).

## 7. API·도구·외부 연결

- 내부: `lib/search/search-store.mjs`의 `createSearchStore(db).search(userId, query)`.
- 외부 서비스: 없음.
- mock/adapter 경계: 전부 실제 D1 조회이며 mock 없음.

## 8. 인증·권한·기밀·승인 경계

- `/search`는 `requireChatGPTUser("/search")`로 보호한다.
- 검색 조건에 `user_id` 바인딩을 모든 쿼리에 적용해 다른 사용자 데이터 노출을 차단한다.
- 저장하거나 출력하면 안 되는 정보: 없음(요청 비밀값 없음).

## 9. 오류·빈 상태·중복 실행·재시도

- D1 바인딩 부재/조회 실패 시 "검색 저장소를 불러오지 못했습니다" 표시, storageAvailable=false.
- 빈 검색어: 안내 문구만 표시, 쿼리 실행 안 함.
- 결과 없음: 검색어를 그대로 보여주며 다른 검색어 안내.
- LIKE 와일드카드(`%`, `_`)는 바인딩 전 escape 처리해 의도치 않은 전체 매칭을 방지.

## 10. 구현 순서

1. `lib/search/search-store.mjs` + `tests/search.test.mjs` (순수 쿼리/검증 단위).
2. 공통 nav 설정(`app/components/nav-items.ts`, `sidebar-nav.tsx`, `search-link.tsx`).
3. `app/search/page.tsx` 라우트.
4. 홈/학습일지/나의 삶/작업실 페이지에 검색 진입점과 공통 사이드바 적용, 홈 정보량 축소.

## 11. 테스트 시나리오

- 정상: 여러 테이블에 걸친 키워드 매칭, 최신순 정렬.
- 빈 상태: 빈 검색어, 결과 0건.
- 권한/연결 실패: 다른 owner 데이터 비노출, D1 부재.
- 회귀: 기존 86개 테스트 전체 재통과.
- 보안·승인 경계: LIKE 와일드카드 escape, owner 불일치 시 빈 결과.

## 12. 완료조건

- [x] 홈 화면 첫 화면이 지금 판단·실행 보드·핵심 퀘스트·프로젝트 건강도·AI 작업 CTA로 축소되고, 세부 진단/기능 목록은 펼쳐야 보인다.
- [x] 비활성 nav 항목(Approval Queue/Mail & Files/Runs)과 항상 빈 승인 큐 카드가 제거된다.
- [x] 홈과 학습일지 사이드바가 동일한 4개 실제 링크와 검색 링크를 공유한다.
- [x] `/search`에서 목표·프로젝트·발자취·Lam 학습일지·AI 요청을 찾고 원본 화면으로 이동할 수 있다.
- [x] 다른 사용자 데이터가 검색 결과에 섞이지 않는다(테스트로 검증).
- [x] 기존 테스트 86개 + 신규 검색 테스트 7개 = 93개 전체 통과.
- [x] `pnpm validate:project`, `pnpm build` 통과.
- [ ] owner-only 배포 — 이 세션에 Sites 배포 자격 증명이 없어 실행하지 못했다.

## 13. 범위 밖 항목

- Gmail·Drive·Calendar Site runtime 연동.
- AI가 전달하는 콘텐츠 인박스/라이브러리(이메일 수집·요약 보존).
- Approval Queue 실제 데이터 모델 재구축.
- `app/workroom/workroom-workspace.tsx`의 기존(사전 존재) lint 오류 수정.

## 14. 결과 보고 형식

`CODEX_RESULT_TEMPLATE.md` 형식을 아래 "검증 결과"에 준해 적용한다.

## 15. 중단·에스컬레이션 조건

- owner-only Sites 배포 자격 증명 필요 — PMO/사용자 인계.
- Gmail/Drive/Calendar 연동 착수 시 OAuth scope와 승인 경계 재확인 필요.

## 설계 검토

- 검토 문서: `DESIGN_REVIEW_CHECKLIST.md`
- 판정: Pass
- 발견 결함과 수정: 없음. 승인 큐/비활성 nav 제거가 기존 기능 삭제처럼 보일 수 있어, 실제 데이터 모델이 전혀 없는 영구 placeholder였음을 확인하고 제거 근거로 기록했다.
- 잔여 위험: 홈 레이아웃 변경은 시각적 변경이라 실제 브라우저 확인이 필요하지만 이 세션은 ChatGPT 인증 중계가 없어 수행하지 못했다(Task 21 이후 반복된 제약).
- 검토자와 날짜: Claude, 2026-10-02

## 검증 결과

| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| `pnpm validate:project` | Pass | "Project documentation validation passed (13 files)." |
| 전체 유닛 테스트 (`node --test tests/*.test.mjs`) | Pass | 93/93 (기존 86 + 신규 `search.test.mjs` 7) |
| `pnpm build` | Pass | `/search` 라우트가 빌드 출력의 라우트 목록에 생성됨 확인 |
| `npx tsc --noEmit` 기준선 대조 | 동일 | 변경 전/후 동일한 7건의 기존 타입 오류만 존재, 신규 오류 0건 |
| `pnpm lint` | 기존 오류 1건(무관 파일) | `workroom-workspace.tsx`의 사전 존재 `Date.now()` impure-render 오류, 이번 변경과 무관 |

## 가정

- `/search`는 기존 `/life`, `/workroom`과 동일하게 `requireChatGPTUser` 보호 페이지로 간주했다. 되돌릴 수 있는 가정이며 영향은 없음.
- 모바일 하단 탭 4슬롯을 유지하기 위해 검색은 하단 탭 대신 각 페이지 헤더 아이콘과 데스크톱 사이드바에만 노출했다.

## 잔여 위험

- 실제 브라우저(모바일/데스크톱) 시각 확인 미수행 — 이 세션에 ChatGPT 인증 중계 없음.
- 홈 정보 재배치가 기존 사용자의 익숙한 레이아웃을 바꾸므로, 배포 후 실제 사용 중 피드백 확인 필요.

## 외부 영향과 승인

- 외부 발송·공개·비용·삭제: 없음.
- 사용한 비밀값: 없음.
- 필요한 승인: owner-only Sites 배포 실행(자격 증명 보유자).

## 후속 작업

- owner-only Sites 배포와 실제 화면 확인.
- Gmail/Drive/Calendar Site runtime 연결은 OAuth 경로 확정 후 별도 TASK.
- Approval Queue는 실제 승인 데이터 모델이 필요해지는 시점에 별도 TASK로 재설계.
