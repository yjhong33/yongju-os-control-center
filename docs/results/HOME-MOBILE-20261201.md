# Home mobile fixes

User-authorized scope: deploy the implemented Home overflow, project-title visibility and worldwide weather selection fixes to the existing private trial Worker. Base: the actual deployed GitHub source `94aa17de35bc071f43eb57a716d4f3edf623fd73`; the environment's mirror branch was older, so it was not used as the release base.

- Clip the Home full-bleed sky horizontally without creating a scrolling ancestor.
- Remove the Home project kind label and overflow menu; keep project-page management and task completion.
- Expose current-location selection in Settings, reusing the latest device-following implementation, including its permission checks, manual-city preference, movement threshold and versioned writes. Worldwide coordinates remain supported without a new provider or database migration.
- Recognize exact existing quote-author names in the Korean-language UI audit, consistent with its proper-name exception.

The swipe-calendar images, greeting candidates and proposed replacement for “규칙으로 정하기” remain design proposals, not implemented changes in this release.

Validation: project documentation and TypeScript checks; production build; seven weather tests; Home viewport checks at 390/430/1440 px in both themes; spacing and design audits passed. Full source tests and the final polish audit are being collected before release completion. No runtime secrets or database changes are part of this patch.
