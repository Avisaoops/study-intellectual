"use client";
import { useLanguage } from "@/context/Language";

import Image from "next/image";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useFocusTimer, TimerMode } from "@/context/FocusTimerContext";
import { useFocusSanctuary } from "@/context/FocusSanctuaryContext";

function formatTime(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(
    2,
    "0",
  )}`;
}

const MODE_LABELS: Record<TimerMode, string> = {
  focus: "Focus",
  shortBreak: "Short Break",
  longBreak: "Long Break",
};

export function FloatingFocusTimer() {
  const ui = useLanguage();
  const pathname = usePathname();
  const {
    mode,
    status,
    remainingMs,
    isFloatingHidden,
    start,
    pause,
    setFloatingHidden,
  } = useFocusTimer();
  const { selectedImage, sanctuaryTheme } = useFocusSanctuary();

  // Do not show the floating widget on the dedicated /focus page itself
  if (pathname === "/focus" || status === "idle") {
    return null;
  }

  // If hidden by the user, show a tiny discreet pill to restore it without affecting timer state
  if (isFloatingHidden) {
    return (
      <button
        type="button"
        onClick={() => setFloatingHidden(false)}
        aria-label={ui.tr("Show floating focus timer")}
        className={`fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium shadow-lg backdrop-blur transition hover:scale-[1.02] ${
          sanctuaryTheme === "dark"
            ? "border-stone-700 bg-stone-900/95 text-stone-100"
            : "border-stone-300 bg-[#fbf8f3]/95 text-stone-800"
        }`}
      >
        <span
          className={`h-2 w-2 rounded-full ${
            status === "running"
              ? "bg-emerald-500 animate-pulse"
              : "bg-amber-500"
          }`}
        />
        <span>{ui.num(formatTime(remainingMs))}</span>
        <span className="opacity-70">{ui.tr("· Show Timer")}</span>
      </button>
    );
  }

  return (
    <aside
      aria-label={ui.tr("Floating Focus Timer")}
      className={`fixed bottom-4 right-4 z-50 w-72 sm:w-80 rounded-2xl border p-3.5 shadow-2xl backdrop-blur-md transition-all ${
        sanctuaryTheme === "dark"
          ? "border-stone-700/80 bg-stone-900/95 text-stone-100"
          : "border-stone-300/90 bg-[#fbf8f3]/95 text-stone-900"
      }`}
    >
      <div className="flex items-center gap-3">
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
          className="h-12 w-16 shrink-0 rounded-lg border border-stone-500/20 object-cover"
        />

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              {ui.tr(MODE_LABELS[mode])}
            </span>
            <button
              type="button"
              onClick={() => setFloatingHidden(true)}
              className="text-xs opacity-60 transition hover:opacity-100"
              title={ui.tr("Hide floating timer (timer keeps running)")}
            >
              {ui.tr("Hide")}{" "}
            </button>
          </div>
          <div className="font-mono text-2xl font-bold tracking-tight">
            {ui.num(formatTime(remainingMs))}
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        {status === "running" ? (
          <button
            type="button"
            onClick={pause}
            className="flex-1 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-700"
          >
            {ui.tr("Pause")}{" "}
          </button>
        ) : (
          <button
            type="button"
            onClick={start}
            className="flex-1 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-800"
          >
            {status === "paused" ? ui.tr("Resume") : ui.tr("Start")}
          </button>
        )}

        <Link
          href="/focus"
          className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
            sanctuaryTheme === "dark"
              ? "border-stone-700 bg-stone-800 text-stone-200 hover:bg-stone-700"
              : "border-stone-300 bg-white text-stone-800 hover:bg-stone-100"
          }`}
        >
          {ui.tr("Focus Space")}{" "}
        </Link>
      </div>
    </aside>
  );
}
