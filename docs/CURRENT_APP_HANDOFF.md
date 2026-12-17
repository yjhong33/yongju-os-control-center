# 현재 모바일 앱 인계 — Codex / Claude

이 문서는 이전 대화 전체를 읽지 않아도 현재 앱 코드와 사용자 결정을 파악하기 위한 시작점이다. 문서의 기록보다 **원격 배포 브랜치와 해당 Actions의 실제 활성화 결과**를 먼저 확인한다.


## 2026-12-16 진행 중 — App Store용 iPhone 앱 기반

- Owner confirmed Apple App Store. Independent `codex/native-app-foundation` reuses the actual friends guest/onboarding/IndexedDB UI in a bundled Capacitor iOS app. No remote server.url or withdrawn introduction redesign. Native-only daily local reminders, JSON share/export, external consumer web-account entry, haptics/resume and iPhone history-gesture source added; provisional dev.thirtydays.app, iOS16+.
- This is **not a released/signed app or full account parity**. Calendar/mail/account Insights and native system login/sync still need integration. Web account opens the existing consumer app in system browser and does not transfer local records. No Worker deployment or real data writes; existing web releases remain unchanged.
- Public bundle builds and iOS source sync/copy succeed; local synthetic browser tests cover320Large/390/430English/1440, persisted checks, reminder denial/retry/cancel, share payload and API isolation. Native plugins are mocked in these tests. Actual Swift build/real iPhone delivery/signing/IPA/TestFlight/store submission remain unverified. See `TASKS/2026-12-16-native-app-result.md` for final checks.
- Keep native dependencies/type checking isolated (`npm ci --prefix native`, `npm run typecheck --prefix native`); normal web CI does not require Capacitor. Optional simulator workflow is manual-only and requires separate confirmed free-use setting. Remote billing/variable reads returned403; no scope expansion, new setting, paid Mac execution or store action. Developer membership question is pending. Native/store README and listing are drafts, not launch claims.

## 2026-12-16 최신 — 프로젝트 삭제 진입과 홈 전환 깜빡임 수정

- Habit-project details now have a bare44px ellipsis beside the existing calendar/settings shortcut, exposing localized Project delete. Reuses the established confirmation, versioned soft-delete,30-day trash/undo/restore and /projects return. Data/linked records stay per existing contract. No actual user project was deleted.
- Home project selection retains current usable content until a fresh target day is ready. Latest request wins; failed/cancelled selections keep the current project. Ready data transfers directly even if localStorage fails, keeping keyed per-project mutation/reflection isolation. Skip repeated surface/editorial arrivals only for transferred Home cards; content moves12px at opacity≥.8, rail scroll restores before paint and reduced motion makes no transition. Empty active projects keep chips and Add; daily quote/day/reflection gestures remain.
- Same source `6ba4a8a851d648be6399481758391a0e5fd85ea9` activated on both existing Workers. Personal `de005466-f319-4b4c-a39e-ce89162dbab3` (run49934772915/job153907288297,902/902,Secret-D1/migration-history/activation/private access pass). Friends `3ee486c8-f40e-4abe-8813-b73241797ac8` (run49934772728/job153907287701,7/7,bundle pass,no migrations). Both UI runs49934773032/job153907287705 +49934772711/job153907287464 pass polish/spacing.
- Local types/builds/bundle/docs,10 source guards, personal/friends deletion320Large/390KO/430EN reduced/1440EN with cancel/error/restore/records preservation, delayed/out-of-order/failed switch frame checks and scoped checks/cache-failure/reduced motion pass. Existing native reflection swipes390/320Large/430EN and local polish/spacing/design pass. Detail: `TASKS/2026-12-16-project-actions-smooth-switch-result.md`. Final handoff commit is proof-only. Earlier clock fix/intro rollback remain.

## 2026-12-16 최신 — 시작 시간 변경 시 종료 +1시간

