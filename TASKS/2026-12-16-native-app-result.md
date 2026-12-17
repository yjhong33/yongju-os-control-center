# Codex Result Report — iOS app foundation

## Outcome

- Source: `63ddd8b488fa7f6ffb8d47d7f3c746c4251eeedd`; draft review: https://github.com/yjhong33/yongju-os-control-center/pull/69. No release-branch merge or Worker/store deployment.
- 상태: Partial — iOS app foundation implemented; App Store release remains unfinished.
- Owner confirmed Apple App Store. Bundled existing friends guest client rather than a remote webpage wrapper. Full account/cloud edition parity, signing, real iPhone tests and store submission are still release blockers.

## 변경 파일

| 파일 | 변경 목적 |
|---|---|
| `native/package.json`, lock, config, `ios/` | Pinned Capacitor iOS project; provisional dev.thirtydays.app; no signed IPA |
| `scripts/native/` | Rebuild public edition, fail on private data/missing assets, bundle actual UI, compile current icon, sync and unsigned simulator command |
| `native/runtime.ts`, `policy.mjs`, `lib/native/bridge.ts` | Opt-in local notifications, bounded cache export/share, fixed external consumer account URL, resume/haptics; no web/native session sharing |
| guest workspace, native-tools and guest CSS | Native-only settings and export, no service worker/account-import calls in app; paired time/save controls at 320 Large |
| `native/README.md`, `store/listing-draft.md` | Reproduction, exact feature limits and release work; actual-app screenshots only |
| optional iOS build workflow | Mac execution guarded by separate IOS_SIMULATOR_FREE_CONFIRMED; not configured by us/not run, no signing/upload |
| `.gitignore`, `tsconfig.json` | Exclude native vendors/assets/signing material from source checks and Git |
| native tests, polish fixture | Plugin mocks explicitly labelled; real local CRUD/persistence and strict network checks. Account polish targets the seeded challenge instead of relying on current default selection. |

## 검증 결과

Final validation evidence is listed below.

| 명령/확인 | 결과 | 증거 |
|---|---|---|
| `pnpm validate:project`, `git diff --check` | Pass | 13 core documents; clean whitespace |
| `pnpm typecheck` + `npm run typecheck --prefix native` | Pass | Web and native checked independently; no vendor compilation required for web CI |
| `npm run build --prefix native` / final public package | Pass | `.sites-runtime/native-build-release.log`; final policy bundle `.sites-runtime/native-browser-complete.log` |
| guest/model/onboarding/Worker + native unit set | Pass | 18/18 before the additional opaque-origin vector; current native policy4/4 includes that vector |
| native static-app browser flow | Pass | 320 Large KO,390 KO,430 EN,1440 EN; real local CRUD/reload, paired reminder row, mocked native permission/cancel/share, no backend/external requests |
| UI polish / spacing / design | Pass | Final `native-web-polish-complete.log`, `native-web-spacing-release.log`, `native-web-design.log`; existing assertions retained |
| public owner-marker guard / plist / icon / iOS sync/copy | Pass | friends bundle safe; privacy in resources; current icon; six plugins discovered; final package copied into iOS public |
| Swift compilation / signed IPA / real iPhone / TestFlight / store | Not run | No local Xcode; no approved/verified free Mac execution; no Apple account/signing setup or submission |
 Build logs and browser screenshots are under `.sites-runtime/native-*` locally; no real user data.

- Public web build and native bundling passed. Actual UI/code/assets are included locally, 12MB; no remote server.url, no server bundle/RSC/source maps/DB/user records. Native build manifest marks dirty source honestly.
- Both earlier and final iOS sync discovered six pinned plugins successfully. This generates/copies source; it does not compile Swift or sign an app.
- Existing owner-marker bundle check passed. Plist parsing and Xcode privacy-resource membership passed. Current vector icon compiled at1024 without alpha; default Capacitor splash replaced by plain existing dark page colour.
- Initial unit run raced the web prerender entry; later a friends build was tested without APP_EDITION=friends. Corrected invocation after stable build passed18/18. No application assertion was weakened.
- Native browser test originally had an incomplete synthetic App plugin header and used hidden mobile navigation at desktop width. Desktop geometry also needed a settled replay after one transient check; the final four-case replay passed on unchanged geometry. Corrected those fixture defects. A genuine obsolete CSS-only scenery modulepreload was removed during packaging, with a narrow known-file exception; all actual required assets must exist.
- First spacing run saw a6px recommendation-control overshoot during a loaded run; final repeat passed15 screens; no production geometry was altered to hide the issue. Account polish initially selected the default challenge rather than the seeded one; fixture now uses its returned ID and waits for the explicit event instead of a fixed hydration delay. Design audit passed15 screens. Final polish/spacing/design assertions all pass. These are distinct from native device proof.

## 완료조건 판정

- Bundled iOS source and local-first functionality implemented.
- Browser plugin mocks test permission denial/retry/cancel and exact scheduled time; exports contain the actual synthetic persisted check.
- Actual iOS notification delivery/share sheet/edge gesture/Keychain/auth/signing/IPA/TestFlight: not verified or completed. Linux has no Xcode; optional Mac workflow was not started and no new free-use/billing setting was created. Existing integration returned403 for the read-only billing and repository-variable checks; no broader scope or bypass was requested. Workflow is manual-only, with no push trigger.
- Cloud login/data parity is not silently claimed: Web account opens the existing public web app in system browser. Local records remain local; server account records are not automatically migrated.

## 가정 / 잔여 위험

- Identifier and App Store name remain provisional. App Store approval is not guaranteed by using Capacitor/native plugins.
- Existing authenticated calendar/mail/account Insights remain in the web edition. Native auth must use system authentication and one-time verified PKCE handoff/Keychain; do not inject cookies, pass reusable tokens in URLs or advertise full parity before implementation.
- Final App Privacy/legal/account deletion/Apple sign-in applicability must reflect the eventual cloud features. Included manifest describes only current local export timestamp API reason C617.1.
- Real device must verify local-origin persistence across updates, timezone/reminder behavior, share cancellation/failure, safe areas, accessibility, offline recovery and account switching. User still needs Apple Developer/App Store Connect connection for TestFlight/store signing.

## 외부 영향과 승인

- No Worker deployment, migration, store submission, paid enrollment, real account import/delete, new resource, credential request or external message.
- Existing web apps remain on their previous release. Native development is isolated to codex/native-app-foundation. No existing personal records or onboarding are reset.
- Optional Mac CI remains gated. No Apple secrets/certificates in source, exported artifacts or chat.

## 후속 작업

Finish native account parity, confirm Developer membership/Team/name/bundle ID, perform actual signed TestFlight build and device checks, finalize store assets/privacy/support details, then review the concrete release for submission.
