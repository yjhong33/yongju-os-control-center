import assert from "node:assert/strict";
import test from "node:test";
import { buildLessonIndex, parseLessonBody, parseLessonTitle } from "../lib/lam/lesson-parse.mjs";

test("lesson subject: lesson date, Day, topic and 보강 relation", () => {
  assert.deepEqual(parseLessonTitle("[용주 Lam 데일리 스터디] 2026-10-02 | Day 8 | 온도와 반응속도·막질"), { lessonDate: "2026-10-02", day: 8, topic: "온도와 반응속도·막질", relation: "original" });
  assert.equal(parseLessonTitle("[용주 Lam 데일리 스터디 보강] 2026-10-01 | Day 7 | 1주차 누적 복습").relation, "supplement");
  assert.deepEqual(parseLessonTitle("[용주 Lam 스터디] 2026-09-26 | Day 1 증착 장비와 가스 이동"), { lessonDate: "2026-09-26", day: 1, topic: "증착 장비와 가스 이동", relation: "original" });
  assert.deepEqual(parseLessonTitle("메모 없는 자료"), { lessonDate: null, day: null, topic: null, relation: "original" });
});

test("body sections: lesson, quiz and provided answers stay separate; JSON footer becomes metadata", () => {
  const body = [" LAM FPE ONBOARDING · DAY 8", "# 온도와 반응속도·막질", "## 0. 오늘의 목표와 시간", "목표 문장", "## 8. 퀴즈", "1. 문제 하나", "## 9. 선택 심화", "링크", "## 정답·해설", "* 객관식: 1-A", "## 11. 피드백", "이해도", "", '{"day":8,"topic":"온도","next_topic":"압력"}'].join("\n");
  const parsed = parseLessonBody(body);
  assert.equal(parsed.structured, true);
  assert.deepEqual(parsed.sections.map(s => s.kind), ["lesson", "lesson", "quiz", "resources", "answers", "feedback"]);
  assert.equal(parsed.sections.find(s => s.kind === "answers").text, "* 객관식: 1-A");
  assert.equal(parsed.meta.day, 8);
  assert.ok(!parsed.sections.some(s => s.text.includes('"day"')));
});

test("unstructured text is kept whole as the original, never split into invented answers", () => {
  const parsed = parseLessonBody("그냥 붙여 넣은 원문\n두 번째 줄");
  assert.equal(parsed.structured, false);
  assert.deepEqual(parsed.sections, [{ heading: null, kind: "lesson", text: "그냥 붙여 넣은 원문\n두 번째 줄" }]);
});

test("lessons and records join by explicit Day only; same-Day 원본·보강 are both kept", () => {
  const index = buildLessonIndex([
    { id: "a", title: "[용주 Lam 데일리 스터디] 2026-10-02 | Day 6 | 비교", receivedOn: "2026-10-01" },
    { id: "b", title: "[용주 Lam 데일리 스터디 보강] 2026-09-30 | Day 6 | 비교", receivedOn: "2026-10-01" },
    { id: "c", title: "Day 없음", receivedOn: "2026-10-03" },
  ], [{ id: "r", dayNumber: 6, topic: "아무 제목" }, { id: "s", dayNumber: 9, topic: "비교" }]);
  assert.equal(index.length, 3);
  assert.deepEqual(index[0].siblings.map(s => [s.id, s.relation]), [["b", "supplement"]]);
  assert.deepEqual(index[0].records.map(r => r.id), ["r"]);
  assert.equal(index[0].date, "2026-10-02", "lesson date written in the mail, not the arrival date");
  assert.deepEqual(index[2].records, []);
});