- Shared Home/Calendar EventEditor now sets end exactly60 minutes after every valid start-time change for existing as well as new events. Fixes the `original` guard that left an old end behind during editing. End date follows the start day/next day across month/year boundaries and returns to the start day on daytime changes. Manual End remains editable until Start changes. Title-only/all-day/permission/explicit-save/etag/retry/unknown protections and API payloads remain unchanged; no UI/CSS redesign.
- Same source `c15db584c192b303ba6ed7f28f002e05e81395fa` activated on both existing Workers. Personal `25429f3e-799d-46d4-a9ae-7bc5e7ca9668` (run49756628734/job153280943269,902/902,Secret-D1/migration-history/activation/private access pass). Friends `b80b0dce-5f30-4761-98c3-d1ea97d536ec` (run49756628554/job153280942104,7/7,bundle pass,no migrations). Both UI runs49756628622/job153280942517 +49756628601/job153280942964 pass polish/spacing.
- Local types/builds/bundle/docs and11 source guards pass. Personal/friends actual synthetic Google-like PATCH browsers cover automatic end save, midnight/year rollover and return, manual end, title-only/all-day/no-op/refusal/verification and320Large/390/430/1440. English Home edit + new/existing UX16 checks pass. Local full polish passes; unchanged layout baseline evidence reused. Only fixture writes, no real calendar changes or notifications. Details: `TASKS/2026-12-16-calendar-end-one-hour-result.md`. Subsequent handoff edits are proof-only. Prior intro rollback remains in place.

## 2026-12-15 최신 — 인트로 원복 배포 완료

- Owner rejected the three-page reference introduction and asked to retry after the initial billing-blocked attempt. Both apps are now restored to the previous immediate sign-in landing/four-stage loop and original setup introduction. New photo carousel/static assets and its session-marker shortcut are removed. `app/lib/public` match pre-introa9ebec2 (verified runtimea051d5a); existing records, auth, habit-entry/halo and earlier app fixes remain. Do not restore the rejected reference intro without a new owner request.
- Restored source `997a44e3ff8f813d9afe3a07867dd24f230b2f43` activated on both existing Workers. Personal `35a6f066-b23e-431e-8b32-96722c67497f` (retry run49511044236/job152435417554,902/902,Secret-D1/migration-history/activation/private access pass). Friends `b76e6535-32ea-4f4c-b339-52f1ec383701` (retry run49511044582/job152435529373,7/7,bundle pass,no migrations). Both UI retry runs49511044240/job152435532325 +49511044517/job152435522860 pass polish/spacing. No network grant, billing change or new resource was used.
- Local builds/types/docs,11 source tests,9 auth/Worker guards and old manual-entry browser390/320Large/430reduced/1440/JS-off passed, including stale rejected-tour marker and saved check preservation. Test-only cold-launch readiness wait is retained. Actual proof: `TASKS/2026-12-14-revert-reference-intro-result.md`. Older blocked/reference notes below are historical; final document commit is proof-only.

## 2026-12-14 이력 — 최초 원복 시도 차단

- Owner explicitly rejected the newly added reference introduction ("원복해줘.."). Restore the pre-intro landing and original setup flow froma9ebec2 (runtimea051d5a), remove only the new carousel assets/shortcut. Preserve all earlier app fixes and existing records. Product source comparison across app/lib/public is exact; local builds/browser/auth checks pass. Candidate997a44e is on both release branches, but all four Actions jobs were denied before any step by GitHub billing/spending-limit policy. Actual apps remain on the reference intro. Direct Cloudflare host access change was not approved, so no actual version switch occurred. Do not claim live rollback. Resolve runner billing/limit condition, rerun failed jobs and verify activation; see result for run IDs and known-good prior versions. See `TASKS/2026-12-14-revert-reference-intro-result.md`. The reference-intro notes below are historical.

## 2026-12-14 최신 — 간결한 세 장 인트로

- Owner reference: clean three-page image-led app beginning, with the current calm wellness emotion. Signed-out root now shows centered26px/500 heading +14px description, one large visual, three44px dot targets and a pinned52px pill Next/Start. Alpine → actual pattern explorer with marked fictional records → meadow/restart. KO/EN image/text, native swipes/dots/keyboard/back, reduced motion and JS-off anchors. No autoplay or arrival-hidden copy/actions. This replaces the old Toss/orbit landing; setup fields and actual app layouts stay unchanged.
- Last Start/Skip reveals the existing white Google/guest/Kakao choices with original returnTo/invites/legal contracts. Only a session tour marker is written; fresh setup starts at name instead of repeating the old product tour, saved drafts/completed records win. Signed-in accounts retain normal Home. Four exact public intro assets only, no directory/private API/data exposure.
- Same source `db1999f5d6d778db6f2e5f2b328e7364fb8dad73` deployed to both existing Workers. Personal `5ac290b5-eac3-4f57-9b45-f4a7f8e9e257` (run49275083800,902/902,Secret-D1/migration-history/activation/private access pass). Friends `acf2ea18-8deb-4056-abc0-41c61417e0c4` (run49275083518,7/7,bundle pass,no migrations). Both UI runs49275083638/49275083427 pass polish/spacing. Local personal/friends intro matrices320Large/390/430EN reduced/1440EN/390×667 and actual setup/check/reentry/draft preservation pass; final polish/spacing/design pass.
- Initial local polish saw the old launch cover during CPU contention. Gate now waits for that cover to disappear before scanning the real UI, with all palette/language/geometry assertions retained; final local and both remote audits pass. Detail: `TASKS/2026-12-14-reference-intro-result.md`. Later handoff edits are proof-only. Pattern hero captured at2x from current built67e883f demoState UI (same actual pattern implementation), no user/account data; refresh captures when that UI changes.

