# Culio value-first onboarding

User clarification2026-11-29: this repository is the renamed Culio source. Base6278b05, React19/Vinext1 beta5/Cloudflare Worker+D1, Google OIDC(+existing Kakao), PWA. No stack replacement.

## Boundaries

Account routes/API/session remain authenticated. Shared-access edition alone serves `/guest`, data-free guest client assets and a narrowly scoped offline worker. The personal owner edition does not gain guest access. The welcome adds an account-free CTA; existing authenticated users still land in their account. Guest route never supplies a server identity or calls Gmail/Calendar. Guest and demo reuse existing tokens/shell/insight calculations and summary renderer. Demo is a separate immutable source, never written/exported/imported. No production deployment, remote migration, new service/scope/analytics.

## Local data

IndexedDB `culio-guest`, version1, workspace + archives stores. Atomic read-modify-write transaction, revision check, crypto UUIDs; BroadcastChannel invalidates other tabs. Writes report success only on transaction completion. Source model matches life_projects/project_steps/personal_os_day_items/checks/misses/schedules; dates use existing KST/date helpers. Archive preserves history. Storage errors are explicit. A device-local identifier is not authentication and never grants API access. Persist permission is best-effort, exports are user-triggered.

Identity guest/account, view real/demo, onboarding unseen/dismissed/completed are independent. Guest shell exposes the existing navigation positions; unavailable external connections offer sign-in. Existing account pages have contextual help/demo entry. Demo7/30/90 is deterministic, synthetic, read-only with permanent label and exit. Empty/loading/error/real differ. Record-based nudges require observations, no elapsed-time growth claims.

## Account link

Existing OAuth redirects back to `/guest?connect=1`; cancellation never deletes local data. GET `/api/account/guest-import` requires the real session and returns a target account marker/label + existing record counts (private/no-store). POST same path requires same origin and authenticated identity. Body `{format:'culio-guest/v1', account:<server marker>, migrationId:<uuid>, snapshot:<validated local snapshot>}`. Client-provided owner IDs are rejected. Record mapping hashes the authenticated owner + guest + source entity ID; records cannot choose an account. Schema/limits/date/relations validate before writes. No name-based matching.

Import uses one D1 batch for parents/children and receipt in existing personal_os_mutations; no new migration/table. Winner nonce gates each insert so duplicate/concurrent callbacks cannot write twice. Unexpected collisions abort atomically, never overwrite existing account records. Receipt digest binds migrationId+payload; changed payload409. Post-commit reads verify original projected fields before durable verified receipt and client success. Pending/unknown attempts retry the same frozen snapshot; local originals stay. Verified originals are retained read-only; starting a new guest explicitly archives them in a separate namespace, never silently deletes. Account switch cannot reuse another target's transfer or cache.

Errors:401 unauthenticated;403 origin_rejected;409 target_mismatch/idempotency_conflict;413 payload_too_large;422 invalid_snapshot;503 storage_unavailable/verification_pending. Unexpected SQL uniqueness/constraint failures roll back the whole import and return503 storage_unavailable; originals stay intact. Raw provider/storage errors, record titles, email/token/payload are not logged. No import occurs from authentication success alone.

## Release

P0 tests: persistent guest CRUD/checks/offline/storage failure, 7/30/90 parity and isolation, first guide/help/empty, auth/import/CAS/idempotency/rollback/unknown outcomes/account switch, mobile320/390/430 + desktop1440 light/dark, spacing/focus/safe-area/reduced motion. Only synthetic local fixtures. Production availability/OAuth real account remains unverified until separately approved release.

## Detailed implementation decisions

- Native account/guest navigation intentionally reloads the document when changing data sources. AppShell's local mode disables account sync/session/prefetch services; the root account composer is not mounted on `/guest`, including old `#records` links. No global fetch interception or fabricated server identity.
- Guest assets are build-generated copies of client-only JS/CSS/fonts under a separate public namespace. Private app HTML/RSC and original protected assets are not made public. Public HTML has no records or credentials and a frame/base/object policy. Its narrowly scoped service worker caches guest/static resources only, never auth/API/account pages. Offline shell persistence is best-effort; IndexedDB errors are surfaced, not replaced by memory-only success.
- The original landing and brand stay as shipped (source calls it 30 Days). Google and Kakao remain. Landing's small external bootstrap only checks a device UI preference; existing guest revisits skip welcome. It reads no account data. The personal owner's anonymous gate remains unchanged.
- Scheduled-day achievement uses the exact existing account denominator, including scheduled closed days without a check. A synthetic gappy-history import test compares rate/done/eligible before and after transfer. Local observation-day count and heatmap additionally distinguish explicit missed observations from unrecorded days. Weekday suggestions require14 explicit observed dates, and progressive notices use distinct observed dates, not elapsed days. Today's open day is excluded from scoring.
- Local habit names use the account's30-character limit; goal/task names200. Archive keeps old rows, schedules and label revisions. Source dates use KST, end bounds3650 days. Standalone tasks get an ordinary goal parent (`나의 할 일`) if none is selected; no fake completion data is seeded.
- Transfer validates<=1MiB and<=2000 entity rows. JSON bulk inserts and indexed CROSS JOIN verification issue at most one statement per entity table, not a query per record. Receipt and all imported rows commit in one existing D1 transaction. A nonce-owned receipt gates competing submissions. Collision/constraint failure rolls everything back. A lost success response resumes the same receipt; post-commit verification is durable and required before the client switches.
- Pending transfer freezes local edits across tabs. Canceling sign-in or closing the consent dialog before submission does not freeze or delete records. Pending/unknown submissions remain resumable. After verification, originals are read-only; an explicit fresh start stores the old workspace in the archives store and starts a new namespace. Archived snapshots can be downloaded from Settings. Target-account changes are rejected and the existing POST Google selector lets the user choose the original account again. Guest originals are not persisted account API caches.
- Guest/demo are opt-in code paths. No deployment branch or production privacy boundary is changed by implementation. Actual Google/Kakao consent, real account import and independent security review remain release checks, distinct from synthetic tests.

