# Light mode — "glass room" (UX-25, 2026-10-29)

Builds on "Siren" (`docs/redesign-light/design-spec.md`). Siren's green, buttons, underline tabs, fields, FAB and layout are
unchanged. UX-25 changes the materials. Behind everything is a softly lit room, painted with CSS only. Over it sit
frosted glass panels. Implementation: `app/components/v2/theme-light.css` (every rule is under `html[data-theme="light"]`).
Midnight (dark) is untouched.

## Room (`--v2-room`)

The room is a layer list on `.v2-root`'s own background, sized to the first screen (`100% 100vh`). It scrolls with the
page. It has no fixed layer, no pseudo-element and no image (see the UX-12 note in v2.css on fixed layers in WebKit).
Below the first screen the page continues in the floor tone `--v2-room-floor` (#EEE9E1).

| Layer | What it suggests |
|---|---|
| Tall white glow at 12% / 16% | the window, top left |
| Broad warm wash from the top-left corner | diffuse daylight |
| Two faint diagonal bands (118°) | light falling across the wall |
| Warm shade at the right edge | the far wall turning away from the light |
| Soft white band at 61%, deepening below | the wall/floor seam and the floor |
| Flat bright ellipse at 32% / 82% | window light on the floor |
| Base gradient #FAF7F2 → #F3EFE8 → #EEE9E1 | the wall to the floor |

All of these are low contrast and have no hard edges. No assets were added, so no licence applies.

## Glass tokens

| Token | Solid (fallback) | Glass (backdrop-filter supported) | Used for |
|---|---|---|---|
| `--v2-glass` | #FFFDFA | rgb(255 254 251 / .64) + `--v2-glass-blur` (14px, 10px under 600px) | section panels: `.v2-panel`, `.v2-list`, `.v2-today-list`, `.v2-disc`, `.v2-focus`, `.v2-tinted` |
| `--v2-glass-soft` | #FFFDFA | rgb(255 254 251 / .58), **no blur** | Next Actions and project cards, the all-day card, weather pill, empty states, any panel inside a panel |
| `--v2-glass-read` | #FFFEFC | rgb(255 254 251 / .93), **no blur** | `.v2-mail-msg`, `.v2-lam-block`, panels containing saved text or tables (`:has(.v2-read, .v2-lam-table, .v2-mail-body)`), menus, calendar event boxes |
| `--v2-glass-bar` | #FFFDFA | rgb(252 250 246 / .74) + `--v2-glass-bar-blur` (20px) | bottom bar (blur on its `::before`), sidebar, sticky project/settings tab rows |

- **Edge:** an inset 1px white highlight at the top, a 1px warm hairline ring and a soft drop shadow (`--v2-glass-shadow`,
  or `--v2-glass-shadow-soft` for cards). Shadows draw the edge, so box sizes are the same as in Siren.
- **Hierarchy:** blur only on section panels and on the bar, sidebar and sticky rows. Cards and nested panels get a fill
  but no blur, so the effect never stacks. On a typical screen 2–8 elements are blurred. The test caps it at 10.
- **Text:** no `filter` on text or icons. Blur reads only the backdrop.
- **Fallbacks:** without `backdrop-filter` the tokens keep their solid values. Under `prefers-reduced-transparency: reduce`
  they return to solid and the blur becomes `none`. The glass is not gated on `no-preference`, because Safari doesn't
  expose that media feature and would then never show it.
- **Fixed descendants:** a blurred box becomes the containing block for `position: fixed` children. The test checks that
  no toast or notice sits inside one.
- **Dialogs** stay solid (#FFFEFC) because they hold forms. Their backdrop is a warm dim, `rgb(44 36 24 / .4)`.

## Text and colour (contrast on the darkest room tone #EBE5DB, no glass)

| Token | Value | Contrast |
|---|---|---|
| `--v2-text` | #1C1B19 | 14:1+ |
| `--v2-text-2` | #4D4943 | 7.1:1 |
| `--v2-text-3` | #66615A | 4.9:1 (Siren's #767676 was 3.5:1 here) |
| `--v2-primary` | #00753F | 4.6:1 as text; white on it 5.8:1 |
| `--v2-primary-ink` | #00663A | 5.7:1 |
| `--v2-danger` | #C5281C | 4.5:1 |
| `--v2-input-line` | #7E7A73 | 3.9:1 on glass |

## Scope note

`app/layout.tsx` (Codex: boot paint, start screen, `theme-color`) uses #F4F3EF for light. The document background stays
#F4F3EF, so the start screen hands over without a colour jump. The room begins about one step lighter.
