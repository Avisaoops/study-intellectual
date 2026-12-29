import test from "node:test";
import assert from "node:assert/strict";
import { schedule, shift } from "./planner.ts";
const today = "2030-12-30";
const task = (id, extra = {}) => ({
  id,
  text: id,
  minutes: 30,
  completed: false,
  ...extra,
});
const plan = (tasks, extra = {}) =>
  schedule({ goal: 30, paths: [], tasks, ...extra }, today);
test("reserves practice and skips unavailable days across years", () => {
  const { blocks } = plan([task("a")], {
    availability: [30, 0, 30, 30, 0, 0, 0],
    paths: [{ id: "p", sessions: [{ date: today, minutes: 30 }] }],
  });
  assert.equal(blocks[1].date, "2031-01-01");
});
test("deadline before priority, then high first", () => {
  const { blocks } = plan([
    task("b"),
    task("a", { deadline: today }),
    task("c", { priority: "High" }),
  ]);
  assert.deepEqual(
    blocks.map((b) => b.id),
    ["a", "c", "b"],
  );
});
test("missed work moves, completed work stays, future starts respected", () => {
  const { blocks } = plan([
    task("a", { earliest: shift(today, -1) }),
    task("b", { completed: true, finished: shift(today, -2) }),
    task("c", { earliest: shift(today, 5) }),
  ]);
  assert.deepEqual(
    blocks.map((b) => b.date),
    [shift(today, -2), today, shift(today, 5)],
  );
});
test("balances flexible work and exposes overload", () => {
  const p = plan([task("a"), task("b")], { goal: 60 });
  assert.equal(p.used(today), 30);
  assert.equal(p.used(shift(today, 1)), 30);
  assert.equal(plan([task("big", { minutes: 90 })]).used(today), 90);
});
test("path deadline and missed practice", () => {
  const p = plan([task("b"), task("a", { path: "p" })], {
    paths: [
      {
        id: "p",
        deadline: today,
        sessions: [
          { id: "old", date: shift(today, -3), minutes: 30, completed: false },
        ],
      },
    ],
  });
  assert.deepEqual(
    p.blocks.map((b) => b.id),
    ["pold", "a", "b"],
  );
  assert.equal(p.blocks[1].due, today);
});
test("undated history does not consume today's capacity", () => {
  const result = plan([task("old", {completed:true}), task("new")]);
  assert.equal(result.blocks[0].id, "new");
  assert.equal(result.used(today), 30);
});
test("late practice counts on the actual completion day", () => {
  const sessions = [{id:"review", date:shift(today,-1), finished:today, completed:true, minutes:30}];
  const result = plan([task("next")], {paths:[{id:"p", sessions}]});
  assert.equal(result.used(today), 30);
  assert.equal(result.blocks[1].date, shift(today,1));
});