## 2026-12-12 최신 — 간결한 습관 추가 진입

- 큰 카드/제목/일반 개수 표시를 제거하고 `＋ 습관 추가 · 추천 습관` 한 줄로 통합. 추천은 빈 프로젝트도 처음에는 접힘. 기존 추가/확인/취소/재시도/저장/새로고침/동일 Insights 탭과 종료·12개 제한 유지. 이전 빈 프로젝트 자동 펼침 결정은 이 사용자 수정으로 대체됨.
- 양쪽 동일 소스 `a051d5a079bad0187f770fbec54014e6cafbd501` 배포 완료. 개인 Worker `cbd0ce89-93ff-4a43-8bde-6501791d8b37` (run48976256031,902/902,bindings/migration-history/활성화/접근 보호 통과). 친구 Worker `0ee22b1e-9d9f-4efc-acad-278688be8a07` (run48976256296,7/7,bundle 통과,적용 migration 없음). UI48976256111/48976256262 polish/spacing 모두 성공.
- 최초 원격 개인 UI gate가 드러낸 기존 기간 끝점 halo 잘림도 수정. 실제 기간 계산/contour 유지, 장식 plot24px 안쪽 및 끝 배경 연장으로 full bleed 유지. 양쪽 시작/종료320Large/390/430/1440 브라우저 통과. gate 완화 없음.
- 상세 증거: `TASKS/2026-12-12-compact-habit-entry-result.md`. 후속 문서 커밋은 proof-only이며 배포 런타임 변경 없음.

## 2026-12-07 최신 — 온보딩 완료 후 본앱 홈 구성 연결

- 양쪽 배포 완료: 소스 `facab662c6755367bfe0e1961c9a7e9cebedaacf`. 개인 Worker `c854fd31-576e-4cf2-bda1-1a0bfa04510c` (run47764597569,883/883,Secret/D1/migration-history/활성화/접근 보호 통과); 친구 Worker `06cb2450-01ec-4c98-9c84-50f2a9ac017a` (run47764597007,7/7,bundle 통과,적용 migration 없음). UI runs47764597612/47764597124 모두 성공. 증거: `TASKS/2026-12-07-guest-home-continuity-result.md`. 후속 문서는 proof-only.
- 원인: 로그인 없이 시작한 온보딩이 예전 별도 guest 홈 UI로 이어져 다른 앱처럼 보였다. 이제 계정 홈과 순수 HomeHeroView/실천 게이지/습관 카드 디자인을 공유한다. 계정 홈의 기존 hooks·날씨·주간 테마·프로필 readers는 유지하며 guest에는 mount하지 않는다.
- 입력 이름/습관/주간 테마는 기존 기기 저장 그대로 사용. 실제 체크에 실천 게이지 갱신, 새로고침 유지, 메뉴 수정/못했어요/보관/추가와 주간 테마 수정 유지. 예전 home 제목/device banner만 대체, demo 예시 표시는 유지한다.
- 로그인 없는 이용을 유지하는 홈 연결 수정이다. 다른 guest 탭의 기존 기능/계정 연결/동의 기반 import/export는 유지하며, 인증 우회·개인 데이터 복사·가짜 날씨나 연결 상태는 없다.320Large/390/430en/1440 및 reduced 브라우저, 저장 실패 재시도/계정 홈 회귀/화면 audit 통과.

## 2026-12-07 최신 — 기록·분석·개선·강화 첫 화면

