# YONGJU OS design system — Midnight graphite (UX-10, UX-11)

Source of truth for the app's look. Tokens live in `app/components/v2/v2.css`, scoped to `.v2-root`; every v2 screen uses
them. Midnight (`html[data-theme="dark"]`) is the default. Light is the other choice (Settings › Display, stored per
browser as `localStorage['yj-theme']`). `app/layout.tsx` sets the theme before first paint.

Principles: calm graphite base (UX-11; it was deep navy in UX-10) with three clear surface steps; teal is the single
action colour and other hues appear only as small role accents (icon tiles, card tints, the active capsule, page dots),
rounded surfaces, one soft gradient layer, English UI with Korean data shown as written. No web-font download, no
third-party assets, no LLM calls.

## 1. Tokens

### Colour (Midnight · Light)

| Token | Midnight | Light | Use |
|---|---|---|---|
| `--v2-bg` | `#0E0F11` | `#F2F2EF` | page base (also `html`/`body`, so overscroll matches) |
| `--v2-surface` | `#17181B` | `#FFFFFF` | cards, lists, panels (with a `--v2-line` hairline and `--v2-shadow-card`) |
| `--v2-surface-2` | `#1F2023` | `#F7F7F4` | inner surfaces, weather capsule, calendar items |
| `--v2-elevated` | `#26272B` | `#FFFFFF` | dialogs; popover and bar use the translucent `--v2-pop-bg` / `--v2-tabbar-bg` |
| `--v2-line` / `--v2-line-soft` / `--v2-input-line` | `#2C2D31` / `#222327` / `#3B3C41` | `#E2E2DD` / `#ECECE8` / `#D2D2CC` | hairlines, dividers, inputs |
| `--v2-text` / `-2` / `-3` | `#ECECEE` / `#C4C5C9` / `#9C9EA3` | `#17181A` / `#424448` / `#5C5F64` | body / secondary / meta |
| `--v2-primary` | `#3CC6B2` | `#0F766E` | links, primary buttons, focus ring (the only action colour) |
| `--v2-primary-soft` / `-ink` | `#183230` / `#A2E8DC` | `#E6F4F1` / `#0F5D57` | active capsule, soft buttons |
| `--v2-learn` / `-bg` | `#C1B0F4` / `#272235` | `#5B3FB8` / `#F1EDFB` | learning (LAM Research) — violet, not blue |
| `--v2-deadline` · `--v2-danger` · `--v2-done` · `--v2-unverified` · `--v2-waiting` | soft tints on graphite (`*-bg` pairs) | as before | status badges only |
| `--v2-pop-bg` | `rgb(38 39 43 / .97)` | `rgb(255 255 255 / .97)` | popover |
| `--v2-tabbar-bg` | `rgb(30 31 34 / .94)` | `rgb(255 255 255 / .92)` | floating bottom bar (blur on a pseudo-element where supported) |
| `--v2-glow-1…3` | white / teal / amber at 3.5–5.5% | teal / amber / warm grey at 5–6% | the background gradient layer (barely visible) |
| `--v2-tile-1…5` | gradients: teal→cyan, violet, amber→orange, rose, green→teal | same | icon tiles (Lam = violet, Patent = amber, YONGJU OS = rose) |

### Card roles (UX-11)

Each kind of card keeps the neutral surface and adds its hue only as a soft top tint (8% → surface over 72px), a 1px top
highlight and the section icon colour (`.v2-tinted` + `.v2-role-*`). Title, icon and status text say the same thing,
so colour is never the only cue. Without `color-mix()` support, cards stay plain.

| Role | Midnight | Light | Used on |
|---|---|---|---|
| `--v2-role-week` | `#E9B65C` | `#B07A12` | This week card |
| `--v2-role-weather` | `#86C3DE` | `#2F7A9E` | weather capsule icon |
| `--v2-role-attention` | `#EE8F82` | `#C2412F` | Needs Attention section + list |
| `--v2-role-project` | `#3CC6B2` | `#0F766E` | Next actions section + project cards |
| `--v2-role-learn` | `#B9A6F2` | `#6D4FC9` | Lam project cards, LAM Research calendar items |
| `--v2-role-schedule` | `#8FB3EC` | `#3C66B8` | Today section, Google Calendar items (the only blue, kept small) |

### Stacking order (UX-11)

`--v2-z-fade 4` (top scroll fade) < `--v2-z-sticky 6` (project and Settings tab rows) < `--v2-z-bar 30` (bottom bar) <
`--v2-z-notice 40` (notices and toasts) < `--v2-z-pop 60` (popover menus). Modal dialogs use the browser top layer above
all of these. The on-screen keyboard moves the bar out of the way.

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
| 할 일 | Tasks (dialog, list), Task (home button, field) | inside a project, the tab is shown in Korean (§3.1) |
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
| 램 리터치 | LAM Research | user decision 2026-10-22 (was "RAM Retouch"); enum `lam_study` unchanged |
| 복습 | Revisit | |
| 내일로 미루기 / 홈에 고정 / 프로젝트 전체 완료 | Push to tomorrow / Pin to Home / Complete whole project… | |
| 화면 · 연결 · 기록 관리 · 추가 관리 | Display · Connections · Records · More | Settings sections |
| 다크 모드 / 라이트 | Midnight / Light | |

