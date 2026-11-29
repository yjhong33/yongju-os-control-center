# Culio — value-first onboarding & retention V1

## Outcome

Completed — 구현 및 로컬 검증 완료. 운영 배포/원격 migration/실제 계정 import는 하지 않았다. 사용자의2026-11-29 확인에 따라 연결된 `yjhong33/yongju-os-control-center`가 이름만 바뀐 Culio의 실제 저장소임을 기준으로 했다. 원문0절의 별도 저장소 가정은 사용자 확인으로 대체했으며 요구사항 원문은 `docs/specs/culio-value-first-onboarding.md`에 보존했다.

- 기준: `origin/claude/friends-edition` **6278b05**. 조사 시 `codex/mobile-deploy`도 동일 SHA. 별도 작업 브랜치 `codex/culio-value-first-onboarding`, worktree `/workspace/culio-onboarding`. 다른 작업 트리/배포 브랜치 변경 없음.
- 스택: 기존 React19 / Vinext1 beta5 / Cloudflare Worker+D1 / Google OIDC 및 기존 Kakao / PWA. 새 SDK/유료 서비스/secret 없음.
- 실제 배포 활성 버전/운영 DB 상태는 조회하지 않았다. Git 배포 브랜치 기준이며 production 검증 완료를 주장하지 않는다.
- 현재 소스의 표시 브랜드 `30 Days`, 기존 Gowun Dodum 환영 화면과 dusk/iOS 토큰·아이콘·하단 navigation을 유지했다. 프로젝트명 Culio와 구분하며 별도 브랜딩 전면 변경은 하지 않았다.

## 원인과 기존 구현 감사

| 영역 | 기존 상태 / 확인 위치 | 이번 대응 |
|---|---|---|
| 첫 진입 | `lib/oidc/auth.mjs`, `landing.mjs`: Google/Kakao 로그인 후 private shell/API | 친구용 빌드에만 계정 없는 guest 진입 추가. 개인용 빌드는 shared 허용 계정을 추가해도 익명 guest/assets 비공개 |
| 저장 | D1 authenticated API, `data-source.ts`는 live adapter만 사용 | 기존 계정 경로 보존; `/guest`에서 IndexedDB local adapter, 원래 API에 guest identity 미주입 |
| 예시 | 기존 demo-adapter는 개발자 개인 사업/학습 예시 + in-memory mutation | 재사용하지 않음. 새 순수 가상 fixture, immutable/read-only provider와 기존 통계 함수를 사용 |
| 통계 | `computeThirtyDayInsights`, account summary renderer | 동일 산식과 공유 summary 컴포넌트. 명시적 기록/미실천/미기록 시각 구분과 최소 관측 조건 추가 |
| 계정 restore | `personal-import.mjs`의 기존 파일 import는 부분 skip/merge 방식 | 기존 파일 import 유지. guest는 독립된 엄격·atomic·멱등 경로; 기존 receipt table 재사용 |
| 인증/공개 | private owner와 shared friends, 기존 owner check/회원 revocation/PKCE | 모두 유지. public guest는 compile-time friends AND 기존 sharedAccess일 때만 제공 |

## 구현 상태

| 우선순위 | 기능 | 상태 |
|---|---|---|
| P0 | Welcome guest CTA, 기존 사용자 skip, device 재방문 | 구현 |
| P0 | Guest habit/goal/task CRUD, 체크/미실천, 일정 mask·라벨 revision·archive | 구현; archive가 기존 데이터 보존형 삭제 의미 |
| P0 | IndexedDB 지속성·원자 commit·revision CAS·다중 탭·오프라인 재실행 | 구현; OS/브라우저 저장소 삭제는 보장하지 않음 |
| P0 | Demo7/30/90·습관/프로젝트·공유 통계 UI·라벨/복귀 | 구현; actual store/계정 API/내보내기에서 격리 |
| P0 | 최초 guide 위치 강조·닫기·재진입, 화면별 help·smart empty | 구현; account 기존 사용자에게 강제 guide 없음 |
| P0 | Google 연결 동의·target 요약·atomic import·멱등·원본 보존·실패 재시도 | 구현; 실제 Google 계정/운영 D1은 미실행 |
| P1 | 선택 가능한 시작 아이디어, 실제 기록일 기반 first/3/7/14/30 안내 | 구현; 자동 가짜 기록/기간 경과 기반 성장 주장 없음 |
| P1 | 저장 위치·내보내기·연결 후 원본 archive 다운로드 | 구현; 새 guest 시작은 명시적 선택 |
| P1 | 최소 개인정보 measurement | 계약만 작성; 외부 SDK/이벤트 수집 미활성화 |
| P2 | 고급 sync·편집 가능한 demo·제품 투어 확장 | 범위 제외 |

