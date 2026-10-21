# YONGJU OS design system — Midnight (UX-10)

Source of truth for the app's look. Tokens live in `app/components/v2/v2.css`, scoped to `.v2-root`; every v2 screen uses
them. Midnight (`html[data-theme="dark"]`) is the default. Light is the other choice (Settings › Display, stored per
browser as `localStorage['yj-theme']`). `app/layout.tsx` sets the theme before first paint.

Principles: calm deep-navy base, a few vivid accents kept to small areas (icon tiles, the active capsule, page dots),
rounded surfaces, one soft gradient layer, English UI with Korean data shown as written. No web-font download, no
third-party assets, no LLM calls.

## 1. Tokens

### Colour (Midnight · Light)

| Token | Midnight | Light | Use |
|---|---|---|---|
| `--v2-bg` | `#0B1124` | `#F5F7F6` | page base (also `html`/`body`, so overscroll matches) |
| `--v2-surface` | `#141B33` | `#FFFFFF` | cards, lists, panels |
| `--v2-surface-2` | `#1B2442` | `#F3F6F5` | inner surfaces, weather capsule |
| `--v2-line` / `--v2-line-soft` | `#283253` / `#1F2844` | `#E2E8E5` / `#EEF2F0` | hairlines, row dividers |
| `--v2-text` / `-2` / `-3` | `#EEF1FA` / `#C5CBE0` / `#98A2C3` | `#14201E` / `#3E4C49` / `#5B6966` | body / secondary / meta |
| `--v2-primary` | `#2DD4BF` | `#0F766E` | links, primary buttons, focus ring |
| `--v2-primary-soft` / `-ink` | `#133A47` / `#99F6E4` | `#E6F4F1` / `#0F5D57` | active capsule, soft buttons |
| `--v2-deadline` · `--v2-danger` · `--v2-done` · `--v2-unverified` · `--v2-learn` · `--v2-waiting` | soft tints on dark (`*-bg` pairs) | as before | status badges only |
| `--v2-pop-bg` | `rgb(23 31 58 / .94)` | `rgb(255 255 255 / .97)` | popover |
| `--v2-tabbar-bg` | `rgb(20 27 51 / .88)` | `rgb(255 255 255 / .92)` | floating bottom bar (blurred where supported) |
| `--v2-glow-1…3` | blue / violet / teal at 18–30% | teal / blue / violet at 6–10% | the background gradient layer |
| `--v2-tile-1…5` | gradients: teal→cyan, indigo→blue, amber→orange, purple→violet, green→teal | same | icon tiles |

Contrast: text tokens pass WCAG AA on `--v2-bg`, `--v2-surface` and `--v2-surface-2` in both themes
(`AUDIT_STRICT=1 node tests/design-audit.browser.mjs`, which checks every rendered text node: ≥4.5:1, or ≥3:1 for large text).

### Background

`.v2-root::before` is a single `position: fixed` layer: three radial gradients over `--v2-bg`. There is no repaint on
scroll, and no blur on the page itself. Content never sits on the gradient alone; it sits on a surface.

### Type

- Family `--v2-font`: `-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, "Helvetica Neue"`, then the
  system Korean faces (`"Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic"`) for Korean data. The Google Fonts import
  was removed.
- Sizes `--v2-fs-xs 12 · sm 13 · md 15 · lg 17 · xl 22 · 2xl 28` (px). Minimum rendered text is 12px (audited); mobile
  inputs are ≥16px (no iOS zoom).
- Line breaking: Korean keeps words whole (`word-break: keep-all`); headings `text-wrap: balance`; raw URLs, IDs and mail
  subjects use `.v2-break-any`.

### Space, radius, elevation, motion

- Space `--v2-space-1…6` = 4 · 8 · 12 · 16 · 20 · 24px.
- Radius `--v2-r-xl 28` (hero cards) · `lg 22` (cards, lists, dialogs) · `md 16` (inner rows, inputs) · `sm 12` (small
  controls, tiles) · `pill 999` (buttons, chips, active nav, weather capsule, page capsule).
- Shadows `--v2-shadow-card` (cards), `--v2-shadow-pop` (popover, dialog, bottom bar).
- Motion `--v2-ease cubic-bezier(.2,.8,.2,1)`, `--v2-dur-fast 150ms`, `--v2-dur 220ms`. Under `prefers-reduced-motion`,
  transitions are off and carousel scrolling jumps.
- Targets ≥44×44px on touch (audited). A visible focus ring (`2px solid var(--v2-primary)`, offset 2) on every control.

## 2. Components

