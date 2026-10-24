# TASK — UX-18 홈·프로젝트 카드·캘린더 색·Mail Library·지원 사업·메모·LAM 학습 (frontend)

## 상태

- 상태: Ready — 내부 설계 검토 Pass (2026-10-23, Claude). 결과: `docs/results/UX-18-home-cards-grants.md`.
- 담당: Claude Code (frontend·디자인). Codex: `codex/ux-18-home-mail-learning` (display-settings 저장, 지원 사업 통합 GET,
  Gmail·LAM 섹션 원장, 메일 일정 자동 반영, 최종 통합·배포).
- 기준: `origin/codex/mobile-deploy` 9328162 (UX-15 통합본). UX-17(`claude/UX-17-mobile-start-home`)은 미병합이며 이번
  요청이 시작 화면·홈 구조를 다시 정의하므로 그 위에 쌓지 않고, 재사용 가능한 시작 화면 방식만 다시 구현한다.
- 브랜치/worktree: `claude/UX-18-home-cards-grants`, `../yongju-os-claude-ux18`
- Codex 계약(직접 읽음): `docs/contracts/ux-18-home-projects.md`, `ux-18-gmail-learning.md`, `ux-18-grants.md`
  (Codex worktree 초안). Frontend 계약 메모: `docs/contracts/ux-18-frontend.md`.

## 1. 목표

모바일·웹 홈에서 브랜드 위치별 표기가 정확하고, Today 동기화 표시는 줄을 차지하지 않으며, Next Actions는 프로젝트별 색이
다른 2열 카드로 보이고, 홈 섹션·카드 순서를 계정 단위로 편집·저장한다. 프로젝트 아이콘·색·설명을 설정하고, Mail Library는
Gmail 라벨을 직접 연결하며, 지원 사업은 한국어 단일 목록으로 정리되고, 메모는 복구 가능한 삭제(보관)를 제공한다.

## 2. 배경과 현재 상태

- 헤더/시작: UX-15가 "YH manager" lockup을 헤더와 로딩 틀에 사용. 시작 전용 화면 없음.
- Today: "Synced HH:MM"이 목록 아래 별도 줄. 동기화 진행·실패 상태 표시 없음.
- Next actions: 세로 1열 카드, 핀 표시·Pin 메뉴·"N open" 문구, 프로젝트 구분은 module 아이콘 타일과 teal/violet 2색뿐.
- 홈 하단 "Save a material" 영역. 홈 순서 편집 없음. 계정 설정 저장 테이블 없음(Codex가 display-settings 신설).
- 프로젝트 목록 "Other projects" 분류, 프로젝트 아이콘 선택 없음. 설명은 생성 시에만 입력.
- Mail Library: 라벨 연결은 설정 화면에만, 프로젝트 탭에서는 연결 상태만 표시.
- 지원 사업: Notion 자동 추적·수동 추적·과거 참고 snapshot이 영어로 세 영역에 모두 펼쳐짐.
- 메모 탭: 삭제/보관 액션 없음(API는 보관/복원 지원, DELETE 405).

## 3. 입력 자료와 기준 문서

- 사용자 요청(2026-10-23, 10개 항목 + 검증·인계), 참고 이미지(배치만 참고, 저장소·외부 업로드 금지).
- 재사용: `brand.tsx` 윤곽선(Source Serif 4 Medium, OFL), UX-17 launch 방식, `project-quick-actions.tsx`, `/api/gmail/*`,
  `/api/project-mail-actions`, `/api/life/journal/:id` archived, `/api/project-programs*`, `/api/gmail/lessons`.

## 4. 사용자 흐름

1. 앱을 열면 페이지 색 위 중앙에 [Y 아이콘][YH]가 데이터 준비까지만 보이고 홈으로 바뀐다.
2. 홈 헤더 "Yongju Hong", Today 제목 옆 동기화 상태, Next Actions 2열 카드.
3. 홈 하단 "홈 화면 편집" → 섹션·카드 순서 이동 → 저장(성공/실패 표시) 또는 취소·기본값 복원.
4. 프로젝트 생성·수정에서 아이콘 5종·색 5종·짧은 설명.
5. 프로젝트 메일 자료함에서 라벨 검색·선택 → 메일 목록·본문·첨부·원문 → 동기화 상태, 메일 일정 후보 확인.
6. 지원 사업 탭에서 상태 요약 → 사업 목록 → 사업 상세(요건·자료·원문·메모), 과거 자료는 접힘.
7. 메모 삭제(보관) → Undo 또는 보관함 복원.