- 양쪽 배포 완료: 소스 `42ce64ae517e22dc4ea9c552b41e178046cb34e5`. 개인 Worker `1d53b092-2293-4968-b44a-f7e5a2567cd1` (run47755303868,883/883,Secret/D1/migration-history/활성화/접근 보호 통과); 친구 Worker `b18f9e11-cb1c-40ab-9ef5-ee50390256f8` (run47755303724,7/7,bundle 통과,적용 migration 없음). UI runs47755303881/47755303797 모두 성공. 증거: `TASKS/2026-12-07-four-step-improvement-welcome-result.md`. 후속 문서는 proof-only.
- 수요층: 이미 여러 번 시도했지만 매년 같은 목표를 다시 세우는 사람들. 첫 화면은 기록→분석→개선→강화, 네 동일 구간과 네 라벨/접근성 설명으로 일치. 사용자가 개선을 선택했으므로 조정/설계나 이전 만들기·발견·강화로 되돌리지 않는다.
- 제목: 매번 같은 목표, 이제는 다른 흐름으로. 설명: 실천을 기록하고 패턴을 분석해 나에게 맞는 방법으로 개선하고 이어가세요. 설명용 고정 그래픽이며 개인 진척 데이터가 아니다. 단계/문구/buttons는 즉시 표시, 빛만 은은한 optional motion. 자동 진입 없음, 저장 기록/직접 guest/auth/provider 흐름 유지.
-320Large/390/430reduced/1440 및 JS-off/manual reentry 검증. 광범위한 온보딩 후속 화면 재설계나 새 분석/추천 API는 이번 범위가 아니다.

## 2026-12-07 최신 — 첫 화면 수동 진입 / 즉시 표시

- 양쪽 배포 완료: 소스 `25360bd6cc98fb06e0073aaf9da69ee8c0c0812c`. 개인 Worker `6a3d2763-af55-409c-b138-77e003ce7983` (run47750468236,883/883,Secret/D1/migration-history/활성화/접근 보호 통과); 친구 Worker `39da635f-1b1b-4b8f-95c7-36e592ced07f` (run47750467566,7/7,bundle 통과,적용 migration 없음). UI runs47750468515/47750467657 모두 성공. 증거: `TASKS/2026-12-07-manual-welcome-entry-result.md`. 후속 문서는 proof-only.
- 첫 화면을 검토하기 전에 자동으로 넘어가던 원인: guest-started 기반 root redirect와 핵심 텍스트/actions 지연 fade. Public guest entry는 설정 복원만 유지하며 자동 redirect 제거. Headline/설명/actions는 처음부터 보이고, 사용자가 Google/Kakao/guest 링크를 눌러야 이동한다. 장식 loop 모션과 reduced 설정 유지.
- 기존 기기 기록/초안/직접 guest·인증 앱 경로 유지. Returning marker/지연 script/reload/기록 재진입,320Large/390/430reduced/1440 및 JavaScript-off 첫 화면 검증. Entry no-store, SW는 root/script 제외이므로 기록/캐시 삭제 불필요. 광범위한 온보딩 디자인 재작업은 별도 논의.

## 2026-12-06 최신 — 팝업 배경 고정 / 터치 스크롤 오강조 방지

- 양쪽 배포 완료: 소스 `ffe84e7f5b36527e8e6edd2d6cd18b03d1e2e061`. 개인 Worker `4a7294a5-da64-43ab-8012-163a463696eb` (run47674308179,881/881,Secret/D1/migration-history/활성화/접근 보호 통과); 친구 Worker `92a1a7f3-a5a0-436b-b2a5-91d441c0348b` (run47674308231,7/7,bundle 통과,적용 migration 없음). UI runs47674308270/47674308413 모두 성공. 증거: `TASKS/2026-12-06-modal-background-scroll-result.md`. 후속 문서는 proof-only.
- 네이티브 modal이 하나라도 열리면 html/body scroll을 잠그고 경계 overscroll 차단. modal 내부 native scroll/달력 swipe/긴 회고 마지막 줄/끌어 닫기/키보드 유지. 중첩 팝업에서 잠금 유지, 마지막 close/unmount 뒤 원래 위치에서 page scroll 복귀. Desktop scrollbar gutter 고정.
- 습관별 기록 행은 touch-down/세로 scroll 중 hover·active 색을 칠하지 않는다. Fine mouse hover/press만 강조; 키보드 focus 유지. 데이터 prewarm도 touch-down에서 실행하지 않고 mouse down 또는 실제 click에서 실행. 실제 tap/Enter href·return context 보존.
- 신설 modal/touch browser390/320Large/430en/1440 및 친구390 통과. UI audit는 늦은 hydration에서도 sheet 입장 애니메이션이 완료된 후 기존 위치 임계값을 검사. 회고 긴 본문과 달력 gesture 회귀 검사 유지. 물리 Safari 실기기 확인을 주장하지 않는다.

