# TASK — 프로젝트 두 갈래: 습관 챌린지 · 목표 프로젝트 (서버 3단계)

## 상태

- 상태: Proposed (사용자 결정 대기: 아래 15절 질문)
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
- MUST: 습관 챌린지 여러 개 동시 진행. 생성 API: 이름, 이유(why, 선택), 기간(start/end), 항목(label, 요일 mask)을 한 번에.
  기존 30 Days 테이블·API를 일반화하되 기존 기록과 응답 계약은 유지.
- MUST: 목표 프로젝트 마일스톤(`project_milestones`: title, due_on, done_at, position) CRUD.
- SHOULD: 습관의 이유(why) 저장·조회(흔들릴 때 화면이 다시 보여 줌).
- SHOULD: Google 캘린더 일정 → 프로젝트 자동 분류. 권장: 일정 색(colorId) ↔ 프로젝트 매핑, 보조로 제목 태그 `[이름]`.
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
- 사용자 결정 대기: ① ‘구글 캘린더 라벨’이 일정 색인지 별도 캘린더인지 ② 습관 챌린지 동시 여러 개 필요 여부
  ③ 마감일 없는 목표 프로젝트 허용 여부.
