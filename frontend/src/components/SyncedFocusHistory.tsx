"use client";
import { useLanguage } from "@/context/Language";

import { useStudyData } from "@/lib/useStudyData";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import { focusApi, FocusSessionDTO } from "@/lib/api";

export function SyncedFocusHistory() {
  const ui = useLanguage();
  const [sessions, setSessions] = useState<FocusSessionDTO[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await focusApi.list();
      setSessions(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load focus sessions",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const hasToken = useStudyData(loadSessions);

  const focusOnlySessions = sessions.filter((s) => s.mode === "focus");
  const totalFocusMinutes = focusOnlySessions.reduce(
    (sum, s) => sum + s.duration_minutes,
    0,
  );

  return (
    <section className="space-y-4 rounded-xl border border-stone-200 bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-stone-900">
            {ui.tr("Synced Study Log")}{" "}
          </h2>
          <p className="text-xs text-stone-500">
            {ui.tr("Completed sessions saved to your account")}{" "}
          </p>
        </div>

        {hasToken && (
          <button
            type="button"
            onClick={() => void loadSessions()}
            disabled={loading}
            className="rounded-lg border border-stone-300 px-2.5 py-1 text-xs hover:bg-stone-100 disabled:opacity-50"
          >
            {loading ? ui.tr("Refreshing...") : ui.tr("Refresh")}
          </button>
        )}
      </div>

      {!hasToken ? (
        <div className="rounded-lg bg-[#FAF7F2] p-3 text-xs text-stone-600">
          <Link
            href="/courses"
            className="font-medium text-[#2F4F3E] underline"
          >
            {ui.tr("Sign in with your API token")}{" "}
          </Link>{" "}
          {ui.tr("to sync completed Pomodoro sessions across devices.")}{" "}
        </div>
      ) : error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-[#FAF7F2] p-3">
              <div className="text-xs text-stone-500">
                {ui.tr("Completed Sessions")}
              </div>
              <div className="mt-1 text-xl font-semibold text-[#2F4F3E]">
                {ui.num(focusOnlySessions.length)}
              </div>
            </div>
            <div className="rounded-lg bg-[#FAF7F2] p-3">
              <div className="text-xs text-stone-500">
                {ui.tr("Total Focus Time")}
              </div>
              <div className="mt-1 text-xl font-semibold text-[#2F4F3E]">
                {ui.num(totalFocusMinutes)} {ui.tr("min")}{" "}
              </div>
            </div>
          </div>

          {sessions.length === 0 ? (
            <p className="text-xs text-stone-500">
              {ui.tr(
                "No synced sessions yet. Finish a Pomodoro block to log your first session.",
              )}{" "}
            </p>
          ) : (
            <ul className="max-h-64 space-y-2 overflow-y-auto pt-1 text-xs">
              {sessions.slice(0, 10).map((session) => (
                <li
                  key={session.id}
                  className="flex items-center justify-between rounded-lg border border-stone-200 px-3 py-2"
                >
                  <div>
                    <div className="font-medium text-stone-800">
                      {session.label || ui.tr("Focus Session")}
                    </div>
                    <div className="text-[11px] text-stone-500">
                      {ui.stamp(new Date(session.completed_at))}
                    </div>
                  </div>
                  <span className="rounded-full bg-[#2F4F3E]/10 px-2.5 py-0.5 font-medium text-[#2F4F3E]">
                    {ui.num(session.duration_minutes)}m
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
