# Golden time: per-check times in the insights record
Status: Ready for Codex · Owner: Codex (backend) · Requested by: owner 2026-12-07 via Claude

The owner wants the four "premium" insights from the promo canvas to be real. Claude shipped three frontend-only
(핵심 습관, 고비 예측, 습관 유형) from the existing record. The fourth, 골든 타임, needs each check's time.

Scope: add `record.checkTimes` to `GET /api/life/30days/projects/:id/insights?include=record` exactly as specified in
`docs/contracts/thirty-days-insights.md` § "Proposed: per-check times for 골든 타임". Read-only, additive, no schema,
no new route, no auth change. The frontend panel already renders once the field is present.

Done when: route test covers same-day-only filtering, KST minute conversion, owner isolation and omission without
`include=record`; the 골든 타임 panel appears in 패턴 리듬 on the private trial with seeded checks.
