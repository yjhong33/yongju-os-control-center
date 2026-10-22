# Codex Result Report — UX-15 integration

## Outcome
- 상태: Completed — 승인된 frontend·gateway 통합, 최종 검증 및 동일 Worker 배포 완료. 실제 Android 시스템 splash 확인은 미실시.
- Source: local refs/heads/claude/UX-15-launch-home-tasks **5ec6afdb9013dac070dc37af2315816351cdec6c**, not stale remote 1a2546b. Baseline **ee7d61d**.
- 승인 범위: 동일 codex/mobile-deploy → 기존 비공개 Worker. main/schema/migration/신규 리소스·비용·외부 권한 변경 없음.

## 변경 파일
| 범위 | 목적 |
|---|---|
| Claude UX-15 frontend | 기존 인계 참조: 실제 app shell 로딩, BrandLockup, Today→Next actions→Needs Attention, 프로젝트별 여러 활성 태스크, 기존 화면 유지/읽기 선시작, 최소폭 수정 |
| lib/oidc/auth.mjs | 정확히 지정한 설치 asset6개만 GET/HEAD로 ASSETS.fetch 직접 제공. 새 Request로 쿠키/사용자 헤더 미전달, Set-Cookie 제거, public max-age=3600. 그 외 인증 경계 유지 |
| tests/oidc-auth.test.mjs / oidc-worker.test.mjs | 6개 경로 GET/HEAD, static bytes 일치, no Set-Cookie, 사용자/App handler 미전달, private path와 다른 method 차단 |
| app/components/v2/project/notion-grants.tsx | initial GET/주기 GET과 수동 POST 흐름 분리, 비동기 응답에서 상태 반영, unmount 응답 무시. setState-in-effect lint 오류 해소 |

## 검증 결과
| 검사 | 결과 |
|---|---|
| pnpm validate:project | Pass |
| pnpm build | Pass, private shells6 |
| tsc --noEmit | Pass |
| pnpm lint | 0 errors, existing33 warnings |
| 파일별 node --test tests/*.test.mjs | 66/66 files, 483/483 tests Pass, 0 fail |
| browser ux01–ux16 + calendar-edit/home-weekly-concept + strict audit | 24 browser suites Pass + AUDIT_STRICT=1 audit Pass, 0 findings |

## 가정·잔여 위험
- Android 흰 splash 원인은 설치 metadata 접근 차단이라는 가설이며 실기기에서 재현하지 못했다. 공개 정적 파일 응답 검증과 OS splash 해결 여부를 구분한다.
- Chromium touch emulation과 실제 Android 설치앱 스크롤/시스템 splash 결과를 혼동하지 않는다.
- 사용자 기존 데이터·로그인 세션·다른 worktree 보존. 생성형 AI 호출·임의 업무 데이터 쓰기 없음.

## 사용자 후속 확인
배포 후 정상 사용 중 하루 정도 지나도 흰 splash가 남으면 홈 화면 아이콘을 제거하고 Chrome ⋮ → 앱 설치로 다시 설치한다. 저장된 업무 데이터는 서버에 보존된다.

## 완료조건 판정
- [x] local5ec6afd와 최신ee7d61d 통합, migration/schema/workflow 변경 없음.
- [x] exact public asset6개 GET/HEAD, 쿠키·사용자 미전달 및 private 경계 검사.
- [x] Notion grants lint 오류 수정, 전체 lint 0 errors/33 existing warnings.
- [x] 최종 빌드 후 파일별66개/483 tests 및 browser24개, strict audit 0 findings.
- [x] 동일 Worker 배포 및 실제 anonymous GET/HEAD6개 확인.

## 증거와 알려진 한계
- 직접 실행한 검사 요약: docs/evidence/ux-15-integration/checks.json; 홈/시작 프레임 캡처 동봉.
- design-audit의 페이지 이동 중 로컬 workerd broken-pipe 진단2건이 있었으나 감사는 정상 완료(exit0), findings={}이다. 실패를 숨기거나 assertion을 완화하지 않았다.
- UX-05는 기존 서버의 mail-action 상태와 완료 태스크 상태가 별도라는 관찰을 출력했다. 해당 동작은 이번 변경 범위가 아니며 검사는 통과했다.
- Claude의 성능 측정은 요청 폭포 제거·갱신 유지의 근거로 재사용한다. 부하가 달랐던 wall-clock 수치를 확정적인 속도 향상으로 주장하지 않는다.

## 배포 및 운영 응답 확인
- 통합·배포 SHA: **932816213c04aef4112caedf155f4d6db761028d**. 부모: 최신 배포 ee7d61d와 사용자 지정 로컬 Claude5ec6afd. stale remote1a2546b를 기준으로 사용하지 않음.
- Actions **39801486949 success**, 배포 소스와 일치; CI483/483 tests, build와 private smoke 통과.
- Worker **54250e76-ba46-482c-b0fd-a6e34521c6ea**, 배포 UTC2026-10-22T15:09:20.463Z.
- 사이트: https://yongju-os-private-trial.yongju5138.workers.dev/ . main 병합·새 자원·비용·schema/migration 적용 없음.
- 완료 후 anonymous12요청: manifest/normal icons2/maskable icons2/favicon 모두 GET·HEAD200, GET bytes가 source public 파일과 일치, public max-age=3600, Set-Cookie 없음.
- private root303, /api/projects401, private shell403, /_next403, 그 외 아이콘403 유지.
- 첫 확인은 workflow가 아직 in_progress인 동안 icon192가403을 반환해 실패했다. 완료 후 진단에서는6개 모두200, 이후 전체12요청+파일해시 재검증도 통과했다. 일시403 원인은 확정하지 않으며 최종 응답과 구분해 기록한다.
- 원격 확인 증거: docs/evidence/ux-15-integration/deployment.json. 문서 변경만으로 배포 완료를 주장하지 않는다.

## 확인 범위
Chromium touch emulation에서 시작 프레임·홈 순서·여러 태스크/펼치기/Done/Undo/Reopen·갱신 유지·폭·제스처와 디자인 규칙을 검증했다. 실제 Android 설치 앱의 WebAPK 갱신·OS splash 색·스크롤 감각은 확인하지 못했다.
