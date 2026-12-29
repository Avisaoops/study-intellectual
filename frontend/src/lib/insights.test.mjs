import test from "node:test";
import assert from "node:assert/strict";
import { range, streak, sum, mastery, percent } from "./insights.ts";
test("weeks start Monday, crossing years", () => {
  assert.equal(range("2026-01-01", "Week")[0], "2025-12-29");
  assert.equal(range("2026-01-01", "Day", -1)[0], "2025-12-31");
});
test("month navigation clamps to first and respects leap years", () => {
  const dates = range("2024-03-31", "Month", -1);
  assert.equal(dates.length, 29);
  assert.equal(dates[28], "2024-02-29");
});
test("streak allows the current unfinished day and stops after a gap", () => {
  const dates = ["2026-02-03", "2026-02-01", "2026-02-02", "2026-02-02"];
  assert.deepEqual(streak(dates, "2026-02-04"), { best: 3, current: 3 });
  assert.equal(streak(dates, "2026-02-05").current, 0);
});
test("aggregate ratios weight responses and preserve no-data states", () => {
  const day = sum({}, []);
  const total = sum(
    {
      a: { ...day, correct: 1, answers: 1, topics: { t1: [1, 1] } },
      b: { ...day, correct: 1, answers: 3, topics: { t1: [1, 3] } },
    },
    ["a", "b"],
  );
  assert.equal(percent(total.correct, total.answers), "50%");
  assert.deepEqual(total.topics.t1, [2, 4]);
  assert.equal(percent(0, 0), "—");
});
test("mastery requires coverage", () => {
  const known = { hits: [1, 1, 1], mistake: false };
  assert.equal(mastery([known]).solid, true);
  assert.equal(mastery([known, { hits: [], mistake: false }]).solid, false);
});
