# TASK — INT-01 보관함 실제 연동 + FE-0 2단계 (로컬 통합)

## 상태

- 상태: **Ready** (설계 검토 Conditional pass, 아래 "설계 검토")
- 담당: Claude Code. 로컬 통합·검증 전용. backend 기능 확대 없음.
- 통합 폴더: `../yongju-os-int-archive`, 브랜치 `claude/INT-01-archive-v2-local`(로컬 전용, push 안 함)
- 기준: `origin/main` = `e6a7ef0e76c56d32ae2af64e78ff4baa14b5eb82` (2026-10-06 fetch 후 확인)
- 승인: 사용자 지시(2026-10-06) — 로컬 통합 worktree, IMPL-01 backend + FE-0/FE-1 통합, `/archive` 실제 연결·로컬 API 검증, 홈·나의 삶·Lam·검색 v2 적용, 반응형·접근성·회귀 검증과 문서화
- 승인 아님: backend 기능 확대, 실제 외부 연결, 운영 DB, 커밋·푸시·PR·병합·배포

## 1. 목표

원본 작업을 건드리지 않고, IMPL-01 backend와 v2 화면을 한 폴더에서 합쳐 실제 로컬 API로 보관·복원이 동작하고, 주요 4개 화면이 v2 셸·디자인으로 보이는 상태를 재현 가능하게 만든다.

## 2. 입력과 원본 (가져오기만, 원본 수정 없음)

| 원본 | 경로·브랜치·HEAD | 가져온 범위 |
|---|---|---|
| Codex IMPL-01 | `../yongju-os-codex` · `codex/impl-01-memo-archive` · `e6a7ef0` · 미커밋 | backend·store·schema·migration 0005·0006·Task 29 library·화면·테스트 48개 파일. 제외: BE-8 TASK·결과 문서, `DECISIONS.md`, `PROJECT_STATE.md`, `.sites-runtime/` |
| Claude FE-0/FE-1 | `../yongju-os-claude-fe` · `claude/FE-0-1-v2-shell-archive` · `e6a7ef0` · 미커밋 | v2 셸·보관함·계약 클라이언트·테스트·TASK 14개 파일 |
| BE-8 | `../yongju-os-codex/.sites-runtime/be-8-*` | **가져오지 않음** |

가져오기 방식: 원본 HEAD가 기준 SHA와 같으므로 파일 단위 복사. 복사 전후 원본 SHA-256과 통합본 SHA-256을 비교한다(`.sites-runtime/int/*.sha`, Git 제외).

## 3. 충돌 처리 원칙

- API·store·schema·migration: Codex 구현 그대로. 새 migration 없음. 0005 library → 0006 archive와 Drizzle snapshot 연결 유지.
- 화면·공통 셸: v2 설계(REDESIGN-002, Draft PR #45) 기준. Codex의 이전 설계(5개 메뉴, `design-navigation`, `today.css`) 화면은 v2로 대체한다.
- API 의미·인증·데이터 모델 변경이 필요한 충돌은 보류하고 기록한다.

## 4. 범위

| 화면 | 적용 |
|---|---|
| `/archive` | `AppShell` + `ArchiveView source="http"`(실제 IMPL-01 API). 영구 삭제 없음 |
| `/` 홈 | v2 D1 구성(날짜·날씨 미연결·지금 할 일·다음 순서·새로 도착·오늘 일정·프로젝트·학습). 데이터는 기존 store에서만 |
| `/life` 나의 삶 | v2 셸(메뉴 "프로젝트"), 기존 영역·목표·프로젝트·발자취 폼과 보관 버튼 유지 |
| `/lam-journal` | v2 셸, 요약·직접 기록 폼·히스토리 유지 |
| `/search` | v2 셸, 기존 서버 검색(보관됨 표시·자료함 포함) 유지 |
| `/workroom` | **범위 밖**(기존 다크 화면 유지, IMPL-04 대상) |

미지원 기능(backend 없음)은 실제처럼 만들지 않는다: 지금 할 일 완료·내일로·고정, 프로젝트 다음 행동, 캘린더, 날씨, Notion 설정, 검색 필터, 새로 도착 "모두 확인".

## 5. 데이터·승인 경계

- 로컬 D1(통합 폴더 `.wrangler/state`)만 사용. 기존 개발 서버·DB 재사용·종료 없음. 포트 5191.
- migration 적용 전 상태 기록·백업, 적용 후 테이블·행 수 확인. DROP TABLE rollback 실행 없음.
- 합성 메모·목표·프로젝트로 검증하고 지우지 않는다(활성 상태로 복원해 보존).
- DELETE·AI·외부 서비스 요청이 없음을 브라우저 요청 기록으로 확인.

## 12. 완료조건

- [x] `/archive` 실제 API: 목록·보관(홈·발자취)·복원·5초 되돌리기·빈 상태·목록 실패·복원 실패·대상 없음·중복 클릭·더 보기·새로고침
- [x] 일반 목록·날짜 브리핑에서 보관 메모 제외, 검색의 보관됨 표시와 자료함 검색 유지
- [x] 4개 화면 v2 적용, 1440·834·390 렌더링 확인과 수정 전후 스크린샷, 목업 차이 체크리스트
- [x] 가로 스크롤 없음, 44px, 키보드·포커스, 긴 텍스트·빈 데이터·오류 상태(서버 저장소 실패 주입은 제외, 결과 문서 §5)
- [x] 전체 테스트, 관련 UI 테스트, 문서 검증, 빌드, lint, 타입 검사(기존 오류 비교), `git diff --check`
- [x] 원본 worktree 무변경 확인, 결과 문서와 재현 방법 — `docs/results/INT-01-archive-v2.md`

## 15. 중단·에스컬레이션 조건

데이터 손실 위험, 인증 경계 변경, 원본 작업 덮어쓰기 위험이 생기면 해당 작업을 멈추고 보고한다.

## 설계 검토

- 판정: **Conditional pass → Ready** (Claude Code, 2026-10-06)
- 확인: 사용자 승인 범위 일치, 원본 보존 절차(해시), backend 무변경 원칙, 미지원 기능 처리, 로컬 전용 데이터 경계, 검증 가능한 완료조건
- 조건: 원본 사본이 불안정하면 해당 의존 부분만 보류. 결과는 `docs/results/INT-01-archive-v2.md`에 기록
