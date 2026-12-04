# 현재 모바일 앱 인계 — Codex / Claude

이 문서는 이전 대화 전체를 읽지 않아도 현재 앱 코드와 사용자 결정을 파악하기 위한 시작점이다. 문서의 기록보다 **원격 배포 브랜치와 해당 Actions의 실제 활성화 결과**를 먼저 확인한다.

## 실제 작업 기준

- 저장소: `yjhong33/yongju-os-control-center`.
- 개인용 앱 최신 소스: **`origin/codex/mobile-deploy`**. 이 모바일 앱 작업은 `main`을 기준으로 시작하지 않는다. `main`은 별도 과거 앱/병합 흐름이다.
- 친구용: `origin/claude/friends-edition`, 같은 코드베이스의 `APP_EDITION=friends` 빌드. 친구용이 개인용보다 이전 버전일 수 있으므로 동기화됐다고 가정하지 않는다.
- 먼저 아래처럼 **모바일 브랜치를 명시해서 fetch**한다. 현재 Codex 환경은 `remote.origin.fetch=+refs/heads/main:refs/remotes/origin/main`으로 main만 가져오므로, `git fetch origin`만 실행하면 모바일 추적 ref가 오래된 채 남을 수 있다. Claude 환경도 같은지 확인한다.

```bash
git status --short --branch
git fetch origin refs/heads/codex/mobile-deploy:refs/remotes/origin/codex/mobile-deploy
git ls-remote origin refs/heads/codex/mobile-deploy refs/heads/claude/friends-edition
git show origin/codex/mobile-deploy:docs/CURRENT_APP_HANDOFF.md
```

마지막 명령은 이 인계 문서가 모바일 배포 브랜치에 반영된 이후 사용한다. 진행 중 작업 문서는 `codex/arrival-next-round-profile`에서도 확인할 수 있다. 로컬 작업을 지우는 reset/강제 checkout은 필요하지 않다.
- 새 작업은 최신 개인용 배포 소스에서 독립 `claude/<task-id>` 브랜치와 전용 worktree로 시작한다. 기존 작업 폴더에 변경이 있다면 덮어쓰거나 강제 reset하지 않는다.
- 이전 Codex 완료 작업: `codex/flying-habit-icons`, `TASKS/2026-12-04-flying-habit-icons.md`. 아이콘 비행 구현·로컬 검증·개인용 배포가 완료됐다. 같은 TASK의 result에 증거가 있다. 새 작업 전 원격 ref / Actions를 다시 확인한다.
- 최신 확인된 개인용·친구용 소스: **`aac299b93996f26e3e7c27b6cdffacdc0f8b7be5`**. 개인 Worker `50d93300-cb8c-46f0-aac9-ab7e2dfc4668`, Actions `47309372890` (873/873), UI `47309372975` 성공. 친구 Worker `da566167-b3c1-4d1a-a8e4-739523db8fea`, Actions `47310553858` (7/7 및 bundle), UI `47310553745` 성공. 새 배포가 있으면 원격 소스와 활성화 결과가 우선한다.

## 먼저 읽기

1. `AGENTS.md`, `CLAUDE.md`, `docs/MOBILE_DEPLOY.md`, `docs/FRIENDS_DEPLOY.md`.
2. `.claude/skills/ui-review/SKILL.md`, `rules.md`의 **가장 최근 사용자 수정**. 오래된 Light/Dark·색상·간격 설명보다 최신 다크 전용 / landscape 방향을 따른다.
3. 관련 `TASKS/2026-12-03-*`, `TASKS/2026-12-04-*`와 각 result. 완료된 실제 증거와 아직 진행 중인 변경을 구분한다.

## 현재 UX 결정 — 이전 디자인으로 되돌리지 않기

- 다크 전용, 풍경 배경과 차분한 미네랄 컬러. 홈 인삿말은 날씨만 또는 따뜻한 말만 완전한 한 줄.
- 홈 프로젝트 카드는 아이콘 옆 제목, 긴 이름 자동 흐름, 우상단 실제 경과일/전체일, 기간 경과 문구 삭제. 퍼센트도 해당 프로젝트 링크. 회고는 좌우로 카드/날짜 이동하며 편집·저장 보존.
- Daily project 기본 탭은 왼쪽 **인사이트**, 오른쪽 기록. 이전/최근 7일 비교도 테두리와 라운드가 있는 독립 카드이며 습관 선택기는 우상단이다. 선택 습관의 근거/링크가 함께 바뀐다. 개별 습관 제목은 20px, 메타는 12px의 차분한 회색이다.
- 패턴 리듬의 **파형 그래프는 완성 상태로 고정**, 끝점 빛만 140px 위에서 2200ms 동안 또렷하게 내려앉고 은은하게 밝기가 변한다.
- 최신 사용자 변경: **스크롤 진행도 제어를 없앴다**. 그래프가 뷰포트 높이 84% 선을 통과하면 한번 자동 재생하고 스크롤을 멈춰도 끝까지 진행한다. 완료 후 고정하며 되감지 않는다. 팝업 진입/탭 재생과 움직임 감소 설정은 유지. `data-motion-state=waiting|playing|done`, `culio-chart-start` 이벤트를 사용한다.
- **자리잡는 습관**: 실제 달성률까지만 원형 궤적을 칠하며 미완료 구간은 비운다. 띠에 간격 없이 맞닿는 구성, 시작은 어둡고 끝은 밝음. 아이콘은 띠보다 조금 크다. 아이콘도 띠 앞부분과 같이 비행하며, 띠 1300ms와 기존 순차 지연을 공유하며 도달 시 자동 재생한다. 위치에 따라 재생 속도를 바꾸지 않는다.
- 습관 지수 그래프는 실선→현재 점→예상 점선→끝점을 한 번에 잇는다. 실제 데이터·예상값·점선 의미를 바꾸지 않는다.
- 인사이트 팝업은 상단부터 열리며 테두리 없는 작은 반투명 회색 grip. 드래그 시 화면 아래까지 완전히 내려간 뒤 닫는다. 중간에 unmount/페이드하지 않는다.
- 날짜·요일·날씨 팝업 그래프는 진입/탭 전환 시 느리게 순서대로 생성. 스크롤 제어가 팝업 재생을 덮어쓰면 안 된다.
- 회복률 반원과 숫자는 같은 진행도. Tips는 가독성 높은 가로 스와이프 카드와 기록 근거 펼침.
- 일정 저장 후 독은 키보드가 복귀한 뒤 고정 위치로 돌아온다. iOS/Android 기본 viewport 차이를 유지한다.