| Component | File | Behaviour |
|---|---|---|
| Floating bottom bar | `app/components/v2/app-shell.tsx`, `.v2-tabs` | Home · Calendar · Projects · Settings. 5 + 48 + 5px plus a 1px hairline, 8px above the bottom edge, radius 30, max 560px wide. The active tab is a capsule. The safe-area inset is added once, outside the bar. Content clears `--v2-tabbar-h` (66px). Translucent with blur; solid when `prefers-reduced-transparency`. Hidden while the on-screen keyboard is open (UX-06). |
| Header menu | `header-menu.tsx` | Phone/tablet header ⋯: Note archive, Test data, Sign out (a POST form, as before). |
| Popover menu | `popover-menu.tsx` | WAI-ARIA menu button. `aria-haspopup="menu"`, `aria-expanded`. Enter/Space/↓ open on the first item, ↑ on the last. In the menu: ↑/↓ wrap, Home/End, Enter/Space choose. Escape (also before focus has moved in) and choosing an item return focus to the trigger; Tab or an outside tap closes. Placed below the trigger, or above when there is more room. Kept within a 12px screen margin, scrolls inside when tall, re-placed on resize, rotation, scroll and visual-viewport change. Rendered into `.v2-root` so card overflow never clips it. `menuitemcheckbox` for toggles (Pin to Home); `dot` only from real data. |
| Confirm dialog | `confirm-dialog.tsx` | Native modal `<dialog>`: the page behind is inert, Cancel is focused first, Escape and a backdrop tap cancel, focus returns to the opener, and the buttons are disabled while busy. Used for **Archive project** and **Complete whole project**. Never shows success before the server confirms. |
| Carousel + page indicator | `carousel.tsx` | Native horizontal scroll with snap points (touch, trackpad and momentum work), no auto-advance, and the next card peeks in. The current page is a 20px capsule; the others are 6px dots. Each dot is a 44×44 button ("Page 2 of 5", `aria-current`), and neighbouring buttons overlap so dots sit 32px apart. The index follows the real scroll position. A polite live region announces the page. A single slide shows no dots and takes the full width. Slides are `role="group"` with `aria-roledescription="slide"`. |
| Icon tile | `icon-tile.tsx` | Rounded gradient square with one white Lucide icon (2px stroke). Decorative (`aria-hidden`) because the text beside it says the same thing. Project kind comes from the explicit module link, never from the title: Lam → GraduationCap (tone 2), Patent → Lightbulb (3), YONGJU OS → Code2 (4), other → FolderKanban (1). |
| Empty state | `EmptyState` in `icon-tile.tsx` | Tile + what is missing + (optional) the action that fills it. Dashed `--v2-input-line` border. |
| Weather capsule | `weather/home-weather.tsx` | Icon + one short line in a 32px pill, on its own row under the date (the date and Note share the first row). The `<summary>` is a 44px transparent hit box around the pill. Every state has an icon. "Choose a location" sits on the same centre line. Wraps, never truncates. |
| Home project card | `project/project-quick-actions.tsx` | Carousel slide: icon tile · name (2 lines) · short date · ⋯ (popover). Then a check and the real next task (2 lines, "Show all" when it overflows). At most 150px tall at 390px. |
| Buttons | `.v2-btn` | Capsule; primary, soft, ghost and danger variants; min height 44. |

Icons: Lucide only (ISC licence, bundled). No external images or fonts. The reference images used for the visual direction
are local only and are not in the repository.

## 3. Writing (English UI glossary)

App-owned text is English: navigation, titles, tabs, buttons, labels, help, errors, loading and empty states, notices,
`aria-label`s, tooltips and dates. The following stay exactly as stored: user data, mail and documents, survey and source
text, proper names, enum and API field values, and server-generated messages (owned by Codex, see
`docs/contracts/ux-10-frontend.md`). Korean text inside the app is marked `lang="ko"` where the component knows it is
Korean (grant status and summary). Time zone stays Asia/Seoul.

| Korean (before) | English | Notes |
|---|---|---|
| 홈 · 캘린더 · 프로젝트 · 설정 | Home · Calendar · Projects · Settings | |
| 할 일 | Tasks (tab), Task (field) | |
| 일정 | Schedule | project tab |
| 특허·자료 | Patent Resources | |
| 메일·자료함 / 요청 메일 · 원문 | Mail Library | Lam project: "Mail" |
| 지원사업 | Grants | |
| 메모 / 메모 보관함 / 보관함 | Notes / Note archive / Archive | |
| 진행 상황 / 학습 / 개발 기록 | Progress / Learning / Dev Log (tab), Dev log (section) | |
| 필수 확인 | Needs Attention | home |
| 확인 필요 / 확인할 날짜·요청 | Needs Review | |
| 확인 (by the owner) / 확인됨 | Review / Reviewed | never "Confirmed" |
| 확정 / 확정 아님 | Confirmed / not confirmed | dates only; kept distinct from Reviewed |
| 예상 | Expected | |
| 프로젝트 다음 행동 | Next actions | |
| 이번 주 컨셉 | This week (card), Weekly theme | |
| 램 리터치 | RAM Retouch | shared with Codex (`docs/contracts/ux-10-english.md`); enum `lam_study` unchanged |
| 복습 | Revisit | |
| 내일로 미루기 / 홈에 고정 / 프로젝트 전체 완료 | Push to tomorrow / Pin to Home / Complete whole project… | |
| 화면 · 연결 · 기록 관리 · 추가 관리 | Display · Connections · Records · More | Settings sections |
| 다크 모드 / 라이트 | Midnight / Light | |

Dates: short `Oct 21` / `10/23` (en-US), long `Wednesday, October 21`, times `09:00` (24h, en-GB). All dates are computed in Asia/Seoul.
Plurals follow the count ("1 mail", "2 mails"; "One earlier apply was…").

## 4. Checks

- `node --test tests/ui-english.test.mjs` scans app-owned UI source for Hangul outside comments. The allowlist covers only data files, legacy files that nothing imports, and Notion document titles.
- `node tests/ux10-design-english.browser.mjs` covers the theme, carousel and dots, popover keyboard behaviour, the confirm dialog, the bar, weather capsule alignment, Needs Attention above the bar, and 16 screens × 360/390/430/1440 × Midnight/Light (no overflow, no white surfaces in Midnight). It also checks for Korean app labels: a label may contain Korean only if the same text exists in data the app received.
- `AUDIT_STRICT=1 node tests/design-audit.browser.mjs` checks contrast, 12px text, 44px targets, 16px inputs, pointer cursor and focus visibility.
