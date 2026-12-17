# Installable app foundation
- 상태: In Progress — iOS 기반 구현, 스토어 출시 미완료
- Owner: turn the existing web product into an app that can be released.
- Design review: Pass for a reversible, local-first first vertical slice. Reuse the actual friends guest UI/onboarding/IndexedDB model and bundled scenes/fonts; no remote server.url wrapper, no owner's private datasets, no new welcome redesign. Existing account edition is not replaced or deployed by this task.
- Platform confirmed by owner: Apple App Store. iPhone/iOS only in this task. Provisional identifier dev.thirtydays.app, not registered with a store.
- Scope: isolated Capacitor project, reproducible public asset packaging, safe native share/export, opt-in daily local reminder, Back/resume behavior, constrained external navigation, iOS project, unsigned build instructions and release gates. No account session migration, token handoff or claiming native cloud parity. Browser account entry must be explicitly separate and must not pretend to sync device records.
- Completion: bundled cold/offline launch and persisted check after reload; existing onboarding and core guest screens; reminder permission/cancel/error contract, export through share sheet, no API requests or remote navigation inside app; mobile ko/en/Large and desktop screenshots, project/type/build and relevant tests. Generate iOS source. Clearly record that signing/device/store checks require accounts and unavailable SDKs; never equate browser checks to real device proof.
- Release boundary: no store submission, paid accounts, identifier reservation, new server resources, production migrations, real records or broader network permissions. App login/cloud sync and Apple sign-in/account deletion review are release blockers, not silent feature removals.

- 결과: TASKS/2026-12-16-native-app-result.md. Apple membership question pending; no store or paid action performed.
- 기반 검증: web/native types, public build, native browser4 cases, policy4/4, prior affected unit18/18, polish/spacing/design Pass. Swift/device/store not run; result remains Partial.
