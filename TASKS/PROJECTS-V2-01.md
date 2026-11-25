# TASK — 프로젝트 두 갈래: 습관 챌린지 · 목표 프로젝트 (서버 3단계)

## 상태

- 상태: Completed (구현·로컬 검증 완료, 운영 미적용)
- 담당: Codex (API · D1). 화면은 Claude (claude/friendly-ptolemy-37h1pi).
- 설계 문서: https://claude.ai/artifact/NnTSwptDbHDYrvUXXLDDyC (와이어프레임, 비서 기능 표, 캘린더 연동 방식)

## 1. 목표

프로젝트를 만들 때 **습관 챌린지**(정해진 기간 동안 반복 체크)와 **목표 프로젝트**(마감일·마일스톤·할 일)로 나누고, 각각에
맞는 데이터와 통계를 서버가 제공한다.

## 2. 배경과 현재 상태

- 습관 챌린지는 지금 사용자당 하나(30 Days)만 있다. 기간 변경은 `PATCH /api/life/projects/:id {periodStart, periodEnd}`로 최대 10년까지
  된다(1단계에서 30·66·90일·6개월·1년 선택과 이름 수정을 화면에 붙였다. 이름은 `PATCH /api/projects/:id {expectedVersion, title}`).
- 목표 프로젝트는 `life_projects.target_date`, `project_steps(due_on, done_at, is_next)`가 이미 있어 D-day·다음 행동·완료 추이는
  화면에서 계산할 수 있다(2단계, Claude).

## 5. 기능 요구사항

- MUST: `life_projects.kind` (`habit` | `goal`, 기존 행은 30 Days 실험이면 habit, 나머지 goal).
- MUST: 습관 챌린지 여러 개 동시 진행 (사용자 결정). 생성 API: 이름, 이유(why, 선택), 기간(start/end), 항목(label, 요일 mask)을
  한 번에. 기존 30 Days 테이블·API를 일반화하되 기존 기록과 응답 계약은 유지.
- MUST: 홈 '오늘 지킨 일'은 진행 중인 모든 챌린지의 오늘 항목을 한 목록으로 받는다(사용자 결정). 항목마다 소속 챌린지
  id·이름·Day N/총일수를 함께 주고, 체크는 그 항목의 챌린지 기록으로 저장된다. 예: `GET /api/life/30days/today` →
  `{ date, challenges:[{id,title,dayNumber,totalDays}], items:[{id, challengeId, label, done, ...}] }`. 통계·달력·인사이트는 챌린지별.
- 확정: 마감일 없는 목표 프로젝트 허용 (사용자 결정). 화면은 마감 없으면 페이스 문구를 빼고 진행률만 보여 준다.
- MUST: 목표 프로젝트 마일스톤(`project_milestones`: title, due_on, done_at, position) CRUD.
- SHOULD: 습관의 이유(why) 저장·조회(흔들릴 때 화면이 다시 보여 줌).
- MUST: Google 캘린더 일정 → 프로젝트 자동 분류는 **일정 색(colorId)** 으로 (사용자 결정). 프로젝트마다 colorId 1–11 중 하나를
  저장(`project_calendar_colors`: user_id, project_id, color_id, unique(user_id,color_id)), 보조로 제목 태그 `[이름]`.
  지금은 기본 캘린더 하나만 동기화하므로 그 범위 안에서. 결과는 `GET /api/projects/:id/events?from&to`.
- SHOULD: 주간 리뷰 저장(주 시작일, 완료 요약, 다음 주 고른 할 일 3개).

## 8. 인증·권한·기밀·승인 경계

- 사용자 승인 필요: 원격 migration 적용(배포 파이프라인 규칙), 캘린더 쓰기 범위 확대.
- 새 비용·secret·권한 없음.

## 11. 테스트 시나리오

- 기존 30 Days 기록·체크·기간 변경 회귀 없음, 다른 사용자 경계(user_id), 습관 챌린지 2개 동시 진행, 마일스톤 CRUD·버전 충돌.

## 12. 완료조건

- pnpm validate:project, tsc, node --test tests/*.test.mjs, pnpm build 통과. docs/contracts에 새 API 계약 문서.

## 15. 중단·에스컬레이션 조건

- 기존 응답 계약을 바꿔야 하거나 운영 D1 직접 작업이 필요하면 구현하지 않고 대안을 보고.
- 결정됨(2026-11-25): ① 캘린더는 일정 색 ② 습관 챌린지 동시 여러 개, 홈에 모든 항목, 체크는 각 챌린지로
  ③ 마감일 없는 목표 프로젝트 허용.
- 화면 2단계(Claude, 완료): 새 프로젝트 선택 시트·목표 프로젝트 4단계 설정, 목표 요약(D-day·진행률·페이스·다음 행동·주간
  완료·멈춤 알림), 편집 양식 마감일. 서버가 준비되면 습관 챌린지 생성 흐름과 홈 통합 목록을 화면에 붙인다.

## 설계 검토 (2026-11-25)

- Pass. 기존 단일 응답/UUID/check 저장 경로를 유지하고 생성·통합 목록을 추가한다. 새 생성은 기존 receipt와 project/items/schedules를 한 batch로 저장한다. 마일스톤·색·리뷰는 owner-scoped 버전 CAS와 project guard를 사용한다. 캘린더 분류는 기존 primary cache의 indexed date projection만 읽고 외부 호출/쓰기 범위를 늘리지 않는다.
- 기준 001f67c는 D1-READ-BUDGET-01 미포함: SQL 0036을 예약하고 이번 SQL은 0037로 한다. 독립 snapshot/journal 병합 정합성은 통합 시 검증한다. API 계약 docs/contracts/projects-v2.md 참조.

## 완료 증거

- docs/results/PROJECTS-V2-01.md 및 docs/contracts/projects-v2.md.
- 전체 738/738, validate/typecheck/build 통과. D1 읽기량·기존 day golden·체크 분리·CAS·백업/복원 검증 완료.
- SQL0037은 로컬만 적용. 운영 D1/배포/UI 변경 없음. 독립 D1-READ-BUDGET-01과 snapshot/journal 통합 검증 필요.
