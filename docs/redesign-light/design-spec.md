# Light mode design spec — "Siren" (2026-10-25)

> 2026-10-29 UX-25: the materials changed to a CSS-painted room with frosted glass panels (`docs/design/light-glass-room.md`).
> Components, green and layout below still apply; the "no gradients, glows, blur" line and the white page/surface tokens are superseded.

Replaces "Daybreak" (too colourful). Soft and calm, after the Starbucks Korea app (reference: owner-supplied PDF of the
wwit.design review). Brief: `prompts/CLAUDE_LIGHT_STARBUCKS_REDESIGN.md`. Implementation: `app/components/v2/theme-light.css`
(all rules under `html[data-theme="light"]`, loaded after v2.css) plus two light-only elements: the floating New task
button (`tasks/new-task-fab.tsx`) and the Needs Attention progress bar. Midnight is untouched; both elements are hidden there.

## Tokens (contrast on white)
| Role | Value |
|---|---|
| Page / surface | `#FFFFFF`; bands and empty states `#F7F7F7` |
| Text | `#1A1A1A` · `#5E5E5E` (6.5:1) · `#767676` (4.5:1) |
| Green CTA | `#00874C` (white text 4.6:1); deep `#00704A` (6.2:1) for hover and small green text |
| Green bright | `#00A862` (3.1:1) — fills only, never under text: progress, checks, unread dot, all-day mark |
| Green tint | `#E6F4EC` |
| Control edges | `#8F8F8F` (3.3:1): input underlines, check circles, unread-read ring |
| Lines | `#E8E8E8` (decorative separators) |
| Peach hero | `#FBE4D8` with `#3B2318` / `#5E4335` text |
| Dark ink | `#2C2A29` (toast) · Gold `#8A6E45` (status text) · Danger `#D93025` (4.8:1) |
| Project / calendar colours | muted; dots, icons and thin bars only |

## Components
- Buttons: filled green pill (main), outline green pill (secondary — includes neutral `.v2-btn`), grey disabled pill;
  forms in dialogs end with a full-width 48px green pill. Small outline pill for Confirm (44px hit area).
- Box toggle (`.v2-seg`): bordered cells, chosen cell filled green — Tasks views, calendar source.
- Underline tabs: project, settings and Month/Week/Day — ink 700 + 2px green underline.
- Fields: underline style; textareas a 1px box; focus = green.
- Lists flat with hairlines (no card shadow); cards only for Next Actions / project cards (white, 1px line, faint shadow).
- Home: peach "This week" hero; Today as a flat list with green times; Next Actions white cards with a project-colour
  icon, grey project name and round check; Needs Attention progress bar (confirmed / total).
- Bottom bar: flat, white, pinned to the edge, hairline on top; current tab = green icon and label.
- Sidebar: white, current item green text with a 3px green bar.
- Floating New task: green pill above the bar on phones (Home, Calendar, Projects); shrinks to its icon while scrolling
  down; hidden on desktop, on Settings, in Midnight and while a dialog is open.
- No gradients, glows, blur or entrance animation (one-colour peach hero only).