## 2026-12-06 최신 — 회고 달력 월 스와이프

- 양쪽 배포 완료: 소스 `7ae158335a84f5d6df5cba6094984f9223acdd16`. 개인 Worker `1441b73f-1ddd-497d-8011-b707f00c2f54` (run47671334423,881/881,Secret/D1/migration-history/활성화/접근 보호 통과); 친구 Worker `477a6915-0433-456b-8678-30bae945fd5f` (run47671334294,7/7,bundle 통과,적용 migration 없음). UI runs47671334475/47671334284 모두 성공. 증거: `TASKS/2026-12-06-reflection-calendar-swipe-result.md`. 후속 문서는 proof-only.
- 회고 달력 날짜 영역에서 왼쪽→다음 달, 오른쪽→이전 달. 기존 화살표의 기간/오늘 경계 공유. 가로 의도가 확인될 때만 pointer capture,44px 이동 기준. 짧거나 취소된/세로 제스처는 월 이동하지 않는다. drag 후 click 오선택 방지.
- native 세로 scroll/pinch zoom, 날짜 tap/키보드/44px, 선택 회고/초안/필터/저장 격리 유지. 월 browsing은 회고 선택이나 데이터를 바꾸지 않는다. 실제 touch browser390/320Large/430en/1440en 및 친구390 통과; 위아래 월 경계/윤년/본문 간격/기록 drill-in 유지.

## 2026-12-06 최신 — 비교 점수 카운트 위치 고정

- 양쪽 배포 완료: 소스 `94ee419b0faaa4a6da628c14d1dc699c14aa3120`. 개인 Worker `d6d88bf9-4b57-452f-91cc-d09b4a37ef15` (run47648576001,881/881,Secret/D1/migration-history/활성화/접근 보호 통과); 친구 Worker `95dc6bb0-baf2-4922-b272-6e726363e476` (run47648575988,7/7,bundle 통과,적용 migration 없음). UI runs47648576067/47648575962 모두 성공. 증거: `TASKS/2026-12-06-stable-countup-layout-result.md`. 후속 문서는 proof-only.
- 비교 퍼센트/기록 횟수는 카운트 중에도 오른쪽 고정. Editorial count-up 예약 너비는 확대/변환된 viewport rect가 아니라 computed CSS layout width 사용. 원래 inline min-width/display 복원. Large 텍스트에서 확대 너비를 다시 적용해 종료 시 점프하던 문제 방지.
- 기존 카운트 타이밍/실제 값/동작 줄이기/로컬 습관 선택/주변 카드 재생 방지 보존. 신규 `tests/countup-layout.browser.mjs`가 기존24.27px 횟수 이동을 재현한 뒤 수정본의 프레임별1.5px 이내 고정을 검증. 양쪽 build390/320Large/430en/1440en/재로딩/두 reduced 모드 통과.

## 2026-12-06 최신 — 회고 읽기 간격 정리

- 양쪽 배포 완료: 소스 `2a64f3a573986e52939a562f6e1828fcf556aa72`. 개인 Worker `ec90e4ae-6247-49ba-a69a-4de6a2d5a8a6` (run47622542440,881/881,Secret/D1/migration-history/활성화/접근 보호 통과); 친구 Worker `39c7b6d5-dbe5-44db-b85d-d4842588a387` (run47622542072,7/7,bundle 통과,적용 migration 없음). UI runs47622542453/47622542092 모두 성공. 증거: `TASKS/2026-12-06-reflection-reader-polish-result.md`. 후속 문서는 proof-only이며 runtime 재배포하지 않는다.
- 회고 모아보기 제목/일수 제거. 기간 칩과 오늘의 회고 작성 버튼을 같은 상단 toolbar로 이동. 달력 아래 간격 축소,44px 날짜 타깃/하단 safe area 유지.
- 선택한 날짜는 달력 아래 한 번만 표시하며 그 날짜 버튼으로 기존 정확한 날짜 기록 진입. 선택 회고의 중복 날짜/Day 헤더 제거. 전체 회고 목록에서는 각 날짜 유지. 월 이동/필터/초안/재시도/저장 동기화 보존; 다른 그래프 refresh 없음.

