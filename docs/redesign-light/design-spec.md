# Light mode design spec — "Daybreak" (2026-10-25)

The owner asked for a Light mode that is its own bold identity, not a quieter copy of Midnight. Implementation:
`app/components/v2/theme-light.css`, every rule under `html[data-theme="light"]`, loaded after v2.css. Midnight is untouched.

## Concept
Morning light: a soft dawn aurora (peach · lilac · sky · rose) fixed behind frosted white surfaces; an indigo→violet
accent used as a gradient on the few things that matter (main action, current tab, today, selected tab); projects shown
as vivid widget cards in their own colour; confident type; gentle depth and motion.

## Tokens
| Role | Value |
|---|---|
| Page | aurora on `#F6F4FB` (fixed layer; plain `#F6F4FB` with reduced transparency) |
| Surface | white 86% + 1px inner light edge + indigo-tinted soft shadow, radius 22 |
| Ink | `#15142B` · `#45435F` · `#66647F` (5.7:1 on white) |
| Accent | `#4F46E5` (6.3:1), ink `#3B30C4`, soft `#ECEBFE`; gradient `#4F46E5 → #7C3AED → #A855F7` |
| Status | done `#0E8A5F`, danger `#D12E4B` |
| Shadows | card / pop, indigo-tinted; coloured glow only under gradient elements |
| Calendar roles | event `#2F6BF0`, learn `#8B5CF6`, project `#F59E0B` |

## Components
- **Titles**: page title 26/32 (30/36 ≥600px) 800; Home date in an ink→indigo→violet gradient.
- **Section heads**: 19/26 (21/28 ≥600px) 800 with a 28px gradient icon tile in the section's role colour; no rule.
  On phones a section count becomes a subtitle under the title.
- **Buttons**: primary = gradient capsule with glow; tinted = indigo soft; neutral = frosted white with hairline;
  danger = rose gradient; disabled = neutral fill, muted text (never a washed colour).
- **Fields**: white with hairline; focus = indigo ring + 5px halo.
- **Segmented**: translucent track, white thumb, indigo label.
- **Tabs** (project, settings): capsule rail; current tab = gradient capsule.
- **Bottom bar / sidebar**: frosted glass (blur 22px); current item = gradient capsule with glow.
- **Menus / dialogs**: frosted, radius 18 / 28, blurred indigo backdrop.
- **This week**: sunrise hero card (peach → pink → lilac).
- **Today**: frosted cards; all-day with an indigo spine; times in indigo ink.
- **Next Actions / Projects**: widget cards — project-colour gradient (deep end of the colour), soft top-right highlight,
  coloured glow, white text and controls; lift on hover, press on tap.
- **Needs Attention**: gradient unread dot with halo; Confirm as a tinted capsule (44px hit area).
- **Calendar**: today = gradient circle; selected strip day = gradient; event boxes = role gradient wash + 4px bar;
  "Oct." watermark in an indigo→pink gradient.
- **Motion**: Home sections rise in once (0.5s, staggered 60ms). None with reduced motion.

## Accessibility (measured)
White on project widgets: blue 6.4→5.5, green 6.8→5.1, amber 6.1→4.5, violet 7.4→6.4, rose 7.3→6.1 (start→end of
the gradient). Body text ≥ 5.7:1, accent text 6.3:1, tinted button text 8.7:1. 44px targets unchanged; reduced motion
and reduced transparency respected.
