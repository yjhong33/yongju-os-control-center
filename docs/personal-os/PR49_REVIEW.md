# PR #49 선행 검토 — 2026-11-07

- 대상: https://github.com/yjhong33/yongju-os-control-center/pull/49
- 확인 head: `86fc6739d53b6aa52ebe65ac4adc07521d8bb12d`, base `e6a7ef0e76c56d32ae2af64e78ff4baa14b5eb82`
- 결론: **수정 필요. main에 병합하지 않음.** 기존 검토 이후 head 변경이 없어 아래 결함도 그대로다.
- 기준: DEVELOPMENT_POLICY.md의 요구사항·실패 상태 검토와 모든 필수 검사·검토 통과 후 squash merge 규칙.

## 발견 사항

1. **[P2] Back이 열린 과제 시트를 닫지 않는다.** `personal-os.tsx`의 openSheet는 React state만 바꾸고 history entry를 추가하지 않는다. popstate는 탭/날짜/습관 picker만 갱신하고 sheet는 닫지 않는다. 날짜를 이동한 후 시트를 열고 Back하면 시트가 남은 채 날짜가 바뀌며, 이전 페이지로 Back할 때는 시트 대신 페이지가 이탈한다. 명세 E′의 “Back closes an open sheet/picker before leaving the page”를 충족하지 않는다. overlay history와 Back 처리가 필요하다.
   - https://github.com/yjhong33/yongju-os-control-center/blob/86fc673/app/life/experiment/personal-os.tsx#L118
   - https://github.com/yjhong33/yongju-os-control-center/blob/86fc673/app/life/experiment/personal-os.tsx#L241
2. **[P2] aria-modal 시트의 키보드 포커스가 배경으로 빠진다.** TaskSheet는 초기 제목 focus와 Escape만 구현한다. Tab/Shift+Tab 순환, 배경 inert, native modal dialog 동작이 없다. 따라서 키보드 사용자가 배경 버튼에 접근·실행할 수 있다. 포커스 제한과 배경 비활성화가 필요하다.
   - https://github.com/yjhong33/yongju-os-control-center/blob/86fc673/app/life/experiment/ui.tsx#L228

## 범위와 검증

- DEMO는 명시적으로 표시되며, PR #49 자체에 API·D1·인증 변경은 없다.
- 동일 head의 앞선 검증은 Personal OS 17, Life 6, Lam 5, Search 7, Mission Control 22, validate:project와 build 통과였다. 위 두 항목은 기존 단위 테스트로 검증되지 않는 UI 동작이다. 이번 재검토는 동일 head의 해당 코드가 바뀌지 않았음을 확인했다.
- 이 API TASK에서는 화면 파일을 수정하지 않는다. 코드 수정은 화면 담당 후속 작업으로 남긴다.

## 사용자 지정 fallback과 PR #50

사용자가 “문제가 있거나 병합 권한이 없으면 … claude/nifty-ramanujan-nzd9wb 브랜치에서 작업 브랜치를 만들어”라고 지정했다. 이미 공개된 codex/personal-os-api와 PR #50의 구현을 지우거나 강제 재작성하지 않고, 선행 브랜치를 merge해 해당 브랜치가 조상이 되게 했다. PR #50의 base를 claude/nifty-ramanujan-nzd9wb로 바꾸어 최종 변경 목록에는 API·스키마·계약·테스트만 제시한다.

- `git merge-base --is-ancestor origin/claude/nifty-ramanujan-nzd9wb HEAD`로 기반 확인.
- `git diff origin/claude/nifty-ramanujan-nzd9wb HEAD -- app/life/experiment`가 비어 있음을 확인.
- TASK add/add 충돌은 API 측 완료/검증 기록을 유지했다. package.json에는 API 테스트를 포함한 test:personal-os 하나만 유지했다.
- PR #49·PR #50·main 병합, production migration, 배포 없음.
- PR #49가 수정·병합된 후 PR #50을 main으로 retarget하고 변경 목록과 검증을 다시 확인한다.