## 변경 파일

| 파일 | 목적 |
|---|---|
| `lib/guest/model.mjs` | 실제 도메인/검증/CRUD/날짜·관계·통계·관측 조건 |
| `lib/guest/storage.mjs` | IndexedDBv1, transaction completion 보장, namespace/revision CAS, frozen transfer, 보관 |
| `lib/guest/demo.mjs` | 가상의90일 일관된 history, immutable fixture/read-only source |
| `lib/guest/import-api.mjs` | authenticated target, strict payload, JSON bulk transaction, receipt/nonce, indexed verification |
| `lib/guest/public.mjs` | public client 전용 route/asset namespace 및 guest 전용 offline cache |
| `lib/oidc/auth.mjs`, `landing.mjs` | compile-time friends gate/guest CTA/재방문, 기존 로그인 취소·실패·로그아웃에서 guest 복귀 |
| `worker/private-api.mjs` | 보호된 `/api/account/guest-import` dispatch |
| `scripts/prepare-private-shells.mjs` | data-free guest shell + 친구용 client-only JS/CSS/fonts 복제/URL rewrite; private HTML/RSC 공개 안 함 |
| `app/guest/page.tsx`, `app/components/v2/guest/*` | guest/demo workspace, 기존 AppShell 연동, help/dialog/form, 접근성, mobile spacing, 계정 import UI |
| `app/components/v2/app-shell.tsx`, `app/layout.tsx` | local mode background account services 차단, 기존 header/help, guest에서 account composer/hash 차단 |
| `app/components/v2/personal-os/{insight-summary,thirty-days-insights}.tsx` | account/local/demo가 같은 summary renderer 사용, locale pairs |
| `tests/guest-*.test.mjs`, `tests/culio-guest.browser.mjs` | domain/import/security/Worker/real IndexedDB/PWA/browser failure paths |
| `tests/{ui-english.test,oidc-shared-access.test,ui-spacing-audit.browser,design-audit.browser}.mjs` | 명시적 bilingual 파일 등록, 제품별 gateway 검증, 기존10+guest3 화면 감사 |
| Task/spec/contract/results, `PROJECT_STATE.md` | 사용자 대상 확인·설계 결정·검증/승인 경계 기록 |

## 데이터 계약 및 보안 결정

계약: `docs/contracts/culio-value-first-onboarding.md`. SQLite/D1 migration 파일과 db/schema.ts는 변경하지 않았다.

- Guest ID는 랜덤 UUID이며 credential이 아니다. 서버는 실제 세션 identity만 사용한다. 기록 제목/본문/email/token이 로그나 analytics로 전송되지 않는다.
- Account/guest/demo 세 상태를 섞지 않는다. Account API는 그대로401/권한 검사. Guest native navigation은 full document 경계를 사용하고 account sync/session/prefetch/이전 기록 composer를 mount하지 않는다. Demo는 query/source가 분리되고 mutate/export/connect가 차단된다.
- 부모/자식·요일/날짜·archive 의미를 실제 source 모델에 맞춘다. 목표 마감일null 가능. task는 선택 goal에 속하며 미선택시 일반 goal parent(`나의 할 일`)를 만든다. 습관은 기존 여러 habit challenge와 연결되는 one-item challenge다.
- 계정 import는<=1MiB/2000 entity rows. 모든 rows와 owner-scoped 기존 personal_os_mutations receipt를 한 batch로 commit. JSON bulk statements와 indexed CROSS JOIN으로 record당 요청/전체 mailbox 스캔이 없다. source→target ID는 owner+guest+source identity로 안정 결정. 이름 매칭/기존 행 overwrite/delete 없음.
- 경쟁 요청은 nonce receipt 승자만 쓰고, changed-payload retry/다른 계정/ID collision은 중단. commit 이후 실제 원본 필드를 읽어 검증하고 verified receipt를 영속화해야 client가 연결 완료를 표시한다.
- 이전 동의 직전 local revision/namespace를 다시 확인한다. 다른 탭 변경은 재확인. pending/unknown 상태에서 source를 freeze하고 같은 snapshot/key로 재시도. 원본 즉시 삭제 없음. 확인된 원본은 read-only 보관, 새 guest는 명시적으로 다른 namespace에 시작하며 과거 원본 다운로드 가능.
- 계정 달성률의 지난 예정 횟수 분모와 local 산식을 대조했다. Local `기록한 날`/heatmap은 명시적 관측을 추가로 구분한다. Weekday 안내는14 관측일 이상, 단계 안내는 실기록 날짜 수로 제한한다.
- public offline cache는 guest HTML/전용 정적 파일만 포함한다. API/OAuth/계정 페이지/RSC는 cache 대상 아님. 개인용 빌드에는 public guest assets를 생성하지 않고, runtime shared 설정만으로 기능이 켜지지 않는다.

