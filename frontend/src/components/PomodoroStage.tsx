"use client";
import { useLanguage } from "@/context/Language";

import Image from "next/image";

import React, { useState } from "react";
import { useFocusTimer, TimerMode } from "@/context/FocusTimerContext";
import { useFocusSanctuary } from "@/context/FocusSanctuaryContext";

function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(
    2,
    "0",
  )}`;
}

const MODE_META: Record<TimerMode, { label: string; hint: string }> = {
  focus: {
    label: "Deep Focus",
    hint: "Single task. Quiet mind. Steady progress.",
  },
  shortBreak: {
    label: "Short Break",
    hint: "Step back, stretch, and let your brain consolidate.",
  },
  longBreak: {
    label: "Long Break",
    hint: "A longer breather before your next study block.",
  },
};

export function PomodoroStage() {
  const ui = useLanguage();
  const {
    mode,
    durations,
    planned,
    status,
    remainingMs,
    todayStats,
    start,
    pause,
    reset,
    switchMode,
    updateDurations,
  } = useFocusTimer();

  const { selectedImage, imageDisplayMode, sanctuaryTheme } =
    useFocusSanctuary();

  const [showSettings, setShowSettings] = useState(false);
  const [draftFocus, setDraftFocus] = useState(String(durations.focus));
  const [draftShort, setDraftShort] = useState(String(durations.shortBreak));
  const [draftLong, setDraftLong] = useState(String(durations.longBreak));

  function toggleSettings() {
    setDraftFocus(String(durations.focus));
    setDraftShort(String(durations.shortBreak));
    setDraftLong(String(durations.longBreak));
    setShowSettings(!showSettings);
  }

  const isDark = sanctuaryTheme === "dark";
  const totalMs = (planned?.minutes ?? durations[mode]) * 60 * 1000;
  const progressPct =
    totalMs > 0
      ? Math.min(100, Math.max(0, ((totalMs - remainingMs) / totalMs) * 100))
      : 0;

  const handleSaveDurations = (e: React.FormEvent) => {
    e.preventDefault();
    const clampMin = (val: string, fallback: number) => {
      const parsed = Number.parseInt(val, 10);
      if (Number.isNaN(parsed)) return fallback;
      return Math.min(180, Math.max(1, parsed));
    };

    updateDurations({
      focus: clampMin(draftFocus, 25),
      shortBreak: clampMin(draftShort, 5),
      longBreak: clampMin(draftLong, 15),
    });
    setShowSettings(false);
  };

  return (
    <section
      className={`rounded-3xl border p-6 sm:p-8 shadow-sm transition-colors ${
        isDark
          ? "border-stone-800 bg-stone-900/90 text-stone-100"
          : "border-[#e3dccb] bg-[#fffdf8] text-stone-900"
      }`}
    >
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label={ui.tr("Timer Modes")}
          className={`inline-flex rounded-2xl p-1 ${
            isDark ? "bg-stone-950" : "bg-[#f3ede0]"
          }`}
        >
          {(["focus", "shortBreak", "longBreak"] as TimerMode[]).map((m) => {
            const active = mode === m;
            return (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => switchMode(m)}
                className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition ${
                  active
                    ? "bg-emerald-700 text-white shadow-sm"
                    : isDark
                      ? "text-stone-400 hover:text-stone-100"
                      : "text-stone-600 hover:text-stone-900"
                }`}
              >
                {ui.tr(MODE_META[m].label)}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={toggleSettings}
          className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
            isDark
              ? "border-stone-700 bg-stone-800 text-stone-200 hover:bg-stone-700"
              : "border-[#dfd6c3] bg-[#f7f2e7] text-stone-800 hover:bg-[#efe8d8]"
          }`}
        >
          {showSettings ? ui.tr("Close Durations") : ui.tr("Customize Minutes")}
        </button>
      </div>

      {/* Optional Custom Duration Form */}
      {showSettings && (
        <form
          onSubmit={handleSaveDurations}
          className={`mt-5 grid grid-cols-1 gap-4 rounded-2xl border p-4 sm:grid-cols-4 sm:items-end ${
            isDark
              ? "border-stone-800 bg-stone-950/70"
              : "border-[#e6decb] bg-[#faf6ed]"
          }`}
        >
          <div>
            <label
              htmlFor="timer0"
              className="block text-xs font-semibold opacity-80"
            >
              {ui.tr("Focus (min)")}{" "}
            </label>
            <input
              id="timer0"
              type="number"
              min={1}
              max={180}
              value={draftFocus}
              onChange={(e) => setDraftFocus(e.target.value)}
              className={`mt-1 w-full rounded-xl border px-3 py-2 text-sm ${
                isDark
                  ? "border-stone-700 bg-stone-900 text-stone-100"
                  : "border-[#d8ceba] bg-white text-stone-900"
              }`}
            />
          </div>
          <div>
            <label
              htmlFor="timer1"
              className="block text-xs font-semibold opacity-80"
            >
              {ui.tr("Short Break (min)")}{" "}
            </label>
            <input
              id="timer1"
              type="number"
              min={1}
              max={180}
              value={draftShort}
              onChange={(e) => setDraftShort(e.target.value)}
              className={`mt-1 w-full rounded-xl border px-3 py-2 text-sm ${
                isDark
                  ? "border-stone-700 bg-stone-900 text-stone-100"
                  : "border-[#d8ceba] bg-white text-stone-900"
              }`}
            />
          </div>
          <div>
            <label
              htmlFor="timer2"
              className="block text-xs font-semibold opacity-80"
            >
              {ui.tr("Long Break (min)")}{" "}
            </label>
            <input
              id="timer2"
              type="number"
              min={1}
              max={180}
              value={draftLong}
              onChange={(e) => setDraftLong(e.target.value)}
              className={`mt-1 w-full rounded-xl border px-3 py-2 text-sm ${
                isDark
                  ? "border-stone-700 bg-stone-900 text-stone-100"
                  : "border-[#d8ceba] bg-white text-stone-900"
              }`}
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800"
          >
            {ui.tr("Save Minutes")}{" "}
          </button>
        </form>
      )}

      {/* Main Countdown + Selected Motivation Card */}
      <div className="mt-8 grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
        <div className="flex flex-col items-center text-center lg:col-span-7">
          <p className="text-xs font-semibold uppercase tracking-widest text-amber-700 dark:text-amber-400">
            {planned?.title ?? ui.tr(MODE_META[mode].hint)}
          </p>

          <div className="mt-4 font-mono text-6xl sm:text-7xl font-bold tracking-tight">
            {ui.num(formatClock(remainingMs))}
          </div>

          {/* Progress Bar */}
          <div
            className={`mt-5 h-2 w-full max-w-md overflow-hidden rounded-full ${
              isDark ? "bg-stone-800" : "bg-[#ece5d5]"
            }`}
          >
            <div
              className="h-full rounded-full bg-emerald-700 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Primary Controls */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            {status === "running" ? (
              <button
                type="button"
                onClick={pause}
                className="rounded-2xl bg-amber-600 px-8 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-700"
              >
                {ui.tr("Pause Session")}{" "}
              </button>
            ) : (
              <button
                type="button"
                onClick={start}
                className="rounded-2xl bg-emerald-700 px-8 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800"
              >
                {status === "paused"
                  ? ui.tr("Resume Session")
                  : ui.tr("Start Focus")}
              </button>
            )}

            <button
              type="button"
              onClick={reset}
              className={`rounded-2xl border px-5 py-3 text-sm font-semibold transition ${
                isDark
                  ? "border-stone-700 bg-stone-800 text-stone-200 hover:bg-stone-700"
                  : "border-[#dfd6c3] bg-[#f7f2e7] text-stone-800 hover:bg-[#efe8d8]"
              }`}
            >
              {ui.tr("Reset")}{" "}
            </button>
          </div>

          <p className="mt-5 text-xs opacity-75">
            {ui.tr("Completed today:")}{" "}
            <strong className="font-semibold">
              {todayStats.completedSessions}
            </strong>{" "}
            {ui.tr("sessions (")}
            {ui.num(todayStats.focusMinutes)}{" "}
            {ui.tr(
              "focus mins) · Timer stays live when you leave this page.",
            )}{" "}
          </p>
        </div>

        {/* Selected Motivational Image Preview */}
        {imageDisplayMode === "card" && (
          <div className="lg:col-span-5">
            <div
              className={`overflow-hidden rounded-2xl border ${
                isDark
                  ? "border-stone-800 bg-stone-950/60"
                  : "border-[#e6decb] bg-[#f9f5ec]"
              }`}
            >
              <Image
                unoptimized
                width={800}
                height={500}
                src={selectedImage.imageUrl}
                alt={
                  selectedImage.isCustom
                    ? selectedImage.title
                    : ui.tr(selectedImage.title)
                }
                className="aspect-[16/10] w-full object-cover"
              />
              <div className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    {ui.tr(selectedImage.category)}
                  </span>
                  <span className="text-[11px] opacity-60">
                    {ui.tr("Active Visual")}
                  </span>
                </div>
                <h2 className="mt-1 font-serif text-base font-semibold">
                  {selectedImage.isCustom
                    ? selectedImage.title
                    : ui.tr(selectedImage.title)}
                </h2>
                <p className="mt-0.5 text-xs opacity-75">
                  {selectedImage.isCustom
                    ? selectedImage.caption
                    : ui.tr(selectedImage.caption)}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
