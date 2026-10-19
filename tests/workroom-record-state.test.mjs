import assert from "node:assert/strict";
import test from "node:test";
import { aiRecordState, executionModeLabel } from "../app/workroom/record-state.mjs";

test("stuck runs read as ended without changing the stored status", () => {
  for (const status of ["running", "review_required"]) assert.equal(aiRecordState(status).label, "사이트 AI 실행 종료");
  assert.equal(aiRecordState("waiting_for_runtime").label, "실행되지 않음");
  assert.equal(aiRecordState("completed").label, "검토 완료");
  assert.equal(aiRecordState("unknown").label, "상태 확인 필요");
});

test("execution modes are labelled", () => {
  assert.equal(executionModeLabel("gemini:2.5-flash"), "Gemini (2.5-flash)");
  assert.equal(executionModeLabel("internal_plan"), "내부 계획 초안");
  assert.equal(executionModeLabel(null), null);
});
