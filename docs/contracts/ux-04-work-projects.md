# UX-04 업무 프로젝트 — 프론트 ↔ Codex 공유 계약

- 작성: Claude Code, 2026-10-20. 브랜치 `claude/UX-04-work-projects`.
- 기준: `origin/codex/mobile-deploy` 5b7ad7b + Codex UX-03 미커밋 프론트 파일 스냅샷(d68e3c7: `projects-screen.tsx`, `settings-screen.tsx`, `gmail-settings.tsx`, `lesson-parse.mjs`를 그대로 복사, 서버·schema·migration·인증 파일은 미포함).
- 통합·배포: Codex 한 곳에서. 이 브랜치는 `codex/mobile-deploy`에 반영하지 않았다.

## 1. 이미 연결한 API (Codex 계약 그대로 사용)

| 화면 | API | 이 빌드에서의 상태 |
|---|---|---|
| 프로젝트 목록·상세의 전용 화면 | `GET /api/project-modules`, `PUT/DELETE /api/project-modules/:projectId {expectedVersion, module}` | Codex 미배포 → 404. 화면은 전용 화면 없이 공통 탭만 표시하고, 브라우저 선택은 "계정으로 이전" 후보로만 둔다. 브라우저 테스트는 이 API를 **브라우저에서 mock**했다. |
| 설정 › Gmail, 프로젝트 자료·메일 줄, 연결 한눈에 | `GET /api/gmail/status`, `GET /api/gmail/connect`, `POST /api/gmail/sync` | 404면 "미연결 · 서버 준비 전". `not_connected`/`authorized_read_pending`/`connected`/`cached`/`error`를 구분 표시. mock 없음. |
| 할 일 | 기존 `GET/POST /api/projects/:id/steps`, `PATCH …/steps/:stepId {status, title, dueOn, archived, evidence}` | 실제 API. 완료·되돌리기(status todo), 취소·되돌리기(archived false), 수정, 충돌(409) 시 입력 보존. |
| 학습 | 기존 library·lam-journal·insight-links | 실제 API. |

## 2. Codex에 요청하는 변경 (backend)

1. **`patent` module 허용**: `lib/projects/project-module-api.mjs`의 `MODULES`와 `drizzle/0017`의 `CHECK(module_id IN ('lam','yongju-os'))`에 `'patent'` 추가. 0017이 원격에 적용되기 전이라 같은 migration에서 바꾸는 것이 안전하다. 프론트는 `PROJECT_MODULES.patent`(kind `work`)를 이미 사용한다. 추가 전에는 "계정 연결을 저장하지 못했습니다"가 표시된다.
2. **메일에서 온 요청(후보) 원장**: 지금은 조사 스냅샷(`lib/projects/patent-snapshot.mjs`, `lam-onboarding-snapshot.mjs`)을 후보로 보여 주고, 사용자가 "할 일로 등록"하면 기존 steps API로 만든다(근거 메일은 `evidence {kind:"url", ref: Gmail 링크}`). 자동 수집으로 바꾸려면:
   - `GET /api/projects/:id/requests` → `[{id, gmailMessageId, title, dueOn|null, basis, certainty: "candidate"|"confirmed", state: "pending"|"accepted"|"dismissed", stepId|null, version}]`
   - `POST /api/projects/:id/requests/:id/accept {expectedVersion}` → step 생성(기존 steps와 같은 원장) + `stepId`
   - `POST …/dismiss {expectedVersion}`, `POST …/restore {expectedVersion}` (되돌리기)
   - 수집 대상 라벨은 프로젝트 연결과 같이 서버 allowlist로: `Study·Daily → lam`(구현됨), `Patents → patent`(메타데이터·제목·요청 문장만, 첨부 제외). `LAM RESEARCH`는 제외 유지.
   - 프론트 교체 지점: `project-workspace.tsx`의 `candidatesFor()` 한 곳.
3. **정기 확인·알림**: 미구현. 구현 시 `GET /api/notifications/status` → `{nextCheckAt, lastRun:{at, result, imported, failed}, unread}` 를 주면 설정 › 연결 한눈에의 "알림" 줄에 연결한다. 휴대전화 푸시는 권한·구현 전까지 표시하지 않는다.
4. **lint**: `app/components/v2/settings/gmail-settings.tsx`(Codex 작성) 12행 `useEffect(()=>{void refresh();})`가 `react-hooks/set-state-in-effect` 오류. CI 범위 밖이지만 통합 때 정리 권장.

## 3. 통합 메모

- `projects-screen.tsx`: Codex 버전에서 `ProjectDetail` 가운데 섹션만 `<ProjectWorkspace/>`로 바꿨다. 모듈 연결 패널·서버 우선 규칙·이전 버튼은 유지(변수명 `module` → `screenModule`, Next 규칙 `no-assign-module-variable` 때문). 목록 그룹은 서버 연결만 사용(브라우저 선택은 표시하지 않음).
- `settings-screen.tsx`: `ConnectionsSummary` 한 줄 추가. `gmail-settings.tsx`: 404 처리, 라벨→프로젝트 대응 목록 추가.
- 새 파일: `app/components/v2/project/{project-workspace,todo-panel}.tsx`, `app/components/v2/settings/connections-summary.tsx`, `lib/projects/patent-snapshot.mjs`, `tests/ux04-work-projects.browser.mjs`.
- `execution-panel.tsx`: `hideSteps`, `summary` 선택 prop 추가(기존 동작 기본값 유지).
