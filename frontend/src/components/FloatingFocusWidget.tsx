"use client";
import { useLanguage } from "@/context/Language";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useFocusTimer } from "@/context/FocusTimerContext";

function formatTime(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function FloatingFocusWidget() {
  const ui = useLanguage();
  const pathname = usePathname();
  const timer = useFocusTimer();

  if (pathname === "/focus") return null;

  // Map to your FocusTimerContextValue field names if different:
  // e.g., timer.secondsRemaining / timer.timeLeft and timer.running / timer.isActive
  const secondsLeft =
    (
      timer as unknown as {
        secondsLeft?: number;
        secondsRemaining?: number;
        timeLeft?: number;
      }
    ).secondsRemaining ??
    (timer as unknown as { secondsLeft?: number; timeLeft?: number })
      .timeLeft ??
    (timer as unknown as { secondsLeft?: number }).secondsLeft ??
    0;

  const isRunning = Boolean(
    (
      timer as unknown as {
        isRunning?: boolean;
        running?: boolean;
        isActive?: boolean;
      }
    ).running ??
    (timer as unknown as { isRunning?: boolean; isActive?: boolean })
      .isActive ??
    (timer as unknown as { isRunning?: boolean }).isRunning,
  );

  const mode = String(timer.mode ?? "focus");
  const modeLabel =
    mode === "focus"
      ? ui.tr("Focus")
      : mode === "shortBreak" || mode === "short_break"
        ? ui.tr("Short Break")
        : ui.tr("Long Break");

  const handleToggle = () => {
    const anyTimer = timer as unknown as {
      start?: () => void;
      pause?: () => void;
      toggle?: () => void;
    };
    if (typeof anyTimer.toggle === "function") {
      anyTimer.toggle();
    } else if (isRunning && typeof anyTimer.pause === "function") {
      anyTimer.pause();
    } else if (!isRunning && typeof anyTimer.start === "function") {
      anyTimer.start();
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-full border border-stone-300 bg-[#FAF7F2]/95 px-4 py-2 text-sm shadow-md backdrop-blur">
      <Link
        href="/focus"
        className="font-medium text-[#2F4F3E] hover:underline"
      >
        {modeLabel}
      </Link>

      <span className="font-mono text-base font-semibold tabular-nums text-stone-900">
        {formatTime(secondsLeft)}
      </span>

      <button
        type="button"
        onClick={handleToggle}
        className="rounded-full bg-[#2F4F3E] px-3 py-1 text-xs font-medium text-white hover:opacity-90"
      >
        {isRunning ? ui.tr("Pause") : ui.tr("Start")}
      </button>
    </div>
  );
}
