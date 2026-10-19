# TASK — IMPL-01 메모 보관·복원과 영구 삭제 예외

## 상태

- 상태: Ready (설계 검토 Conditional pass — 착수 조건은 아래 "선행 작업"과 "설계 검토" 참고)
- 담당: Codex(DB·API·store·테스트) → Claude Code(화면). 같은 브랜치를 함께 쓰지 않는다.
- 브랜치(제안): `codex/impl-01-memo-archive` → `claude/impl-01-memo-archive-ui`
- 목표 완료일: 미정
- 관련: 설계 PR #42 `docs/contracts/archive.md`(미병합), 감사 A10, 사용자 결정(2026-10-05)

## 2026-10-05 Codex 착수 범위·진행 기록

- 사용자 최신 지시: 현재 `codex/impl-01-memo-archive`에서 **백엔드 보관·복원만** 구현. UI·영구 삭제 구현·AI API 추가·운영 DB 변경·배포·병합·push·PR 생성 제외.
- 원 TASK 상태는 Ready로 유지하며 전체 완료로 표시하지 않는다. backend 결과와 원 TASK의 UI·삭제 완료조건은 구분한다.
- 기준선: `e6a7ef0`(로컬 `origin/main`, TASK 문서 PR #44 반영), 마지막 migration `0004_free_madame_masque`. 독립 Codex worktree, 착수 시 clean.
- 번호 정리(사용자 승인 후): Task 29의 `0005_marvelous_ares`·0005 snapshot을 원본 그대로 가져오고 IMPL-01을 `0006_journal_archive`로 재생성했다. 통합 schema는 libraryItems와 journal archivedAt·인덱스를 모두 보존한다. 0006 snapshot의 prevId는 Task 29 0005를 가리킨다. journal idx·tag·when은 0005→0006 순차 적용으로 정리했다. 백업 브랜치는 수정하지 않았다.
- 미커밋 변경 백업: `.sites-runtime/impl01-before-migration-integration/`에 22개 파일 archive·SHA-256 manifest와 tracked patch를 보존·대조했다. Task 29의 필요한 library 서버·데이터·테스트만 현재 브랜치에 가져왔으며 UI·연결 화면·AI runtime 변경은 가져오지 않았다.
- 사용자 범위가 §5·§7·§11의 영구 삭제/UI 요구보다 우선한다. `DELETE`는 인증 후 `405 DELETION_DISABLED`로 거부하며 store에서도 삭제를 막는다. §7의 확인 토큰 삭제 계약은 이번에 구현하지 않는다.
- 기존 UI의 삭제 버튼은 수정하지 않아 405를 받는다. 보관 버튼·검색 배지·보관함 화면은 Claude UI 후속 작업으로 남는다.
- 결과·검증 증거: `docs/results/IMPL-01-backend.md`. 운영 D1 백업 수단은 미확인 상태 그대로이며, production 적용은 금지한다.

## 2026-10-05 UI 후속 구현 기록

- 최신 사용자 지시로 현재 `codex/impl-01-memo-archive`에서 Codex가 UI까지 구현했다. 앞선 backend-only 기록은 당시 범위를 설명하며, 현재 UI 제외 방침은 superseded다. 같은 브랜치 사용은 사용자 명시 지시에 따른다.
- 홈과 발자취의 메모 보관, 5초 되돌리기, `/archive` 목록·페이지 처리·복원·오류 재시도·빈 상태, 검색 보관 배지·보관함 이동 구현. 메모 DELETE 호출 제거. Lam 원본에는 보관 버튼을 붙이지 않는다.
- 현재 앱 네이비·시안 디자인과 shadcn Button을 유지하며 ArchiveMobile 목업의 설명·목록·복원·44px 터치 구조를 적용했다. 라이트 전면 재설계와 목업 영구 삭제 예외는 이번 범위에서 제외한다.
- 서버 HTML이 먼저 보일 때 클라이언트 초기화 전 입력 제출·버튼 클릭을 막았다. 복원 후 발자취 및 보관함 모바일 탐색은 새 서버 화면을 요청해 미리 가져온 화면/refresh 경합을 피한다.
- `.sites-runtime/impl01-before-ui/`에 기존 미커밋 29개 파일을 백업했다. backend·schema·0005/0006 metadata는 이번 UI 단계에서 변경하지 않았다.
- 로컬 Chrome 1440×1000·390×844에서 실제 개발 서버/API/D1 성공 흐름, 503 실패·재시도, 빈 상태, 30+1 페이지 검증 완료. 운영 데이터가 아닌 테스트 메모는 삭제하지 않고 복원해 보존했다.
- 이번 사용자 보관·복원 요청 범위는 완료. 원 문서의 영구 삭제 요구는 미구현/제외이며 production 백업·적용·배포는 여전히 금지다.
- 결과: `docs/results/IMPL-01-ui.md`.

## 1. 목표

일반 메모(`life_journal_entries`)를 지우는 기본 동작을 **보관**으로 바꾼다(사용자 결정 2026-10-05). 보관한 메모는 기본 화면에서 숨기고, **보관함과 검색에서 찾아 복원**할 수 있게 한다. 영구 삭제는 **보관함에서 별도 확인을 거친 경우에만** 가능한 예외로 남긴다.

## 2. 배경과 현재 상태 (`origin/main` 9e6f16a 기준으로 코드에서 확인)

| 항목 | 현재 | 근거 |
|---|---|---|
| 메모 삭제 | 확인 창(`window.confirm`) 하나 뒤 **영구 삭제** | `app/components/notes-panel.tsx` `remove()`, `DELETE /api/life/journal/[id]`, `life-data-store.mjs` `deleteJournal` |
| 메모 보관 | 없음. `archived_at` 컬럼 없음 | `db/schema.ts` `life_journal_entries` |
| 보관함 화면 | 없음 | — |
| Lam 학습일지 삭제 | **삭제 경로 없음**(생성·조회만) | `lam-journal-store.mjs`, `app/api/lam-journal/route.ts`(POST만) |
| 학습 자료·브리핑 기록 | `main`에는 저장소가 없다. Task 29(로컬, 미push)의 `library_items`는 삭제 API 없이 보관만 지원 | Task 29 `7ea7370` |
| AI 요청 삭제 | 연쇄 영구 삭제 | **이 TASK 범위 밖.** IMPL-04에서 삭제 경로를 닫고 기록을 읽기 전용으로 보존한다(자동 삭제 없음) |

## 3. 입력 자료와 기준 문서

- `lib/life/life-data-store.mjs`(소유자 범위 쿼리·검증 패턴), `tests/d1-test-helper.mjs`, `tests/life-data.test.mjs`
- `app/components/notes-panel.tsx`, `app/life/life-workspace.tsx`(발자취 목록), `lib/home/daily-briefing.mjs`, `lib/search/search-store.mjs`
- PR #42 `docs/contracts/archive.md`(제안, 2026-10-05 수정본은 일반 메모 전용)

## 4. 사용자 흐름

1. 홈 "자유롭게 기록 남기기" 또는 나의 삶 > 발자취에서 메모의 **보관** 버튼을 누른다(기존 휴지통 아이콘 대체).
2. 메모가 목록에서 바로 사라지고 "보관했습니다 · 되돌리기" 안내가 5초 동안 보인다. 되돌리기를 누르면 즉시 복원된다.
3. 나중에 **보관함**(`/archive`, 제안)에서 보관한 메모를 날짜순으로 보고 **복원**한다. 복원한 메모는 원래 날짜 위치로 돌아간다.
4. 통합 검색(`/search`)은 보관된 메모도 찾는다. 결과에 `보관됨` 표시가 붙고, 결과 목록 뒤쪽에 놓인다.
5. 정말 지워야 할 때만 보관함에서 메모의 ⋯ 메뉴 > **영구 삭제…**를 고른다. 확인 대화상자("되돌릴 수 없습니다")에서 **영구 삭제**를 눌러야 지워진다. 기본 포커스는 **취소**다.

## 5. 기능 요구사항

- MUST: 보관·복원 API, 보관함 목록, 보관되지 않은 메모의 영구 삭제 거부(`409 ARCHIVE_FIRST`), 확인 토큰 없는 영구 삭제 거부(`422 CONFIRMATION_REQUIRED`).
- MUST: 기본 목록(홈 메모, 발자취, 날짜 브리핑 집계)은 `archived_at IS NULL`만 보여 준다.
- MUST: 검색은 보관 메모를 제외하지 않고 `archived: true`로 표시한다.
- MUST: 보관된 메모는 수정할 수 없다(`409`). 먼저 복원해야 한다.
- MUST: Lam 학습일지, 학습 자료·브리핑·파일 기록에 **삭제 경로를 새로 만들지 않는다.** 이 TASK는 메모만 다룬다.
- SHOULD: 홈·발자취의 아이콘 버튼 터치 영역을 44px 이상으로 한다(현재 32px, 감사 A9).

## 6. 데이터 모델과 상태 변화 (DB/migration — 제안)

```sql
-- migration 번호: 임시(NNNN). 구현을 시작할 때 기준 브랜치의 마지막 migration을 확인하고 그 다음 번호로 정한다.
-- (push되지 않은 Task 29도 0005를 쓰지만 올릴 시점이 미정이므로 지금 번호를 확정하지 않는다)
ALTER TABLE life_journal_entries ADD COLUMN archived_at TEXT;
CREATE INDEX life_journal_user_archived_idx ON life_journal_entries(user_id, archived_at, occurred_at);
```

- 기존 행은 모두 `archived_at = NULL`(보관 안 됨)로 시작한다. 데이터 이전·변환은 없다.
- 상태 전이: `활성 → 보관`(archive) · `보관 → 활성`(restore) · `보관 → 삭제됨`(permanent delete, 예외). `활성 → 삭제됨`은 금지.
- 원장: Sites D1. 외부 동기화 없음.
- rollback(`db/rollback/NNNN_journal_archive.sql`, 제안): 인덱스 삭제 후 `ALTER TABLE … DROP COLUMN archived_at`. **rollback하면 보관 표시가 사라져 보관했던 메모가 다시 기본 목록에 나타난다**(메모 자체는 보존). 영구 삭제된 행은 rollback으로 되살아나지 않는다. production 적용·rollback은 사용자 승인 후에만 한다.

## 7. API 계약 (제안 — 현재 구현 없음)

공통: `getChatGPTUser()` 인증(없으면 401), 모든 쿼리 `user_id = ?`, 다른 사용자 id는 404, 오류 본문 `{ error, code }`.

| Method · Path | 요청 | 성공 | 오류 |
|---|---|---|---|
| `PATCH /api/life/journal/:id` (기존 확장) | 본문이 `{ "archived": true }` 또는 `{ "archived": false }`뿐이면 보관/복원. 그 밖의 본문은 기존 수정 동작 | `200 { item: { id, archivedAt } }` | 404 / 보관 상태에서 내용 수정 시 `409 STATE_CONFLICT` |
| `GET /api/life/journal/archived?cursor=` (신규) | — | `200 { items: [{ id, occurredAt, title, snippet, projectId, archivedAt }], nextCursor }` (보관 시각 역순, 30건) | 503 |
| `DELETE /api/life/journal/:id` (**동작 변경**) | `{ "confirm": "PERMANENT_DELETE", "expectedArchivedAt": "<ISO>" }` | `200 { ok: true, deleted: { kind: "note", id } }` | 보관 안 됨 `409 ARCHIVE_FIRST` · confirm 누락 `422 CONFIRMATION_REQUIRED` · `expectedArchivedAt` 불일치 `409 STATE_CONFLICT` · 404 |

- 기존 `DELETE` 호출부(`notes-panel.tsx`)는 같은 TASK에서 보관 버튼으로 바꾼다. 그러지 않으면 기존 버튼이 409를 받는다.
- 검색: `search-store.mjs`의 journal 결과에 `archived` 필드를 추가하고 `ORDER BY archived_at IS NOT NULL, occurred_at DESC`로 정렬한다.
- 날짜 브리핑: `listByUser`의 journal 쿼리에 `archived_at IS NULL`을 추가하면 `buildDailyBriefing`은 바꿀 필요가 없다.

## 8. 인증·권한·기밀·승인 경계

- 자동 실행 가능: 본인 메모의 보관·복원.
- 사용자 확인 필요: 영구 삭제(대화상자 확인 + 서버 확인 토큰). production migration 적용과 배포는 사용자 승인 후.
- 로그: 메모 제목·본문을 로그에 남기지 않는다(`error.name`만).

## 9. UI 상태

| 화면 | 로딩 | 빈 상태 | 오류 | 성공 |
|---|---|---|---|---|
| 메모 목록(홈·발자취) | 버튼 스피너, 다른 버튼 비활성 | 기존 문구 유지 | "보관하지 못했습니다. 메모는 그대로 있습니다." + 다시 시도 | 목록에서 사라짐 + 토스트 "보관했습니다 · 되돌리기"(5초, `aria-live=polite`) |
| 보관함 `/archive` | 목록 스켈레톤 | "보관한 메모가 없습니다." | "보관함을 불러오지 못했습니다. 저장된 메모는 안전합니다." + 다시 시도 | 복원 시 항목 사라짐 + "복원했습니다" |
| 영구 삭제 대화상자 | 확인 버튼 스피너 | — | 409 ARCHIVE_FIRST → "먼저 보관해 주세요" · 409 STATE_CONFLICT → "다른 곳에서 복원되었습니다. 새로고침" · 네트워크 → 입력 유지, 다시 시도 | 대화상자 닫힘 + "영구 삭제했습니다"(되돌리기 없음) |
| 검색 결과 | 기존 | 기존 | 기존 | 보관 메모에 `보관됨` 배지 |

중복 실행: 보관·복원은 멱등이다(이미 보관된 메모를 다시 보관하면 `archived_at`을 덮어쓰지 않고 200). 영구 삭제는 `expectedArchivedAt`으로 동시 복원과의 경합을 막는다. 자동 재시도는 하지 않는다.

## 10. 데이터 보존·복구

행 수 확인 쿼리(적용 전후, 읽기 전용):

```sql
-- 적용 전
SELECT count(*) AS notes FROM life_journal_entries;
-- 적용 후 (notes는 적용 전과 같아야 하고 archived는 0이어야 한다)
SELECT count(*) AS notes, sum(archived_at IS NOT NULL) AS archived FROM life_journal_entries;
```

- 보관은 행·본문·관계(goal/project)를 바꾸지 않는다.
- 복원은 `archived_at = NULL`만 바꾼다.
- 영구 삭제만 행을 지운다. 복구 수단이 없음을 대화상자에 명시한다. (선택 제안) 본문 없이 `deletion_log(user_id, kind, item_id, deleted_at)`를 남기는 것은 별도 결정 사항이다.
- 학습 자료·브리핑·Lam 기록은 이 TASK에서 변경하지 않는다.

## 11. 구현 순서

1. migration + rollback + migration 테스트(빈 DB, 기존 DB 적용, rollback)
2. store: `archiveJournal`, `restoreJournal`, `listArchivedJournal`, `deleteJournal`(조건부), `listByUser` 필터
3. API(PATCH 분기, GET archived, DELETE 조건) + route 테스트
4. 검색 `archived` 표시
5. 화면: 메모 보관 버튼·토스트, `/archive` 페이지, 영구 삭제 대화상자, 검색 배지
6. 회귀 테스트, build

## 12. 테스트 시나리오

- 정상: 보관 → 기본 목록·날짜 브리핑에서 빠짐, 보관함·검색에는 나옴 → 복원 → 원래 위치·본문·관계 그대로.
- 빈 상태: 보관함 비었을 때 문구.
- 예외 경계: 보관 안 된 메모 DELETE → 409, 행 그대로. confirm 없는 DELETE → 422, 행 그대로. 보관 메모 내용 수정 → 409.
- 동시성: 보관함에서 영구 삭제 요청 중 다른 곳에서 복원 → `expectedArchivedAt` 불일치 409.
- 격리: 다른 사용자 메모 보관·복원·삭제 → 404.
- 회귀: `pnpm test:life`, `test:search`, `test:lam` 기존 시나리오 통과. Lam 학습일지에 DELETE 라우트가 없음을 확인하는 테스트.
- 검증 명령: `pnpm validate:project`, 지정 테스트, `pnpm build`.

## 13. 선행 작업

- **필수:** 사용자 승인으로 이 TASK 문서 PR 병합.
- **착수 시 확인:** 기준 브랜치의 마지막 migration을 확인해 번호를 정한다. Task 29와 백업 브랜치는 보존하고 push·수정하지 않는다(올릴 시점 미정).
- **권장:** PR #43 병합(`pnpm validate:project`가 현재 `main`에서 실패하므로).
- 선택: PR #42 병합(설계 기준 문서). 병합되지 않아도 이 TASK는 자체 계약만으로 구현할 수 있다.

## 14. 완료조건

- [ ] 메모의 기본 동작이 보관이고, 보관 메모가 기본 화면에서 보이지 않는다.
- [ ] 보관함과 검색에서 보관 메모를 찾고 복원할 수 있다.
- [ ] 영구 삭제는 보관함의 확인 대화상자를 거쳐서만 가능하고, 서버가 그 밖의 경로를 거부한다.
- [ ] Lam 학습일지·학습 자료·브리핑에 새 삭제 경로가 없다.
- [ ] migration 번호를 착수 시점 기준 브랜치의 마지막 migration 다음 번호로 확정하고 PR에 근거를 남겼다.
- [ ] migration·rollback 테스트와 지정 테스트, `pnpm build` 통과. `pnpm validate:project`는 통과했거나, 실패 시 원인을 PR에 기록했다.
- [ ] **데이터 변경 검증:** migration 적용 전후 행 수를 기록해 PR에 남긴다(§10 쿼리). 의도하지 않은 행 수 변화가 없어야 한다.
- [ ] **복구 가능한 백업:** production 적용 전에 D1 백업(export 또는 플랫폼 복구 지점)을 만들고, 그 백업을 로컬 D1에 복원해 행 수가 같음을 확인한다. Sites D1에서 쓸 수 있는 백업 수단은 **미확인** → 확인되지 않으면 production에 적용하지 않는다.
- [ ] 부분 인덱스: 이 TASK는 부분 인덱스(`WHERE` 절)를 쓰지 않는다. 설계가 바뀌어 쓰게 되면 IMPL-02와 같은 로컬 D1 검증을 거친다.
- [ ] 모바일 390px·데스크톱에서 보관·복원·영구 삭제 흐름을 화면으로 확인했다.
- [ ] `PROJECT_STATE.md`·`DECISIONS.md` 갱신(결정 번호는 Task 29 정리 후 확정).

## 15. 범위 밖 항목

- AI 요청·Run·Review 기록의 보관·삭제(IMPL-04: 읽기 전용 보존)
- 목표·프로젝트·영역 보관 변경(IMPL-02)
- 통합 기록(`/history`) 화면 — 보관함은 우선 `/archive`에 두고 이후 옮길 수 있다
- production migration 적용, 배포

## 16. 결과 보고 형식

`CODEX_RESULT_TEMPLATE.md`를 사용한다.

## 17. 중단·에스컬레이션 조건

- 기존 메모 데이터를 변환하거나 지워야 하는 상황이 생기면 중단한다.
- 착수 시점 기준 브랜치의 migration 번호와 충돌이 생기면 번호를 다시 정하고, 해결되지 않으면 중단한다.
- production D1 백업 수단을 확인하지 못하면 production 적용을 하지 않는다.
- 기존 테스트가 새 변경으로 실패하고 원인을 해소하지 못하면 중단한다.

## 설계 검토

- 검토 문서: `DESIGN_REVIEW_CHECKLIST.md`
- 판정: **Conditional pass** (Claude Code, 2026-10-05)
- 확인한 항목: 사용자 결정에 직접 기여, 화면으로 검증 가능한 완료조건, 범위 밖 명시, 기존 store·테스트 재사용, 삭제 전 승인 게이트(확인 토큰 + 보관 선행), rollback 경로와 그 한계 명시, 로딩·빈·오류·경합 상태 정의
- 발견 결함과 수정: (1) 기존 `DELETE` 호출부가 동작 변경 후 409를 받게 되는 문제 → 같은 TASK에서 UI를 보관 버튼으로 교체하도록 명시. (2) 보관함 위치가 `/history`(미구현)에 의존 → 임시 `/archive`로 독립.
- 해소 조건: 착수 시 migration 번호 확정, 백업 수단 확인.
- 잔여 위험: rollback 시 보관 표시가 사라진다(데이터 손실은 없음). 보관함 URL은 이후 바뀔 수 있다.

## 2026-10-05 보관·복원 UI 시각 수정

- 후속 사용자 지시에 따라 기존 네이비 유지 방침을 보관함 화면에 한해 대체했다. 저장소 ArchiveMobile·States·design-spec과 대조해 light/dark 토큰, 단일 목록 카드, 44px 복원, 빈/오류/5초 성공 안내, desktop232px sidebar·mobile16px 여백을 적용했다.
- 전용 ArchiveDesktop 목업은 없으므로 공통 desktop shell 규격을 사용했다. 미확인 캔버스 화면을 추측하지 않았다. 자료 필터·영구 삭제·전역5탭/FAB·프로젝트 태그는 추가하지 않았다.
- 1440/390 전후 렌더링, 실제 local D1 UI·전체121테스트·문서 검증·빌드 완료. backend·migration·Task29 백업 보존, 운영 접근·배포·병합·push·PR 없음.
- 상세 checklist·변경 파일·잔여 차이: `docs/results/IMPL-01-visual-review.md`.

## 2026-10-05 Claude Design 오늘 화면 대조 정정

- 사용자가 첨부한 오늘1440/390 화면과 일치해야 한다고 재지시했다. 보관함만 수정하고 기존 홈/4탭을 유지했던 해석을 정정해 Main·TodayMobile 기준 홈 layout과 홈/보관함 공통5개 navigation을 수정했다.
- 기존 메모 기능은 수집 dialog에서 유지. 서버 데이터 읽기만 연결했으며 API/schema/migration 변경·새 AI·삭제·운영 접근 없음. local UI·전체121테스트·문서·빌드 검증 완료.
- 다음 단계/완료·미루기 모델, calendar/inbox 전용 화면은 없어 실제 지원 기능과 빈 상태로 대체했다. **전체 목업 일치는 Partial**이다. 차이를 숨기거나 샘플을 실제 데이터처럼 만들지 않는다.
- 결과/체크리스트/전후 증거: `docs/results/IMPL-01-today-design-correction.md`.

## 2026-10-05 배경 확인 누락 보정

- 사용자 오늘 화면이 네이비라는 보고를 실제 열린 브라우저에서 재현했다. 자동 `prefers-color-scheme:dark` rule과 기존 문서 바탕이 원인이었다.
- 최신 사용자 목업 우선 지시로 오늘·보관함을 OS 설정과 관계없는 light로 고정했다. 이전 시스템 dark 구현/검증 기록은 superseded다.
- 실제 사용자 탭과 1440/390 OS dark/light 회귀 검증 완료. 최신 증거는 `docs/results/IMPL-01-today-design-correction.md` 상단 보정 기록 참조.
