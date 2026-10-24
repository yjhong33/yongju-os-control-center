# TASK — FE-1 v2 보관함 화면 (IMPL-01 화면 부분: 보관·복원)

## 상태

- 상태: **In progress**
  - 완료: v2 셸과 보관함 미리보기, mock 기반 UI 검증
  - 미완료: 실제 앱 페이지(`/archive`) 적용, 실제 IMPL-01 API 연동
  - 미완료(범위 밖, FE-0 2단계·화면 TASK): 홈·나의 삶·Lam·검색의 v2 전환
- 담당: Claude Code(화면). backend는 Codex IMPL-01(`TASKS/2026-10-05-impl-01-memo-archive-restore.md`, Ready).
- 브랜치: `claude/FE-0-1-v2-shell-archive` (커밋·푸시·PR 없음, 2026-10-05 사용자 지시)
- 근거: IMPL-01 §7 API 계약·§9 UI 상태, 설계 Draft PR #45 화면 D9·M8, 결정 D-9

## 1. 목표

보관한 메모를 v2 보관함에서 찾고, 복원하고, 5초 안에 되돌릴 수 있게 한다.

**범위: 보관·복원만.** 영구 삭제는 이번 범위에서 제외한다(2026-10-05 사용자 지시). 영구 삭제 버튼·확인창·클라이언트 요청·mock 동작·관련 테스트를 두지 않으며, `DELETE` API를 호출하는 코드가 없다. 기존 메모 데이터와 관계는 바꾸거나 지우지 않는다.

## 2. 배경과 현재 상태

- IMPL-01 backend와 이전 디자인의 `/archive` 화면은 Codex worktree(`../yongju-os-codex`, `codex/impl-01-memo-archive`)에 **미커밋**으로 있다. 이 브랜치(`origin/main` `e6a7ef0` 기준)에는 해당 API가 없다.
- 그래서 `/archive` 라우트 파일을 만들지 않고(Codex 파일과 충돌), 재사용 가능한 화면 컴포넌트와 계약 클라이언트를 만들었다.

| 구분 | 파일 | 상태 |
|---|---|---|
| 실제 연동 클라이언트 | `lib/archive/archive-client.mjs` `createArchiveHttpSource` | IMPL-01 §7 계약의 `GET archived`·`PATCH {archived}`만 구현. **실제 서버와는 아직 연결해 보지 않음**(가짜 fetch 단위 테스트만) |
| 계약 기반 mock | 같은 파일 `createArchiveMockSource` | 미리보기·테스트 전용. 실제 API가 지원하는 동작(목록·cursor·복원·다시 보관)과 계약상 응답(503, 404)만 흉내 낸다. 화면에 "샘플 · 계약 기반 mock" 배지 |
| 화면 | `app/components/v2/archive/archive-view.tsx`, `archive.css` | `source="http"`(기본) / `source="mock"` |
| 개발용 미리보기 | `app/v2-preview/archive/page.tsx` | production 빌드에서 404(확인). 상태: normal · empty · load-error · restore-error · restore-stale |

## 4. 사용자 흐름

1. 보관함에서 보관한 메모 목록(보관 시각 역순)을 본다. 불러온 목록 안에서 제목·요약으로 찾는다(서버 검색 아님).
2. **복원** → 목록에서 사라지고 토스트 "복원했습니다 · 원래 위치 열기 · 되돌리기"(5초).
3. **되돌리기** → 다시 보관(`PATCH {archived:true}`)되어 목록 맨 위로 돌아온다.

## 5. 기능 요구사항

- [x] 목록·더 보기(cursor)·불러온 항목 안 검색
- [x] 복원 + 5초 되돌리기 + 원래 위치 링크(`/life#footsteps`, D-3 임시)
- [x] 상태: 로딩 스켈레톤, 빈 목록, 불러오기 실패(다시 시도), 복원 실패(메모는 보관함에 유지), 복원 대상 없음(404 → 안내 후 목록 새로고침), 되돌리기 실패 안내
- [x] 중복 클릭 방지(진행 중 다른 복원 버튼 비활성)
- [x] 종류 칩: 메모만 활성. 프로젝트(IMPL-02)·이전 AI 기록(IMPL-04)은 "준비 중"
- [ ] 실제 `/archive` 라우트 적용과 실제 API 연동(§12 통합 검증)

## 7. API 계약 (IMPL-01 §7 중 사용하는 부분만, 변경 제안 없음)

| 사용 | 요청 | 응답 |
|---|---|---|
| 목록 | `GET /api/life/journal/archived?cursor=` | `{ items:[{id, occurredAt, title, snippet, projectId, archivedAt}], nextCursor }` |
| 복원 | `PATCH /api/life/journal/:id` `{archived:false}` | `{ item:{id, archivedAt} }` |
| 되돌리기(다시 보관) | `PATCH /api/life/journal/:id` `{archived:true}` | `{ item:{id, archivedAt} }` |

오류 본문 `{ error, code }`에서 `code`만 쓰고 원문은 표시하지 않는다. 매핑: 401 → UNAUTHORIZED, 404 → NOT_FOUND, 409 → STATE_CONFLICT, 그 밖 → UNAVAILABLE, 연결 실패 → NETWORK. `DELETE`는 사용하지 않는다.

Codex 작업본의 `app/archive/archive-list.tsx`가 같은 경로·본문을 쓰는 것을 읽기로 확인했다(수정 안 함).

## 8. 인증·권한·기밀·승인 경계

- 실제 API·운영 D1 호출 없음. 데이터 삭제 없음. 생성형 AI 호출 없음.

