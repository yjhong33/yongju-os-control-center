# TASK — FE 설정·Notion·캘린더 실제 화면 (로컬 frontend, backend 대기)

## 상태

- 상태: **Ready** (설계 검토 Conditional pass, 아래 "설계 검토")
- 담당: Claude Code. frontend 전용. 통합 폴더 `../yongju-os-int-archive`(로컬 브랜치 `claude/INT-01-archive-v2-local`), 커밋·푸시 없음
- 승인: 사용자 지시(2026-10-06) — 확정 목업(REDESIGN-002 D8·M7 설정, NotionStates, D2·M2 캘린더)의 실제 페이지와 재사용 가능한 연동 컴포넌트, 1440·390 최소 검증
- 승인 아님: 새 디자인·목업, backend·schema·migration, 실제 Notion·Calendar 접근/쓰기, 운영 DB, 새 AI 호출, 커밋·푸시·PR·병합·배포

## 1. 입력 (읽기만)

| 기준 | 위치 |
|---|---|
| 목업 | `../yongju-os-claude-v2/docs/redesign-v2/prototype/{Settings,MSettings,NotionStates,MNotionStates,Calendar,MCalendar}.dc.html` (PR #45) |
| 설계 | `../yongju-os-claude-v2/docs/redesign-v2/notion-sync.md` §5·§7·§8, `be-8-handoff.md` |
| Notion 계약 | Codex `be-8-local-persistence`의 `docs/contracts/notion-app-api.md`(**작업 중 확정된 HTTP 계약**, route는 Codex worktree에만 있음), `notion-local-persistence.md`(상태·오류 어휘) |
| Calendar 계약 | `docs/contracts/calendar.md`, `TASKS/2026-10-05-impl-05-google-calendar-read-write.md`(Ready, API 제안 · 구현 없음) |
| 재사용 | v2 셸·토큰·`StatusBadge`·`Toast`, 기존 서버 읽기(`createD1NotionSnapshotStore.observe`, `createLifeDataStore`, `createLamJournalStore`) |

## 2. 범위

| 화면 | 구현 | 실제 데이터 | 막는 동작 |
|---|---|---|---|
| `/settings` | 연결 카드(통합 기능·대상 수·읽기/쓰기 마지막 시도·성공), 정기 읽기, 연결 대상 목록·등록 패널, 권한·속성 매핑·Status 선택지, 보낼 변경(목록·미리보기·적용 결과), 충돌, Google Calendar·날씨 카드 | 기존 Quest 읽기 상태(D1 `notion_read_state`/`notion_snapshot` 조회만, Notion 호출 없음), 통합 환경값 존재 여부(값은 표시 안 함) | 대상 등록·권한 변경·매핑·미리보기·적용·재시도·충돌 선택·정기 읽기 켜기·지금 읽기 → "연동 준비 중"으로 비활성 |
| `/calendar` | 월·주·일 보기, 이전/오늘/다음, 날짜 선택, 종류 필터, 상세 패널, 모바일 날짜 띠·목록 | 목표 날짜(`life_goals.target_date`), Lam 복습 예정일(`lam_journal_entries.review_date`) | Google 일정 조회·생성·수정·삭제(호출 없음, "Calendar 연결 전") |
| `/v2-preview/settings` | 상태 시연(fixture) — production 404 | fixture만, "개발용 미리보기" 표시 | 동일 |
| 내비게이션 | 캘린더·설정 메뉴를 실제 경로로 연결 | — | — |

연동 지점: `lib/integrations/notion-settings.mjs`(확정 계약 HTTP source), `lib/integrations/calendar.mjs`(IMPL-05 미구현 → 호출 코드 없음) 한 곳씩. Notion route가 이 빌드에 없으면 GET `/connection` 404로 판단해 실행을 막는다. 화면 컴포넌트는 `actions`가 주어지지 않으면 해당 버튼을 "연동 준비 중"으로 막는다.

backend 대기 기능(홈 완료·내일로·고정, 프로젝트 다음 행동, 검색 필터, Lam 날짜 이력): 확정 계약 없음(IMPL-02·03은 API "제안 — 현재 구현 없음") → 화면 유지, 필요한 필드·동작만 `docs/results/FE-settings-calendar-handoff.md`에 인계.

## 3. 완료조건

- [x] `/settings`·`/calendar` 실제 경로, 메뉴 연결, 실제 데이터와 fixture 분리(실제 페이지에 fixture 없음)
- [x] 목업의 상태 전부 표현: 읽기 전용·제한적 쓰기·미확인 권한, 매핑·Status 선택지, 마지막 시도·성공, 미리보기·수동 적용 대기, 충돌·권한 부족·재매핑·부분 실패·재시도, 결과 불명(자동 재전송 없음), 정기 읽기 꺼짐·설정 대기·무료 가능성 미확인
- [x] 캘린더 월·주·일 이동·날짜 선택·필터·빈 상태·저장소 오류
- [x] 새 페이지 핵심 동작·빈 상태·오류·키보드, 1440·390 배치·가로 넘침, 외부·쓰기·AI 요청 0건
- [x] 관련 테스트·빌드·`git diff --check`, 인계 표

## 4. 데이터·승인 경계

로컬 D1 읽기만. 새 테이블·쓰기 없음. Notion·Google 네트워크 요청 없음(브라우저 요청 기록으로 확인). Codex worktree·backend 파일 무변경.

## 설계 검토

- 판정: **Conditional pass → Ready** (Claude Code, 2026-10-06)
- 확인: 목업·디자인 시스템 재사용(새 디자인 없음), 확정되지 않은 endpoint 호출 없음, fixture는 미리보기·테스트 전용, 실제 화면은 저장소에 있는 값만 표시
- 조건: Notion HTTP 계약·Calendar API가 구현되면 adapter source 추가와 `actions` 연결만으로 동작해야 한다. 그 외 화면 재작성이 필요하면 이 TASK를 다시 검토한다.

## 결과

`docs/results/FE-settings-calendar-handoff.md` (구현 상태, Codex 인계 표, backend 대기 기능 필드, 검증).

## 후속 — BE-8 bundle 통합·실제 설정 흐름 (2026-10-06, 사용자 지시)

Codex `notion-api-bundle`(e6a7ef0, 해시 검증)을 통합하고 0007–0010을 격리 D1 → 개발 DB 복사본 → 백업한 개발 DB 순서로 적용했다. 설정 화면을 실제 로컬 `/api/notion`에 연결했다(등록·목록·상세·해제·매핑 조회, 승인 후 매핑 편집·저장). 결과·차이·Codex 후속은 `docs/results/FE-settings-calendar-handoff.md` §5–6.
