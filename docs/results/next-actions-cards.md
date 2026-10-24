# Next Actions cards — fixed height, sliding titles, drag to reorder (2026-10-24)

Owner request (Home › Next Actions):
1. Remove the due date.
2. Every project card keeps one fixed height whatever it holds. A long task title no longer wraps (which grew the card);
   it stays on one line and slowly slides in from the right.
3. Long-press a task and drag it to a new place; the card height stays fixed even with many tasks.

## Visible changes
- No `Due/Overdue/Planned` text on the card header or task rows (the task meta line is gone).
- Cards are 68px tall (name line + one 32px task row; the 44px check and ⋯ targets reach into the card padding). First shipped at 132px; halved on request. The project name is one line with an ellipsis (full name in the link title).
- Task titles are one line. Only a title that does not fit runs a seamless right-to-left loop (~28px/s, short pause at the
  start, soft edge fade, full title as tooltip). `prefers-reduced-motion` shows a still one-line ellipsis instead.
- More than two tasks scroll inside the card with a bottom fade; the "N more / Show fewer" toggle is removed.
- Hold a task ~0.45s (moving >8px first cancels, so normal scrolling is untouched) to lift it, drag up/down, release to save.
  The page does not scroll while a task is lifted; the list autoscrolls near its edges.
- Home now lists each project's open tasks in saved order (`position`), so the dragged order is what Home shows.

## Backend
No route/schema change. Uses the existing `GET /api/projects/:id/steps` + `POST /api/projects/:id/steps/reorder`
(every step's version checked). Done steps keep their slots; only open tasks move. Version conflicts reload the list.

## Verification
- `pnpm validate:project`, `tsc --noEmit`, `pnpm lint` (0 errors), `pnpm build`, `node --test tests/*.test.mjs` 527/527.
- `tests/next-actions-cards.browser.mjs` (built Worker + isolated D1 + synthetic data, Chrome emulation, CDP touch):
  equal card heights at 360/390/430/1440 dark + 390 light, no dates, one-line titles, marquee runs only on overflow and
  moves, quick swipe does not lift, long press lifts, page does not scroll during drag, new order saved in D1 and kept after
  reload, extra tasks scroll inside the card. Screenshots: `docs/evidence/next-actions-cards/`.
- Not verified on a real device.

## Notes
- Keyboard users reorder on the project page (Move up/down); the Home drag is pointer/touch only.
- Older UX-15/18/19 browser probes that assert the previous two-line titles, task dates and "N more" toggle describe the
  replaced design.
