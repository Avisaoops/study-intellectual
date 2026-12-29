import test from "node:test";
import assert from "node:assert/strict";
import { jalali, fromJalali, monthDays } from "./calendar.ts";
import { range } from "./insights.ts";
test("Nowruz, local digits and leap days", () => {
  assert.equal(jalali("2025-03-21"), "1404/01/01");
  assert.equal(fromJalali("۱۴۰۳/۱۲/۳۰"), "2025-03-20");
  assert.equal(fromJalali("1404/12/30"), "");
  assert.equal(monthDays("2025-03-21", -1).length, 30);
  assert.equal(monthDays("2025-03-20", 1)[0], "2025-03-21");
});
test("week start is independent of language", () => {
  assert.equal(range("2026-01-01", "Week", 0, 5)[0], "2025-12-27");
  assert.equal(range("2026-01-01", "Week", 0, 6)[0], "2025-12-28");
});
