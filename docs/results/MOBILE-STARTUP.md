# Codex Result Report — MOBILE-STARTUP

## Outcome
- 상태: Completed — 구현·검증·동일 비공개 Worker 배포 완료. 실제 Android/iOS 설치 검증은 미수행으로 분리.
- 내부 중복 전체화면을 제거, 과거 YH 설치아이콘 복원. 실제 Android/iOS OS 시작은 미검증.

## 변경 파일
| 파일 | 변경 목적 |
|---|---|
| app/home-deferred.tsx, app/home-screen.tsx | 최초 HTML/코드/핵심 데이터 대기를 동일 dashboard skeleton으로 표시; 보조데이터가 전체 Home을 막지 않음 |
| app/home-view.tsx | 작업 지역 loading, attention 미도착을 빈 계정으로 오인하지 않음 |
| app/components/v2/launch-screen.tsx (삭제), scroll-state.tsx, v2.css, app/layout.tsx | logo 전용 전체화면/애니메이션/shared timeline/200ms 퇴장타이머 제거, 저장 테마 prepaint 유지 |
| public/app-icon*.png, public/manifest.webmanifest | 기존1c35c1a YH 원본4개 복원, version query, 시스템 배경#0E0F10. id/start/scope/name 유지 |
| app/layout.tsx, lib/oidc/auth.mjs | iOS apple touch icon 명시, manifest no-cache 재검증. 기존6개 공개 설치자산 경계 유지 |
| brand.tsx, tests/oidc-auth.test.mjs, tests/mobile-startup.browser.mjs, tests/ux20-curlio-start.browser.mjs | 설명 갱신, 캐시 계약/로딩·오류·재진입 회귀. UX20 진입점은 현행검사로 연결 |

## 원인과 진입 순서
최신 실제 배포70d7852 / Actions40434230166 success 직접 확인. manifest `#141A2E`와 Moment 원형 설치아이콘; 내부LaunchScreen에도 같은 mark/Curlio/Moment Lab, 고정position z80. home-deferred 로딩 → home-screen 데이터 대기 → leaving cover로 거듭 mount하며 애니메이션을 공유하도록 구현되어 있었음. 최소대기 타이머는 없었지만 준비후200ms cover 제거와 CSS180ms fade가 있었음.

변경 전: 설치OS splash(Moment) → 내부 전체화면(Moment/Curlio) 코드·데이터 대기 → fade → Home. 일반브라우저는 OS 단계 없음.
변경 후: 설치OS splash(YH, OS가 제어) → 인증이 필요한 경우 기존로그인 → dashboard shell/header/tabs → 핵심 life/저장레이아웃 준비시 Home, tasks/mail은 각 구간에서 이어서 로딩. 브라우저는 즉시 shell부터 시작. YH 시스템 정체성을 유지하고 앱 안에 두 번째 로고를 만들지 않음.

저장소에 Capacitor/Cordova/Android wrapper, SW파일/등록코드 없음(rg 파일·호출검색). 첨부는 대화에서 수신하지 못했으며 실제 사용자 기기의 두 화면을 직접 촬영한 증거는 없음. 설명과 현행 소스/과거UX20 인계가 일치하는 경로를 수정한 것이며 특정 기기 wrapper 부재까지 입증한 것은 아님.