## 2026-12-05 최신 변경 (기간 파형 / 주간 테마 / 공통 UI)

- 양쪽 배포 완료: 소스 `290d181dfc6c5475ba87b61b17ebc30ad20e7097`. 개인 Worker `5009c862-6c25-4fcc-99f7-a99d085ae37b` (run47491689987,881/881,보호/Secret/D1/활성화 통과); 친구 Worker `a9f555ac-0536-4164-b835-8dc3376e3edb` (run47491690028,7/7,bundle/배포 통과,적용 migration 없음). UI runs47491690003/47491690063 모두 성공. 자세한 합성 browser 증거: `TASKS/2026-12-05-pattern-weekly-result.md`. 후속 문서 commit은 proof-only이며 runtime을 다시 배포하지 않는다.
- **과거 파형 규칙을 대체**: 패턴 리듬 곡선은 모든 프로젝트에 동일한 고정 장식. 실제52% 위에 달성률 라벨. 빛의 x는 완료율이 아니라 **설정 전체 기간의 경과일 / 전체일**. 경과는 오늘 이전의 완료된 달력 일수, 전체는 양 끝 포함. 11.12–12.11은30일이며12.5에23/30. 상세 날짜/요일/날씨 그래프는 실제 데이터 유지.
- 이번 주 테마 메뉴는 `/weekly?edit=1` 편집으로 바로 연결. `/weekly` 지난 컨셉에도 이번 주 추가/수정 진입점. 본문·프로젝트 연결·회고·version 충돌 보호를 보존한다.
- 친구용과 개인용은 같은 최신 공통 화면·기본 메일 표시·헤더. 저장한 개인 설정, 계정·연결·기록은 분리. 친구용에 개인 업무 데이터 복사 금지. Guest/가입/본인 전용 업무 모듈 차이는 유지.
- 긴 회고 마지막 항목의 Large-text 안전영역 수정은 cc04731에서 양쪽 배포·UI 검증 완료. 해당 TASK result에 버전·Actions 증거가 있다.

## 2026-12-06 사용자 정정 — 읽는 화면에 월간 달력

- 양쪽 배포 완료: 최종 소스 `d5aa6afd19ef6a5d1469302414cfed7bc22d2cd4`. 개인 Worker `27ab1332-754b-4bd3-8560-bb8c90096519` (run47618115308,881/881,Secret/D1/migration/활성화/접근 보호 통과); 친구 Worker `01d44cf9-6676-4c1d-b87c-d933a7ef6f9d` (run47618115249,7/7,bundle/배포 통과,적용 migration 없음). UI runs47618115330/47618115220 모두 성공. 초기 번역 소스 검사 등록 누락은 해결됐으며 최종 네 workflow 모두 통과했다. 후속 문서는 proof-only로 runtime을 재배포하지 않는다. 실제 결과: `TASKS/2026-12-06-reflection-month-browser-result.md`. 기존 작성란 내부 date chip만으로는 요청을 충족하지 못했다는 사용자 정정이 우선한다.
- 회고 모아보기 화면 자체에 월간 달력이 먼저 보이며, 저장된 회고가 있는 날에 점을 표시한다. 날짜를 누르면 같은 sheet 아래에 그날 회고/빈 상태만 바로 표시하고 로그 탭으로 이동하거나 기록을 쓰지 않는다. 전체 회고로 목록 복귀. 달력 선택은 기간을 전체로 맞추고 기간 선택은 날짜 선택을 해제한다.
- 월 이동/선택/오늘 표시, 주 시작 요일 설정, 키보드 방향키/Home/End와320Large44px 날짜 타깃 유지. 날짜 숫자는 editorial fade/count-up 대상에서 제외해 처음부터 보인다. 종료 프로젝트와2024 윤년 기록도 읽을 수 있다.
- 기존 작성/수정/date chip/날짜별 초안/재시도/로그 동기화와 새 초안 보호는 유지한다. 개인/친구 계정 기록은 계속 분리한다.

## 2026-12-06 회고 달력

