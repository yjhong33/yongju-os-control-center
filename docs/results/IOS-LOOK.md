# IOS-LOOK · iPhone-style design pass and mail labels (2026-11-22)

Request: drop over-designed parts, smaller type, iPhone-like fonts/colours (not "Claude design"), better dark/light colours
for 오늘 지킨 일, review gestures for iPhone, and Needs Attention as plain mail (no deleted mail) split by Gmail labels.

| Area | Change |
|---|---|
| Theme | `app/components/v2/theme-ios.css` (loaded last): iOS grouped backgrounds (Light #F2F2F7 + white cards, Dark #000 + #1C1C1E), solid cards (no glass, gradients, glows), one accent (blue #0071E3 / #0A84FF), green only for done, red only for destructive, grey section icons, tighter radii, slightly smaller type. Boot/status-bar colours match. |
| Wordmark | "Yongju Hong" in the system font instead of serif outlines. |
| This week | Quiet one-line card: small grey label + date, theme in 15px text; peach banner and sun removed. |
| 오늘 지킨 일 | Neutral card; only the date pill shows the day (today blue, yesterday orange, earlier grey); grey cells; done = iOS green check. |
| Mail | Status tabs and category chips removed; received mail newest first with tabs All + the user's Gmail labels; swipe actions like iOS Mail (blue Confirm, red Delete). Server: `scope=inbox`, `label=`, summary `labels`, user labels kept at sync. |
| Gestures | Tab-content swipe was already edge-safe; calendar swipe now ignores the 24px screen edges; no text selection / long-press callout on controls; no tap flash or double-tap delay. Dock swipe kept (iOS 26 tab bars slide too). |

Not removed: Home sections (none chosen when asked); the photo mentioned in the request did not arrive.

Verification: `tests/ios-look.browser.mjs` (Light/Dark: background, solid cards, system font, mail label tabs filter),
`tests/gmail-mailbox.test.mjs` (+1), calendar / 30 Days / save-label browser tests pass, `test:all` 711/711, validate /
typecheck / build pass, lint unchanged. Evidence: `docs/evidence/ios-look/`.
