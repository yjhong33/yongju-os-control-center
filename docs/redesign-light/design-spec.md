# Light mode design spec (2026-10-25)

Implementation: `app/components/v2/theme-light.css`, every rule under `html[data-theme="light"]`, loaded after v2.css.
Dark (Midnight) is untouched by construction.

## Principles
1. **Content first** (Apple HIG: clarity, deference). Chrome recedes: no page glow, no outlines on cards.
2. **Depth by shadow, not lines.** White surfaces on a warm neutral page; hairlines only inside a surface.
3. **One accent.** Teal marks actions, selection and today — nothing decorative.
4. **Colour means something.** Project colour = icon + name + a 5% whisper; calendar role colour = a 3px bar or dot.
5. **Filled controls.** Neutral buttons, fields and segment tracks are soft fills (iOS); outlines appear only on focus.

## Tokens (light)
| Token | Before | After | Use |
|---|---|---|---|
| `--v2-bg` | #F2F2EF + glows | #F5F5F2, no glow | page |
| `--v2-surface` | #FFFFFF | #FFFFFF | cards, sheets |
| `--v2-fill` | — | #EDEDEA | neutral buttons, fields |
| `--v2-seg-bg` | #E9EEEC | #EAEAE6 | segment track |
| `--v2-line` / `-soft` | #E2E2DD / #ECECE8 | #E6E6E2 / #EFEFEC | separators inside a surface |
| `--v2-text` | #17181A | #1C1C1E | 16.8:1 on white |
| `--v2-text-2` | #424448 | #48484C | 9.0:1 |
| `--v2-text-3` | #5C5F64 | #6E6E73 | 5.0:1 on white, 4.6:1 on page |
| `--v2-primary` | #0F766E | #0F766E | 5.5:1 on white |
| `--v2-primary-soft` | #E6F4F1 | #E8F3F1 | tinted buttons, selection |
| `--v2-shadow-card` | outline + 2 shadows | 0.5px ring + 2 soft shadows | rest |
| `--v2-shadow-pop` | teal-tinted | neutral | menus, dialogs |
| calendar roles | #2F6FDB / #7C4DDB / #C27803 | #3A6FD8 / #7A55D6 / #C07A0E | bars, dots |

## Components
- **Cards / lists**: white, no border, `--v2-shadow-card`. Role tints removed in light.
- **Section heads**: 17/22 700, no rule; icon in tertiary grey; trailing link 600 in accent ink.
- **Buttons**: Filled (primary, max one per screen) · Tinted (`primary-soft` + accent ink) · Neutral (`fill` + ink) · Plain.
  Disabled = neutral fill + #A3A3A8 text at full opacity.
- **Confirm (Needs Attention)**: tinted, 36px visual, 44px hit area.
- **Fields**: filled; focus = white + 1px accent border + 4px accent halo (no double outline).
- **Segmented**: track `seg-bg`; selected = white thumb with soft shadow, ink label 600.
- **Underline tabs**: no band; inactive tertiary 600, active ink + accent bar.
- **Bottom bar**: white 80% material, hairline ring, soft lift; active = tinted pill.
- **Menus / dialogs / sheets**: no border, neutral pop shadow, 16px menu radius, backdrop black 28%.
- **Today**: all-day rows in a white card with a 3px event-blue bar; timed list in a white card.
- **Next Actions / Projects**: white with 5% project tint, no border; name and icon carry the colour.
- **Calendar**: event boxes = 7% role tint + 3px bar, no border; all-day pills 13% tint; nav arrows/Today on neutral fill.

## Accessibility
Text ≥ 4.5:1 (tertiary 5.0:1 on white), 44px targets unchanged, focus visible on every control, reduced motion respected
(no new motion added).