## 실행 검증

개인용 전체 회귀와 친구용 독립 build/preview를 분리하여 서로의 dist를 바꾸지 않았다. 모든 identity/D1/OAuth는 합성 fixture이며 production auth bypass를 추가하지 않았다.

| 명령/확인 | 결과 | 증거 |
|---|---|---|
| `pnpm validate:project` | Pass | 문서13개 |
| `pnpm exec tsc --noEmit` | Pass | 오류0 |
| `pnpm lint` | Pass | 오류0, 기존 경고56; 신규 파일 scoped lint 오류/경고0 |
| `node --test tests/*.test.mjs` | Pass | 813/813, 실패/skip0, 최종160.4초 |
| `pnpm build` | Pass | 개인용 data-free shell11개 |
| `APP_EDITION=friends pnpm build` | Pass | 최종 UI 소스 포함, 친구용 shell11개 |
| 친구용 model/import/worker/OIDC focused | Pass | 23/23; 공개 guest/private account 경계 포함 |
| spacing audit / design audit | Pass | 각각13화면 × Light/Dark=26화면 |
| `node tests/culio-guest.browser.mjs` | Pass | 실제 Chromium, 320/390/430/1440 × Light/Dark, 가로 넘침0, 신규 폼44px 터치 영역 |

브라우저는 실제 생성/완료/새로고침, 두 탭 충돌, quota 오류의 draft 보존, 오프라인 재실행·저장, 예시 기간/목표 및 실제 기록 격리, 도움말 ESC/뒤로 가기, 연결 응답 유실 후 동일 키 재시도, 원본 보존을 검증했다. IndexedDB 경쟁 쓰기 승자1/충돌1, stale consent 거절, 다른 계정 거절, 이전 중 잠금, 새 작업공간과 보존 archive도 통과했다. 영어 UI와 저장소 사용 불가 오류도 확인했다.

화면·기계 판정: `docs/evidence/culio-onboarding/` (`results.json`: issues=[]). 모바일390px에서 요일을4+3으로 배치하여44px 터치 영역과 균일한 간격을 확보했고 포커스 테두리/후광, modal 대비, 작은 화면 예시 버튼 및 도움말 여백을 실제 화면에서 수정·재검증했다.

완료조건: P0 구현/로컬 검증 완료; 선택 P1 템플릿·관측 날짜 기반 안내 구현. 외부 telemetry 수집과 P2는 범위 밖. 운영 검증/배포 완료를 의미하지 않는다.

## 남은 위험 / release gate

- 실제 Google/Kakao 승인·실기기 Safari/PWA lifecycle·실제 계정 import는 미검증. 브라우저 검증은 Chromium mobile emulation 및 synthetic OIDC다.
- 독립 보안 리뷰와 production 공개/배포는 별도 release check. 이번 작업에서 배포/운영 migration/실제 데이터 쓰기/main merge는 하지 않는다.
- browser/OS 데이터 정리·private mode·저장 거부/용량 한계로 로컬 기록을 잃을 수 있다. 기기 저장 상태/설정 경고/명시적 export와 선택 계정 연결을 제공한다. 자동 영구 백업을 보장하지 않는다.
- 안전한 V1 제한: snapshot2000 entity rows/1MiB. 초과 시 source를 보존하고 오류로 끝나며 자동 부분 이전/생략 없음. 더 큰 이전은 별도 검토 필요.
- 계정 연결은 일회성 이전이다. pending source는 수정 잠금, verified 원본은 read-only로 남고 계정 편집은 기존 API에서 한다. 양방향/background guest-account sync를 구현했다고 주장하지 않는다.
- 현재 앱의 zoom 제한과 iOS/Android 기본 navigation/테마 정책은 유지했다. 새로운 접근성 인증/전체 WCAG 준수를 주장하지 않는다.
- 환영 화면은 기존 제품 지시대로 밝은 dusk 버전을 유지하며 Guest/Demo는 light/dark 둘 다 지원한다. P1 telemetry는 실제 수집하지 않는다.

## 롤백 / 후속

배포 전이므로 작업 브랜치를 적용하지 않으면 기존 앱은 그대로다. 출시 후 UI/guest 진입을 되돌려도 IndexedDB/archives와 이미 옮긴 계정 rows를 삭제하지 않는다. receipt/source ID는 유지해야 중복 이전을 막을 수 있다. 동의 없이 DB를 복원하거나 로컬 원본을 삭제하는 rollback은 없다.