## 5. 기능 요구사항

- MUST: 사용자 요청 1–10 항목(요청 원문 기준). 브랜드 위치별 표기 구분, 시스템 splash 한계는 구현 완료로 주장하지 않음.
- MUST: 저장 계약 미배포(404/503 schema_required) 시 저장 버튼은 이유와 함께 비활성, localStorage로 기기 간 저장을 대체하지 않음.
- MUST: 색만으로 의미 전달 금지(이름·텍스트 동반), 의미 색(완료·차단·마감·선택)과 프로젝트 장식 색 분리.
- SHOULD: 웹 드래그 재정렬(핸들), 키보드 이동, 모바일 위/아래 버튼.

## 6. 데이터 모델과 상태 변화

- 읽기: display-settings, projects, tasks, gmail labels/bindings/status/project-messages, project-mail-actions,
  project-programs/unified(+notion 상태), journal, lessons.
- 쓰기: `PUT /api/display-settings`(CAS), `PATCH /api/projects/:id` description, `PUT/DELETE /api/gmail/bindings/:labelId`,
  `POST /api/gmail/sync-label`, `PATCH /api/project-mail-actions/:id`, `PATCH /api/life/journal/:id {archived}`.
- 새 route·schema·migration은 frontend에서 만들지 않는다(Codex 계약).

## 7. API·도구·외부 연결

- 외부 쓰기 없음. Gmail은 읽기 전용, Calendar 자동 저장 표현 금지.
- 미배포 route는 브라우저 테스트에서만 Playwright route 대체(계약 mock)로 검증하고, 실제 연결 증거로 보고하지 않는다.

## 8. 인증·권한·기밀·승인 경계

- 자동 실행 가능: 이 worktree의 UI·테스트·문서, 격리 D1·합성 owner 검증.
- 사용자 승인 필요: main 병합, 원격 migration, 배포(Codex 통합 후 기존 모바일 배포 예외 범위).
- 출력 금지: 토큰·실제 메일 본문·참고 이미지.

## 9. 오류·빈 상태·중복 실행·재시도

- 저장 중 버튼 잠금, 실패 시 편집 상태 유지·이전 순서 복구, 409는 다시 불러오기 안내.
- 라벨 없음/메일 없음/불러오기 실패/권한 만료/일부 반영 구분. 메모 보관 실패 시 항목 복구.

## 10. 구현 순서

브랜드·시작 → Today → Next Actions·색 → 홈 편집 → 프로젝트 설정 → 캘린더 색 → Mail Library → 지원 사업 → 메모 → LAM → 검증·인계.

## 11. 검증

- 신규 `tests/ux18-home-cards-grants.browser.mjs`, 영향 browser suite, strict 디자인 감사, unit(파일별), tsc, lint,
  validate:project, build(완료 후 built Worker 검사, 동시 실행 금지), diff-check.
- 360/390/430/1440 × Midnight/Light, 카드 0/1/2/4/다수·긴 이름·큰 글자, 순서 저장·취소·실패·재접속, 하단 바·가로 이동 회귀.

## 12. 완료조건

- 요청 1–10 화면 반영, 검증 통과, 인계 문서에 브랜치·커밋·검사·캡처·토큰·계약·미확인 항목 기록.

## 13. 범위 밖

- 시스템 splash 가로 lockup(Android 제약), 앱 전체 번역, 영구 삭제·일괄 삭제, 새 AI·외부 쓰기.

## 14. 롤백

- 이 브랜치 commit revert. 데이터 변경 없음(저장은 Codex 계약 API의 CAS 쓰기만).

## 15. 중단·에스컬레이션 조건

- 계약과 다른 저장 구조가 필요하거나 데이터 삭제·권한 확대가 필요한 경우 Codex 계약 제안으로 넘기고 해당 UI는 비활성 처리.

## 설계 검토

- Pass (2026-10-23, Claude): 기존 API와 Codex UX-18 계약만 사용, 저장 미배포 시 가짜 성공 없음, 핀 값은 보존하되 홈 정렬에
  사용하지 않음, 색은 텍스트 동반, 시작 화면은 데이터 준비 시간만 표시(최소 시간 없음), 지원 사업 한국어는 해당 영역 예외로만.
