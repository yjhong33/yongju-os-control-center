# GUEST-ONBOARDING-ALIGN

## Outcome

Completed — 구현·최종 통합 로컬 검증 완료. 사용자 요청에 따라 Google 우선, 게스트 다음, 기기 저장 안내 순서로 바꾸고 미리보기 노출을 제거했다. 게스트도 기존 Google 온보딩 컴포넌트를 그대로 사용한다.

## 변경 파일

| 파일 | 목적 |
|---|---|
| `lib/oidc/landing.mjs` | 버튼 순서·강조·문구, preview 링크 제거 |
| `app/onboarding/onboarding-flow.tsx` | 공통6화면·4단계, local adapter·독립 session draft, account 동작 유지 |
| `lib/guest/onboarding.mjs`, `lib/guest/storage.mjs` | 로컬 setup 원자적 저장·완료·중복 방지·기존/잠긴 기록 보존 |
| `lib/guest/model.mjs` | 묶음 challenge의 항목 이름 수정 시 challenge명 보존 |
| `app/components/v2/guest/{guest-workspace,context-help}.tsx` | 신규 guest wizard 진입, 이름/주간 한 줄 표시, preview entry 제거·backup metadata 보존 |
| `app/components/v2/personal-os/item-icon.tsx` | 같은 automatic icon을 계정 API 구독 없이 그리는 local renderer |
| `tests/guest-onboarding*`, 기존guest/OIDC/refinement tests | 순서/공통 wizard/API0/저장실패·재시도/기존 계정/게스트 회귀 |
| task/contract/state/evidence | 승인·계약·실제 화면·검증 기록 |

## 검증

- focused19/19 Pass. types Pass.
- 공통 wizard browser Pass: 소개→이름→습관→이번 주→연결→편지, guest API0, 중간 reload/ID 보존, quota commit 실패 시 원본/입력 보존 후 재시도, 완료 후 반복 없음, 계정 draft·displayName preference 보존.
- 같은 browser에서 정상 합성 OIDC 로그인 후 기존 account wizard·프로필 저장 Pass.
-320/390/430/1440 기기 setup/건너뛰기 Pass. 기존 guest 전체 browser(오프라인·2탭·계정 이전 응답 유실·원본 보존·Light/Dark8 viewport) Pass.
- 실제 애니메이션이 끝난 뒤 찍은 화면: `docs/evidence/guest-onboarding-align/`. 정지 캡처이며 운영 화면이 아니다. 온보딩은 기존 Google 화면처럼 항상 Light, 이후 앱은 사용자 테마를 유지한다.
- 온보딩 소스 전체Node820/820 Pass(303.3초), 개인/친구 build Pass, lint 오류0/기존 경고51, docs13파일 Pass, 친구 gateway/OIDC/Kakao15/15 및 owner-content bundle check Pass. 배포 브랜치 최신54f6ddc의 홈/달력/색상 변경도 보존했다. 최종 통합39632f3에서 types/개인·친구 build/lint/docs 및 전체Node820/820(299.7초), 공통 wizard·기존 guest 전체 브라우저·친구 bundle 검사를 다시 통과했다.

## 완료조건

- [x] Google → guest → 기기 저장 안내, preview 노출 제거.
- [x] 게스트도 공통 온보딩과 local persistence. 로그인 없이 끝까지 진행.
- [x] 계정/기존 로컬 기록 보존, 기기 실패·중복·개인정보 경계 검증.
- [x] 최종 검사·증거 정리. 작업 브랜치 및 기존 두 배포 브랜치에 같은 검증 소스를 fast-forward 요청한다.

## 외부 영향 / 남은 위험

DB/schema/IDB upgrade/secret/권한/새 자원·요금 변경 없음. 실제 계정 이전·원격 DB 직접 작업 없음. 기존 기록이 있는 게스트에게 새 wizard를 강제로 띄우지 않는다. 기기 이름/주간 한 줄은 기기 metadata로 보존하고 계정 설정을 자동 덮어쓰지 않는다. 브라우저 저장소 삭제/기기 분실 시 로컬 데이터 손실 가능성은 그대로이며 backup export를 제공한다. 실기기 Safari/PWA 및 실제 OAuth 검증은 합성 fixture 결과와 별개다. 이전 배포와 마찬가지로 이 환경의 GitHub API/workers.dev 접속이 차단되어 배포 성공을 branch push만으로 주장하지 않는다.

## 배포 요청 기록

검증 후 `0f847ec`를 작업 브랜치와 `codex/mobile-deploy`, `claude/friends-edition`에 push했다. 두 배포 브랜치 모두54f6ddc에서 fast-forward 성공했고 ls-remote로 재확인했다. main/force push/원격 DB 직접 작업 없음. 기존 push-triggered 배포 경로에 반영했으며 CI run/활성 Worker/운영 응답 확인은 네트워크 정책 때문에 미완료다. 이 기록 후속 commit은 작업 브랜치에만 반영한다.