## 11. 테스트 시나리오

- `tests/archive-client.test.mjs`(10개): 경로·메서드·본문, cursor, URL 인코딩, 오류 코드 매핑과 원문 비노출, 네트워크·abort, 스키마 거부, **삭제 메서드·DELETE 요청 없음**, mock 계약(복원 → 다시 보관, 멱등), 빈·실패·404 시나리오, 페이지네이션
- `tests/v2-nav.test.mjs`(5개): FE-0 메뉴 구성
- `tests/v2-archive-ui.browser.mjs`(로컬 미리보기, 1440·834·390): 셸 전환, 목록, 복원 토스트·원래 위치 링크·되돌리기, **영구 삭제 UI 없음**, 빈 목록·불러오기 실패·복원 실패·복원 대상 없음(404), `/api` 요청 0건, 콘솔 오류 0건, 가로 스크롤 없음, 44px

## 12. 완료조건

이 브랜치:
- [x] 위 테스트, 전체 단위 테스트, 문서 검증, 빌드, 저장소 lint 통과
- [x] 1440·834·390 렌더링 확인(스크린샷 `.sites-runtime/ui-evidence/v2/`, Git 제외)
- [x] 영구 삭제 관련 코드·화면·테스트 없음

통합 검증(§13 계획):
- [ ] 실제 API로 보관 → 복원 → 되돌리기 흐름, 빈·오류 상태를 390·1440에서 확인
- [ ] 홈·발자취의 보관 버튼(Codex `note-archive-actions.tsx`)과 v2 토스트 규칙 일치 확인

## 13. 통합 검증 계획 — 독립 로컬 worktree (main 병합 불필요)

원칙: Codex의 원 IMPL-01 폴더(`../yongju-os-codex`)와 BE-8 작업 폴더(`../yongju-os-codex/.sites-runtime/be-8-0a-notion-local-contract`)는 **수정하지 않는다.** 두 쪽 변경을 모두 보존한 채 별도 폴더에서 합쳐 본다.

1. 새 worktree: `git worktree add ../yongju-os-int-archive -b local/int-archive origin/main` (push 안 함).
2. backend 가져오기(택1, 원본 폴더 무변경):
   - (권장) Codex가 IMPL-01을 자기 브랜치에 로컬 커밋하면 `git merge --no-ff codex/impl-01-memo-archive`
   - 커밋 전이면 원 폴더에서 **읽기만** 해 패치를 만든다: `git -C ../yongju-os-codex diff > int.patch`와 미추적 파일 목록(`git -C … ls-files --others --exclude-standard`)을 복사해 통합 폴더에만 적용
3. frontend 가져오기: `git merge --no-ff claude/FE-0-1-v2-shell-archive`(이 브랜치를 로컬 커밋한 뒤) 또는 같은 패치 방식.
4. 통합 폴더에서만 Codex의 `app/archive/page.tsx` 본문을 `<AppShell active="archive"><ArchiveView source="http" /></AppShell>`로 바꾼다. 원 폴더의 파일은 그대로 둔다.
5. 로컬 D1에만 마이그레이션(0005·0006)을 적용하고 합성 메모로 검증한다(Codex `tests/journal-archive-d1-smoke.mjs` 방식). 운영 D1 접근 없음. 검증 메모는 지우지 않고 보관·복원만 한다.
6. `tests/v2-archive-ui.browser.mjs`를 실제 API용으로 확장한 통합 시나리오를 실행하고, 결과·충돌 파일 목록을 두 담당자에게 공유한다.
7. 통합 폴더는 검증용이며 push·PR·병합하지 않는다. 실제 반영 순서(IMPL-01 PR → FE-1 연동 PR)는 사용자가 정한다.

## 14. 범위 밖 항목

- 영구 삭제(이번 지시로 제외. IMPL-01 backend의 조건부 삭제 API는 Codex 범위로 남지만 이 화면은 호출하지 않는다)
- 프로젝트 보관(IMPL-02), 이전 AI 기록 읽기 전용(IMPL-04), 서버 측 검색(BE-9)

## 15. 중단·에스컬레이션 조건

- IMPL-01 계약이 바뀌면 `archive-client.mjs`와 테스트를 먼저 맞춘다. Codex 파일 수정이 필요하면 통합 폴더에서만 하고 원 폴더는 건드리지 않는다.

## 16. 타입 검사 비교 근거 (2026-10-05)

`tsc --noEmit -p .`를 깨끗한 `origin/main`(`e6a7ef0`, 임시 detached worktree)과 이 브랜치에서 각각 실행해 `error TS` 줄을 비교했다. **두 결과 모두 7건이고 내용이 바이트 단위로 같다(`diff` 출력 없음).** 모두 이 브랜치가 건드리지 않은 파일이다.

| 파일 | 건수 |
|---|---|
| `app/api/life/route.ts` | 4 (TS18048 ×3, TS2339 ×1) |
| `app/lam-journal/lam-journal-form.tsx` | 1 (TS18046) |
| `app/life/life-workspace.tsx` | 2 (TS18046) |

새 파일(`app/components/v2/*`, `lib/archive/*`, `app/v2-preview/*`)의 타입 오류는 0건이다. `pnpm build`는 타입 검사를 차단 조건으로 쓰지 않아 기존 오류가 있어도 통과한다.

## 설계 검토

- 판정: Conditional pass (Claude Code, 2026-10-05) — 계약 기반, 실제 연동 전. 남은 위험: 실제 응답이 계약과 다를 수 있음(§13 통합 검증에서 확인).