Android는 manifest icon/background/theme로 OS splash를 생성함. 웹앱에는 이를 완전히 끄는 표준 설정이 없으므로 installability를 훼손하는 삭제 대신 정체성을 정리함. [web.dev manifest](https://web.dev/learn/pwa/web-app-manifest), [Chrome splash](https://developer.chrome.com/docs/lighthouse/pwa/splash-screen).

## 검증 결과
| 명령/확인 | 결과 | 증거 |
|---|---|---|
| pnpm validate:project | Pass | docs/evidence/mobile-startup/validate.log |
| node --test tests/*.test.mjs | Pass 536/536 | full-tests.log, final built Worker used (CI exact commit also536/536) |
| pnpm exec tsc --noEmit | Pass | types.log (exit0) |
| targeted eslint | Pass | lint.log (exit0) |
| pnpm build | Pass | build.log, 6 data-free private shells; existing Vinext classification/legacy-manifest warnings |
| node tests/mobile-startup.browser.mjs | Pass | browser.log, browser-results.json; 390 dark/light,1440dark, reduced-motion + standaloneJS emulation |

동일 최종 runtime 파일 SHA-256은 validated-source-sha256.json. code/core/ancillary gates, reload/reentry,401/503, 익명asset/401경계, no horizontal overflow 확인. 합성D1/OIDC만 사용, 실사용 자료와 구분. 최종 dark-390-code-loading.png에서 placeholder 즉시표시 확인, light-390-regional-loading.png에서 Home과 두 지역Loading 병행 확인. 이 증거는 OS splash 촬영이 아님.

## 배포 및 운영 증거
- 실제 source `af2ecdb2b879be80161a15e6cf9423f04e138ae3` → [Actions40829860027 success](https://github.com/yjhong33/yongju-os-control-center/actions/runs/40829860027), 동일SHA docs/types/build/536tests 전부 통과.
- Worker `b8c76f78-38ef-4265-9cf1-86b14f6da2d8`, 2026-10-29 06:36:16UTC. 기존 https://yongju-os-private-trial.yongju5138.workers.dev/ 적용, 원격 migration 실행 없음.
- 운영 새 Chrome 탭에서 header/tabs/Loading 직접 관측 후 Home 정상.390×844 가로넘침 없음, Calendar→Home과 새로고침 후 인증 유지/중복overlay 없음. 실제모바일OS가 아닌 MacChrome의 viewport 검사.
- production-assets.json: 익명 manifest200/no-cache, versionURL4개 아이콘의 운영bytes=검증소스SHA-256 일치, 홈303/API401.
- 운영 화면은 개인정보를 포함해 Git에 올리지 않고 로컬 `.sites-runtime/live-mobile.jpg`에 보관. 합성 screenshot은 docs/evidence/mobile-startup/에 버전관리. 운영 Calendar 연결경고는 변경전에도 있던 별도 장애로 그대로 남음.

## 완료조건 판정
- [x] 내부 로고·고정 cover timer 제거; dashboard 구조/지역 loading
- [x] 설치 아이콘이 홈 아이콘도 변경한다는 영향 명시
- [x] 최종 필수검사
- [x] 배포 증거
- [x] 운영 브라우저 화면 확인
- 실제 Android/iOS 설치 cold launch/resume: 미검증(기기 연결 없음). standalone matchMedia 에뮬레이션은 OS 검증으로 간주하지 않음.

## 가정
기존 YH 자산1c35c1a를 사용자가 유지하려는 정체성으로 해석. 설치이름Curlio, 앱 header/밝은 배경은 변경하지 않음. ClaudeUX25 branch70d7852의 미커밋dev-history·테스트·증거를 직접 확인하고 보존. theme-light.css 변경 없음.

## 잔여 위험 및 기존 설치 사용자 조치
웹 코드는 다음 새로고침/앱 닫고 다시 열 때 갱신. 열려 있는 기존 문서는 자동 강제 reload하지 않음. manifest no-cache와 버전icon URL은 갱신을 돕지만 설치OS 캐시가 즉시 바뀐다고 보장하지 않음. Android/Chrome에서 변경 아이콘 확인/승인 안내가 나올 수 있음. [Chrome144+ update](https://developer.chrome.com/blog/improvements-to-web-app-updates).

먼저 브라우저에서 사이트를 한 번 열고 설치앱을 완전히 닫았다 다시 실행. 기존 아이콘만 계속 남는 경우 OS의 업데이트/아이콘 변경 확인을 기다리거나 승인. iOS/iPadOS 등 설치 metadata 자동갱신이 없는 환경은 새 YH 설치아이콘을 받으려면 홈화면 바로가기를 다시 추가해야 할 수 있음([platform update guidance](https://web.dev/learn/pwa/update)). 앱 코드 갱신을 위해 재설치는 필요하지 않음. 사이트데이터/로그인/쿠키 일괄삭제 안내·코드 없음. 재추가에 따른 OS별 로그인 영향은 실기기 미검증으로 보장하지 않음.

## 외부 영향과 승인
기존 AGENTS 모바일 자동배포 후속승인 범위의 동일 private Worker만 대상. main/schema/외부권한/비용/발송/데이터삭제 없음. 비밀값 저장·출력 없음.

## 후속 작업
실제 Android/iOS에서 아이콘갱신·cold launch·resume 확인. 기존 Google Calendar 연결경고는 별도 문제이며 이번 진입 수정과 구분.