- 양쪽 배포 완료: 소스 `83355527f1334d07e99ac7aa06d7fea81e046f9d`. 개인 Worker `255e09a8-726a-4694-8d5c-ea15da907bdb` (run47613845916,881/881,Secret/D1/migration/활성화/접근 보호 통과); 친구 Worker `ccf734b9-7109-4352-a9d9-d8fab8c78d81` (run47613845841,7/7,bundle/배포 통과,적용 migration 없음). UI runs47613845809/47613845802 모두 성공. 실제 결과는 `TASKS/2026-12-06-reflection-calendar-result.md`. 기존87d4237 온보딩/Pacific dawn·종료 기간 현황 처리/감사 변경을 보존했다. 후속 문서는 proof-only로 runtime을 재배포하지 않는다.
- 회고 작성란 제목 옆 공통 native DateChip으로 날짜 선택. 프로젝트 시작일~오늘(종료일 이내)만 허용하며 지우기 없음. 날짜 선택만으로 기록을 쓰거나 다른 탭으로 이동하지 않는다.
- 기존 API의 오늘/어제 수정 범위 유지, 그 이전은 읽기 전용. 목록 필터와 독립된 전체 회고에서 해당 본문을 불러온다. 날짜별 초안과 재시도 mutation ID를 유지하고 다른 날짜 저장 후에도 남은 초안을 보존한다.
- 선택 날짜로 정확히 저장하며 기존 cache/log/새 초안 보호와 전역 그래프 refresh 방지 유지. 날짜 필드는 키보드 선택 중 초점을 유지한다. shared DateChip 새 max/clearable 옵션의 기본값은 기존 동작 그대로다.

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
- 초기 인계 당시 개인용(과거 기록; 최신은 위 2026-12-05 완료 참조): `b0916e2f677bf7beda1892ff774402f7cf9ec0f7` (Worker `a3802ee4-b081-4f3f-aa60-13c6db7a9393`, Actions `47260796876`, 871/871 테스트 통과). 친구용: `7c7757866ebd947e1fffe6727bc76ba9bf9271b4`. 이 값은 인계 작성 기준이며 새로운 배포가 있으면 원격 소스가 우선한다.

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

2026-12-04 협업 확인: `claude/friendly-ptolemy-37h1pi`에는 별도 launch/brand/scene 작업이 진행 중이다 (마지막 조회 d8cb6f1). 해당 미배포 변경을 병합하거나 덮어쓰지 않았다. 일반 Claude 채팅에 저장소 접근이 없다면 이 문서를 파일로 첨부한다.

현재 구현/검증 작업: `codex/arrival-next-round-profile`, `TASKS/2026-12-04-arrival-next-round-profile.md` 및 result. 배포 증거가 갱신될 때까지 위의 마지막 확인 배포를 현재 활성화 상태로 취급한다.

## 최신 온보딩 작업 (2026-12-04)

`codex/wellness-onboarding`, `TASKS/2026-12-04-wellness-onboarding.md` 및 result, `docs/onboarding/WELLNESS-2026-12-04.md` 참고. 시작 기준99a24d4의 새 아이콘/밝은 런치/프로젝트 안정화 변경을 보존했다. 첫 방문은 산 풍경과 미네랄 톤, 가입 전 세 가지 기록 예시를 네이티브 radio로 전환한다. 이름+첫 습관 두 질문 뒤 실제 저장 요약으로 진행하고 주간 한마디/연결은 선택 사항이다. 옛 구름/고운돋움/4단계 구도로 되돌리지 않는다. 게스트/계정 상태 분리, 기존 OAuth 복원, 오류 재시도와 실제 데이터는 유지한다. 배포 활성화 증거는 result를 확인한다.

## Latest selected ORBIT onboarding

User superseded the scenic/two-step first contact with the selected ORBIT ivory health-tech concept and original centered four-step flow, then explicitly requested small calm typography, final real screens and deployment. Current work: `codex/orbit-onboarding`, `TASKS/2026-12-04-orbit-onboarding.md` and result; full contract `docs/onboarding/ORBIT-2026-12-04.md`. Titles22/400, body13/21, meta11, fields16+, targets44+. Only welcome has the large generated ring; all text/controls are real HTML and the Google action is white. Keep authenticated app dark and preserve7e0e2c1 editorial/trend/profile/settings changes. Do not revert to either large headings or the repeated scenic preview. Check the task result for actual activation proof.
