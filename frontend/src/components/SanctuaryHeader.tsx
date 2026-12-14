
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  useFocusSanctuary,
  AmbientSoundType,
} from "@/context/FocusSanctuaryContext";

function getGreeting(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function SanctuaryHeader() {
  const {
    sanctuaryTheme,
    setSanctuaryTheme,
    currentQuote,
    cycleQuote,
    ambientSound,
    setAmbientSound,
  } = useFocusSanctuary();

  // Initialize with null to avoid unstable Date during prerender
  const [now, setNow] = useState<Date | null>(null);

  // Initialize and synchronize the clock on the client
  useEffect(() => {
    const updateTime = () => {
      setNow(new Date());
    };

    updateTime();

    // Update every minute because the UI displays minute precision
    const id = window.setInterval(updateTime, 60_000);

    return () => window.clearInterval(id);
  }, []);

  const isDark = sanctuaryTheme === "dark";

  const greeting = now
    ? getGreeting(now.getHours())
    : "Welcome";

  const formattedDate = now
    ? now.toLocaleDateString(undefined, {
        weekday: "long",
        month: "short",
        day: "numeric",
      })
    : "";

  const formattedTime = now
    ? now.toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "--:--";

  return (
    <header
      className={`rounded-3xl border p-6 shadow-sm transition-colors ${
        isDark
          ? "border-stone-800 bg-stone-900/90 text-stone-100"
          : "border-[#e3dccb] bg-[#fffdf8] text-stone-900"
      }`}
    >
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            <span>My Focus Space</span>
            <span>·</span>
            <span>{formattedDate || " "}</span>
            <span>·</span>
            <span className="font-mono">{formattedTime}</span>
          </div>

          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight">
            {greeting}, Scholar
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/"
            className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              isDark
                ? "border-stone-700 bg-stone-800 text-stone-200 hover:bg-stone-700"
                : "border-[#dfd6c3] bg-[#f7f2e7] text-stone-800 hover:bg-[#efe8d8]"
            }`}
          >
            Home (Floating Timer Demo)
          </Link>

          <label className="sr-only" htmlFor="ambient-sound-select">
            Ambient Sound
          </label>

          <select
            id="ambient-sound-select"
            value={ambientSound}
            onChange={(e) =>
              setAmbientSound(e.target.value as AmbientSoundType)
            }
            className={`rounded-xl border px-3 py-2 text-xs font-medium outline-none transition ${
              isDark
                ? "border-stone-700 bg-stone-800 text-stone-200"
                : "border-[#dfd6c3] bg-[#f7f2e7] text-stone-800"
            }`}
          >
            <option value="off">Sound: Off</option>
            <option value="gentle_rain">Sound: Gentle Rain</option>
            <option value="warm_drone">Sound: Warm Study Tone</option>
          </select>

          <button
            type="button"
            onClick={() =>
              setSanctuaryTheme(isDark ? "light" : "dark")
            }
            className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              isDark
                ? "border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
                : "border-[#dfd6c3] bg-[#f7f2e7] text-stone-800 hover:bg-[#efe8d8]"
            }`}
          >
            {isDark ? "Light Sanctuary" : "Dark Sanctuary"}
          </button>
        </div>
      </div>

      <div
        className={`mt-5 flex flex-col justify-between gap-3 rounded-2xl border px-4 py-3 sm:flex-row sm:items-center ${
          isDark
            ? "border-stone-800 bg-stone-950/60 text-stone-300"
            : "border-[#ece5d5] bg-[#f8f4ea] text-stone-700"
        }`}
      >
        <p className="font-serif italic text-sm leading-relaxed">
          “{currentQuote.text}”
          <span className="ml-1 not-italic">
            — {currentQuote.author}
          </span>
        </p>

        <button
          type="button"
          onClick={cycleQuote}
          className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            isDark
              ? "bg-stone-800 text-stone-300 hover:bg-stone-700"
              : "bg-white text-stone-700 hover:bg-stone-100"
          }`}
        >
          New Quote
        </button>
      </div>
    </header>
  );
}