- 다음 라운드는 담기 → 이 기기 임시 보관 → 편집/추가/삭제 → 시작 전 검토 → 명시적 생성. 보관만으로 프로젝트를 만들지 않는다. 초안은 프로젝트별 localStorage이며 동기화되지 않는다. 최종 생성은 기존 API와 저장된 멱등키/동결된 payload로 재시도한다. 기존 기록·요일 마스크를 보존한다.
- 내 정보는 나무 풍경 프로필, 실제 통계와 배지, 현재 라운드 카드로 구성한다. 편집/사진/설정/연결/백업 기능을 유지한다. 임의 통계를 만들지 않는다.

## 주요 코드 / 회귀 확인

- 공통 모션: `app/components/v2/surface-motion.tsx`, `expressive-motion.css`.
- 카드: `personal-os/insight-explorer.tsx`, `record-wave.tsx`, `habit-ribbons.tsx`, `recovery-gauge.tsx`.
- 궤적 수학: `lib/ui/habit-ribbon.mjs`. 홈/프로젝트 로직, 모달: 해당 컴포넌트 및 `personal-os/parts.tsx`.
- 테스트: `flying-habit-icons`, `habit-flight-trails`, `continuous-forecast-motion`, `sequential-chart-motion`, `compact-home-swipe-scroll` browser tests. UI polish / spacing / design도 확인한다.
- `pnpm validate:project`, `pnpm exec tsc --noEmit`, `pnpm build` 및 변경 범위 검사를 수행한다. 같은 `dist`를 검사 중에 다시 빌드하지 않는다. 빌드가 바꾸는 `lib/projects/dev-history.generated.json`은 불필요한 생성물 변경을 커밋하지 않는다.

## 협업 / 배포 경계

같은 파일을 두 에이전트가 동시에 덮어쓰지 않는다. 진행 중 브랜치를 확인하고 필요한 변경만 통합한다. main 직접 push/강제 push/새 자원/스키마·인증 변경은 이 인계로 승인되지 않는다. 개인용은 검증된 소스를 전용 배포 브랜치에 fast-forward하고 실제 활성화까지 확인한다. 친구용은 별도 사용자 요청과 기존 친구 배포 계약을 따른다. 대화 기억만으로 최신 코드와 배포 완료를 가정하지 않는다.

2026-12-04 협업 확인: `claude/friendly-ptolemy-37h1pi` 마지막 조회773e0c4. 이미 배포된99a24d4 아이콘/밝은 런치/프로젝트 안정화를 새 온보딩의 기준으로 보존했다. 별도 미배포 변경은 병합하거나 덮어쓰지 않았다. 일반 Claude 채팅에 저장소 접근이 없다면 이 문서를 파일로 첨부한다.

이전 완료: `codex/arrival-next-round-profile` 및 해당 TASK/result. 최신 완료는 아래 온보딩 작업과 같은 TASK/result를 따른다.

## 최신 온보딩 작업 (2026-12-04)

`codex/wellness-onboarding`, `TASKS/2026-12-04-wellness-onboarding.md` 및 result, `docs/onboarding/WELLNESS-2026-12-04.md` 참고. 시작 기준99a24d4의 새 아이콘/밝은 런치/프로젝트 안정화 변경을 보존했다. 첫 방문은 산 풍경과 미네랄 톤, 가입 전 세 가지 기록 예시를 네이티브 radio로 전환한다. 이름+첫 습관 두 질문 뒤 실제 저장 요약으로 진행하고 주간 한마디/연결은 선택 사항이다. 옛 구름/고운돋움/4단계 구도로 되돌리지 않는다. 게스트/계정 상태 분리, 기존 OAuth 복원, 오류 재시도와 실제 데이터는 유지한다. 배포 활성화 증거는 result를 확인한다.

온보딩 배포와 개인 접근 보호 검사를 확인했다. 결과 증거만 담은 후속 커밋은 `codex/wellness-onboarding` 작업 브랜치에 남겨 재배포를 유발하지 않는다.