## Minimal measurement contract (P1, not enabled collection)

No existing consented analytics was identified for this flow; no SDK, outbound tracking, or production collection is enabled. Optional future events: welcome_viewed, guest_started, first_record_saved, help_opened, demo_opened, demo_period_changed, demo_exited, account_link_started, migration_succeeded, migration_failed. Allowed metadata: coarse duration bucket,7/30/90 period, enum outcome/error class, bounded count bucket. No guest UUID, account marker, record ID/title/body, email/token, precise activity timestamp or device fingerprint. Retention and conversion are hypotheses, not measured improvements. Local browser tests record path counts and synthetic outcomes only.

## 2026-11-29 — 시작 화면과 실제 차트 재사용

친구용 welcome은 `로그인 없이 시작하기`만 primary pill로 강조한다. `기록이 쌓이면 어떤 모습일까요? ↗`는 44px 터치 영역을 가진 작은 텍스트 링크로 `/guest?demo=1&tab=projects&section=insights`에 진입한다. 기존 Google/Kakao 인증 경로와 안전한 returnTo는 유지하며 visual hierarchy만 낮춘다. 개인용 gateway는 guest 진입을 열지 않는다.

게스트·예시는 account의 `ThirtyDaysInsightPanels`를 재사용한다. account wrapper의 owner-scoped record/weather/reflection 읽기와 로컬 입력 adapter는 분리한다. 로컬 패널은 API fetcher, 계정 항목 링크, 날씨 비교, 서버 회고, 계정 수정 CTA를 마운트하지 않는다. 7/30/90일은 동일 local history를 잘라 사용한다. 날짜별 막대/3일 평균선, 요일별 막대(관측14일 이상), 항목별 달성률, 회복력, 연속 기록의 집계·DOM·팔레트는 기존 account와 동일하다. 실제 관측 날짜 수와 예정된 날짜의 달성률 분모를 구분한다. 기기 원본/예시 불변성/계정 연결 계약은 그대로다.

애니메이션은 기존 chart CSS와 `prefers-reduced-motion`/앱 동작 줄이기를 따른다. 예시 화면에서 외부 날씨·Google·Gmail 호출을 하지 않으며 합성 예시 수치를 실제 사용자 성과로 표시하지 않는다.

## 2026-11-30 — Google 우선 / 게스트 공통 온보딩

시작 화면은 Google로 로그인하기 → 로그인 없이 시작하기 → 기록은 이 기기에 저장돼요 순서다. 시작/도움말/빈 상태의 누적 기록 미리보기 entry는 제거했다. 기존 demo URL은 이전 링크·원본 분리 회귀용으로 남지만 새 화면에서 권하지 않는다. 기존 Google/Kakao 인증 endpoint·권한은 그대로다.

신규 게스트는 account와 동일한 `OnboardingFlow`의 소개/이름/습관/이번 주 한 줄/연결/시작 편지를 사용한다. local mode는 IndexedDB만 사용하며 프로필·연결 상태·아이콘·날씨·계정 API를 읽지 않는다. 자동 아이콘 glyph·색상은 같고 계정 아이콘 구독만 생략한다. 날씨/Google 캘린더는 같은 연결 화면에서 로그인 후 설정으로 표시하고, 로그인 없이 완료할 수 있다.

`deviceSetup`은 기존 workspace object의 선택 메타데이터이며 새 IDB store/version/migration은 없다. 이름/주 시작일·한 줄/기본 challenge ID/완료 시각을 저장한다. 선택한 습관은 하나의30일 challenge에 원자적으로 추가하며 재시도는 label 중복을 만들지 않고 기존 ID/날짜를 유지한다. 실패한 commit은 원본을 변경하거나 다음 단계로 진행하지 않는다. local session draft key는 `culio-device-onboarding`이며 계정 `curlio-onboarding`과 displayName preference를 덮어쓰지 않는다. 완료·기존 기록·이전 진행 중인 사용자를 새 setup으로 되돌리지 않는다.

기본 snapshot/import v1 계약에는 메타데이터를 넣지 않는다. 원본 deviceSetup은 기기에 남으며 local backup wrapper에는 선택 필드로 포함한다. 계정 연결은 기존 계약대로 프로젝트/항목/체크 등을 옮기며 기기 이름·주간 한 줄을 계정 프로필/주간 테마에 자동 덮어쓰지 않는다.
