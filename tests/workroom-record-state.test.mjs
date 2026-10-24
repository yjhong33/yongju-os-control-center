import assert from "node:assert/strict";
import test from "node:test";
import { aiRecordState, executionModeLabel } from "../app/workroom/record-state.mjs";

test("stuck runs read as ended without changing the stored status", () => {
  for (const status of ["running", "review_required"]) assert.equal(aiRecordState(status).label, "Site AI retired");
  assert.equal(aiRecordState("waiting_for_runtime").label, "Not run");
  assert.equal(aiRecordState("completed").label, "Reviewed");
  assert.equal(aiRecordState("unknown").label, "Status unknown");
});

test("execution modes are labelled", () => {
  assert.equal(executionModeLabel("gemini:2.5-flash"), "Gemini (2.5-flash)");
  assert.equal(executionModeLabel("internal_plan"), "Internal plan draft");
  assert.equal(executionModeLabel(null), null);
});
