"use client";
import { useLanguage } from "@/context/Language";

import React, { useEffect, useMemo, useState } from "react";
import { useFocusTimer } from "@/context/FocusTimerContext";
import { useFocusSanctuary } from "@/context/FocusSanctuaryContext";

type DayKey = {
  key: string;
  label: string;
};

function getLast7DaysKeys(): DayKey[] {
  const result: DayKey[] = [];
  const now = new Date();

  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);

    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");

    result.push({
      key: `${year}-${month}-${day}`,
      label: d.toLocaleDateString(undefined, {
        weekday: "short",
      }),
    });
  }

  return result;
}

export function FocusSidebar() {
  const ui = useLanguage();
  const { todayStats, statsByDate } = useFocusTimer();

  const { sanctuaryTheme, todos, addTodo, toggleTodo, deleteTodo } =
    useFocusSanctuary();

  const [newTask, setNewTask] = useState("");
  const [last7Days, setLast7Days] = useState<DayKey[]>([]);

  const isDark = sanctuaryTheme === "dark";

  // Calculate dates only after the component mounts in the browser.
  useEffect(() => {
    const updateDays = () => {
      setLast7Days(getLast7DaysKeys());
    };

    updateDays();

    // Refresh the date list periodically in case the day changes
    // while the page remains open.
    const intervalId = window.setInterval(updateDays, 60_000);

    return () => window.clearInterval(intervalId);
  }, []);

  const weeklySeries = useMemo(() => {
    return last7Days.map((day) => ({
      ...day,
      minutes: statsByDate[day.key]?.focusMinutes || 0,
      sessions: statsByDate[day.key]?.completedSessions || 0,
    }));
  }, [last7Days, statsByDate]);

  const weeklyMinutes = useMemo(
    () => weeklySeries.reduce((acc, item) => acc + item.minutes, 0),
    [weeklySeries],
  );

  const maxMinutes = useMemo(
    () => Math.max(25, ...weeklySeries.map((day) => day.minutes)),
    [weeklySeries],
  );

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();

    if (!newTask.trim()) return;

    addTodo(newTask);
    setNewTask("");
  };

  return (
    <div className="space-y-6">
      {/* Study Statistics & Weekly Chart */}
      <section
        className={`rounded-3xl border p-6 shadow-sm transition-colors ${
          isDark
            ? "border-stone-800 bg-stone-900/90 text-stone-100"
            : "border-[#e3dccb] bg-[#fffdf8] text-stone-900"
        }`}
      >
        <h2 className="font-serif text-lg font-semibold">
          {ui.tr("Study Rhythm")}
        </h2>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div
            className={`rounded-2xl border p-3.5 ${
              isDark
                ? "border-stone-800 bg-stone-950/60"
                : "border-[#ece5d5] bg-[#f8f4ea]"
            }`}
          >
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-70">
              {ui.tr("Today's Focus")}{" "}
            </p>

            <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-400">
              {ui.num(todayStats.focusMinutes)}m
            </p>
          </div>

          <div
            className={`rounded-2xl border p-3.5 ${
              isDark
                ? "border-stone-800 bg-stone-950/60"
                : "border-[#ece5d5] bg-[#f8f4ea]"
            }`}
          >
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-70">
              {ui.tr("Sessions Today")}{" "}
            </p>

            <p className="mt-1 font-mono text-2xl font-bold">
              {todayStats.completedSessions}
            </p>
          </div>
        </div>

        <div className="mt-5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium opacity-75">
              {ui.tr("Last 7 Days")}
            </span>

            <span className="font-mono font-semibold">
              {ui.num(weeklyMinutes)}
              {ui.tr("m total")}{" "}
            </span>
          </div>

          <div className="mt-3 grid h-28 grid-cols-7 items-end gap-2 pt-2">
            {weeklySeries.map((day) => {
              const heightPct = Math.round((day.minutes / maxMinutes) * 100);

              return (
                <div
                  key={day.key}
                  className="flex h-full flex-col items-center justify-end gap-1.5"
                  title={`${ui.day(day.key, { weekday: "narrow" })}: ${day.minutes}m (${day.sessions} sessions)`}
                >
                  <div className="flex w-full flex-1 items-end justify-center">
                    <div
                      className="w-full max-w-[22px] rounded-t-lg bg-emerald-700/85 transition-all"
                      style={{
                        height: `${
                          day.minutes > 0 ? Math.max(12, heightPct) : 4
                        }%`,
                        opacity: day.minutes > 0 ? 1 : 0.2,
                      }}
                    />
                  </div>

                  <span className="text-[11px] opacity-70">
                    {ui.day(day.key, { weekday: "narrow" })}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Compact Study To-Do List */}
      <section
        className={`rounded-3xl border p-6 shadow-sm transition-colors ${
          isDark
            ? "border-stone-800 bg-stone-900/90 text-stone-100"
            : "border-[#e3dccb] bg-[#fffdf8] text-stone-900"
        }`}
      >
        <h2 className="font-serif text-lg font-semibold">
          {ui.tr("Session Intentions")}{" "}
        </h2>

        <p className="mt-0.5 text-xs opacity-70">
          {ui.tr("Keep your active study tasks visible and focused.")}{" "}
        </p>

        <form onSubmit={handleAddTask} className="mt-4 flex gap-2">
          <input
            type="text"
            value={newTask}
            onChange={(e) => setNewTask(e.target.value)}
            placeholder={ui.tr("Add a focus task...")}
            className={`min-w-0 flex-1 rounded-xl border px-3 py-2 text-xs outline-none ${
              isDark
                ? "border-stone-700 bg-stone-950 text-stone-100 placeholder:text-stone-500"
                : "border-[#dfd6c3] bg-white text-stone-900 placeholder:text-stone-400"
            }`}
          />

          <button
            type="submit"
            className="rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800"
          >
            {ui.tr("Add")}{" "}
          </button>
        </form>

        <ul className="mt-4 space-y-2">
          {todos.length === 0 ? (
            <li className="py-4 text-center text-xs opacity-60">
              {ui.tr("No tasks yet. Add one small step to begin.")}{" "}
            </li>
          ) : (
            todos.map((todo) => (
              <li
                key={todo.id}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                  isDark
                    ? "border-stone-800 bg-stone-950/50"
                    : "border-[#efe8d8] bg-[#faf6ed]"
                }`}
              >
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={todo.completed}
                    onChange={() => toggleTodo(todo.id)}
                    className="h-4 w-4 rounded accent-emerald-700"
                  />

                  <span
                    className={`truncate ${
                      todo.completed ? "line-through opacity-50" : ""
                    }`}
                  >
                    {todo.text}
                  </span>
                </label>

                <button
                  type="button"
                  onClick={() => deleteTodo(todo.id)}
                  className="text-[11px] opacity-50 transition hover:text-rose-600 hover:opacity-100"
                  aria-label={`Delete ${todo.text}`}
                >
                  ×
                </button>
              </li>
            ))
          )}
        </ul>
      </section>
    </div>
  );
}
