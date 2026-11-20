import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { splitStoredSummary } from "../app/components/v2/library/stored-summary.mjs";

// Shape written by lib/gmail/import-store.mjs for a diary-section lesson (reported on Day 48, 2026-11-12).
const provenance = JSON.stringify({ version: 1, sourceKind: "morning_diary_lam_section", sourceBodyHash: "7a2e", relationKind: "original", relatedLibraryId: null,
  relatedGmailMessageId: null, relationCandidateMessageId: null, duplicateContent: false, sourceMessageId: "m1", sourceThreadId: "t1",
  sectionKey: "day-48-2026-11-12-carbon", sourceHeading: "D · Lam FPE 스터디 — Day 48", sourceAttachmentId: null, sourceSlide: null,
  completeness: "inline_section", receivedAt: 1, lessonDate: "2026-11-12", dayNumber: 48 });

test("diary-section provenance in summary is not shown as text; day and date are kept as labels", () => {
  assert.deepEqual(splitStoredSummary(provenance), { text: null, provenance: { lessonDate: "2026-11-12", dayNumber: 48, sourceHeading: "D · Lam FPE 스터디 — Day 48" } });
});

test("ordinary summaries are unchanged, including JSON-looking text a person typed", () => {
  for (const s of ["CVD 요약", '{"note":"my own JSON"}', '{"version":1,"sourceKind":"other"}', "{not json", "[1,2]"]) assert.deepEqual(splitStoredSummary(s), { text: s, provenance: null });
  for (const s of [null, undefined, "", "   "]) assert.deepEqual(splitStoredSummary(s), { text: null, provenance: null });
});

test("bad facts in the provenance record are dropped, not guessed", () => {
  const meta = JSON.stringify({ version: 1, sourceKind: "morning_diary_lam_section", lessonDate: "11/12", dayNumber: "48" });
  assert.deepEqual(splitStoredSummary(meta).provenance, { lessonDate: null, dayNumber: null, sourceHeading: null });
});

test("library detail renders the split summary, never item.summary directly", () => {
  const src = readFileSync(new URL("../app/components/v2/library/library-detail.tsx", import.meta.url), "utf8");
  assert.match(src, /splitStoredSummary\(item\.summary\)/);
  assert.doesNotMatch(src, /\{item\.summary\}/);
});