Dates: short `Oct 21` / `10/23` (en-US), long `Wednesday, October 21`, times `09:00` (24h, en-GB). All dates are computed in Asia/Seoul.
Plurals follow the count ("1 mail", "2 mails"; "One earlier apply was…").

### 3.1 Intended Korean: project detail tabs (UX-11)

Inside a project, the top tabs are Korean: 할 일 · 일정 · 특허 자료 · 메일 자료함 · 지원사업 · 메모 · 진행 상황 · 학습 ·
개발 기록, whichever the project has. The labels live in one file
(`app/components/v2/project/project-tab-labels.ts`), and the tablist carries `lang="ko"`. Tab keys and `pt=` URL values
are unchanged, and project names and source text are never translated. The rest of the app, including headings inside
those tabs, stays English. `tests/ui-english.test.mjs` allows exactly that file.

## 3.2 UX-11 components

| Component | File | Behaviour |
|---|---|---|
| Bottom bar | `app-shell.tsx`, `.v2-tabs` | Pinned while scrolling on every screen. It has its own compositing layer, with the blur on `::before` (a WebKit-safe pattern). Same 5 + 48 + 5px size, 8px above the edge, safe area counted once, and content clears `--v2-tabbar-h`. |
| Top scroll fade | `scroll-state.tsx`, `.v2-top-fade` | One fixed strip (34px + top safe area) fading into the page colour. Shown only after the page has scrolled 8px (`html[data-scrolled]`, a single passive listener read in an animation frame, no re-render). It never takes taps, sits below sticky tab rows, and has no transition under reduced motion. No card's own opacity changes. |
| Tasks | `tasks/task-composer.tsx` | Opened from the home **Task** button, ⋯ › New task, the desktop sidebar, or `/#tasks`. Choose a project (the current one on a project page), enter title and details, then Save. The task is read back before success is shown. A failure keeps the input and offers Try again (idempotent). Closing with a draft asks first. **All tasks** lists tasks by project with a status badge and an Open link. Mounted from the root layout, so page refreshes can't close it. |
| Notes (kept) | `notes-panel.tsx` | ⋯ › Notes and Settings › More › Notes. An unassigned note shows "No project · Link to a project". Edits keep the existing project and goal links. |
| Settings tabs | `settings-screen.tsx`, `tab-swipe.ts` | Display · Connections · More (Records removed; its Notes and Export are in More, and old links land there). Swipe left/right on the content moves between them in order. It ignores vertical drags, the screen edges, text fields, sliders, switches and sideways-scrolling content. The URL hash follows, and a polite live region names the new tab. |
| Month cells | `calendar-view.tsx`, `calendar.css` | Short titles at 12px with an ellipsis: 1 below 380px, 2 below 1024px, 3 on desktop, plus "+N". All-day items are filled chips, timed items have a dot, and multi-day all-day events continue as a thin bar. Full titles are in the cell's accessible name and the day view. |
| LAM Research study record | `calendar-view.tsx` | Studied / Scheduled / No study record yet (lessons) and Revisit planned / today / passed (revisits), from saved data only. Offers Log a session (opens the lesson with its log form) and Open Lam Onboarding. Editing a saved record is not available yet. |
| Calendar permission | `create-permission.ts` | The header says "Connected · can add events" or "Connected · read only". The form offers **Grant calendar access** / **Connect Google Calendar** (Google consent) when that is the fix. |

### No accidental zoom

`touch-action: manipulation` on `.v2-root` removes double-tap zoom while keeping panning, swipes and pinch-zoom. Every
input, select and textarea is at least 16px on touch screens, so iOS never zooms on focus. The viewport has no
`maximum-scale` or `user-scalable=no`, so the user can still pinch-zoom on purpose (an accessibility requirement).

## 4. Checks

- `node --test tests/ui-english.test.mjs` scans app-owned UI source for Hangul outside comments. The allowlist covers only data files, legacy files that nothing imports, and Notion document titles.
- `node tests/ux10-design-english.browser.mjs` covers the theme, carousel and dots, popover keyboard behaviour, the confirm dialog, the bar, weather capsule alignment, Needs Attention above the bar, and 16 screens × 360/390/430/1440 × Midnight/Light (no overflow, no white surfaces in Midnight). It also checks for Korean app labels: a label may contain Korean only if the same text exists in data the app received.
- `AUDIT_STRICT=1 node tests/design-audit.browser.mjs` checks contrast, 12px text, 44px targets, 16px inputs, pointer cursor and focus visibility.
