
"use client";

import {useAccount} from "@/context/Account";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

export type TimerMode = "focus" | "shortBreak" | "longBreak";
export type TimerStatus = "idle" | "running" | "paused";

export interface TimerDurations {
  focus: number;
  shortBreak: number;
  longBreak: number;
}

export interface DailyStats {
  date: string;
  focusMinutes: number;
  completedSessions: number;
}

type Planned = { title:string; minutes:number };
interface PersistedTimerState {
  planned?:Planned;
  mode: TimerMode;
  durations: TimerDurations;
  status: TimerStatus;
  remainingMsWhenPaused: number;
  targetEndTimestamp: number | null;
  isFloatingHidden: boolean;
  statsByDate: Record<string, DailyStats>;
}

interface FocusTimerContextValue {
  planned?:Planned;
  startPlanned:(block:Planned)=>void;
  mode: TimerMode;
  durations: TimerDurations;
  status: TimerStatus;
  remainingMs: number;
  isFloatingHidden: boolean;
  todayStats: DailyStats;
  statsByDate: Record<string, DailyStats>;
  start: () => void;
  pause: () => void;
  reset: () => void;
  switchMode: (newMode: TimerMode) => void;
  updateDurations: (newDurations: TimerDurations) => void;
  setFloatingHidden: (hidden: boolean) => void;
}

const STORAGE_KEY = "study_intellectual_focus_timer_v1";

const DEFAULT_DURATIONS: TimerDurations = {
  focus: 25,
  shortBreak: 5,
  longBreak: 15,
};

function getTodayKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function playGentleChime() {
  if (typeof window === "undefined") return;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {
        webkitAudioContext: typeof AudioContext;
      }).webkitAudioContext;

    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(528, ctx.currentTime);

    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.15,
      ctx.currentTime + 0.05
    );
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      ctx.currentTime + 1.2
    );

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 1.25);
  } catch {
    // Ignore audio errors if browser blocks autoplay
  }
}

const FocusTimerContext = createContext<
  FocusTimerContextValue | undefined
>(undefined);

export function FocusTimerProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isHydrated, setIsHydrated] = useState(false);

  const {profile,loading}=useAccount();
  const storageKey=STORAGE_KEY+(profile?":"+profile.user_id:"");
  const [todayKey, setTodayKey] = useState("");

  const [mode, setMode] = useState<TimerMode>("focus");

  const [durations, setDurations] =
    useState<TimerDurations>(DEFAULT_DURATIONS);

  const [planned,setPlanned]=useState<Planned>();
  const [status, setStatus] = useState<TimerStatus>("idle");

  const [remainingMs, setRemainingMs] = useState<number>(
    DEFAULT_DURATIONS.focus * 60 * 1000
  );

  const [targetEndTimestamp, setTargetEndTimestamp] =
    useState<number | null>(null);

  const [isFloatingHidden, setIsFloatingHidden] =
    useState<boolean>(false);

  const [statsByDate, setStatsByDate] = useState<
    Record<string, DailyStats>
  >({});

  // Prevent duplicate completion triggers
  const completedEndTimestampRef = useRef<number | null>(null);

  // 1. Initialize today's date after client mount
  useEffect(() => {
    const updateTodayKey = () => {
      setTodayKey(getTodayKey());
    };

    updateTodayKey();

    // Synchronize date if the day changes
    const intervalId = window.setInterval(updateTodayKey, 60_000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, []);

  // 2. Handle expired timer sessions
  const handleSessionExpired = useCallback(
    (
      expiredMode: TimerMode,
      currentDurations: TimerDurations,
      endTs: number | null,
      block?:Planned
    ) => {
      if (
        endTs &&
        completedEndTimestampRef.current === endTs
      ) {
        return;
      }

      completedEndTimestampRef.current = endTs;

      playGentleChime();

      if (expiredMode === "focus") {
        const today = getTodayKey();
        const addedMinutes = block?.minutes ?? currentDurations.focus;
        void syncCompletedSessionToBackend("focus", addedMinutes);

        setStatsByDate((prev) => {
          const existing = prev[today] || {
            date: today,
            focusMinutes: 0,
            completedSessions: 0,
          };

          return {
            ...prev,
            [today]: {
              date: today,
              focusMinutes:
                existing.focusMinutes + addedMinutes,
              completedSessions:
                existing.completedSessions + 1,
            },
          };
        });
      }

      setPlanned(undefined);
      setStatus("idle");
      setTargetEndTimestamp(null);

      setRemainingMs(
        currentDurations[expiredMode] * 60 * 1000
      );
    },
    []
  );

  // 3. Hydrate from localStorage on client mount
  useEffect(() => {
    if (loading) return;
    const restore = window.requestAnimationFrame(() => {
      try {
        const raw = window.localStorage.getItem(storageKey);

        if (raw) {
          const saved: PersistedTimerState = JSON.parse(raw);

          const loadedDurations =
            saved.durations || DEFAULT_DURATIONS;

          const loadedMode = saved.mode || "focus";

          setPlanned(saved.planned);
          setDurations(loadedDurations);
          setMode(loadedMode);

          setIsFloatingHidden(
            Boolean(saved.isFloatingHidden)
          );

          setStatsByDate(saved.statsByDate || {});

          if (
            saved.status === "running" &&
            saved.targetEndTimestamp
          ) {
            const diff =
              saved.targetEndTimestamp - Date.now();

            if (diff <= 0) {
              handleSessionExpired(
                loadedMode,
                loadedDurations,
                saved.targetEndTimestamp, saved.planned
              );
            } else {
              setStatus("running");
              setTargetEndTimestamp(
                saved.targetEndTimestamp
              );
              setRemainingMs(diff);
            }
          } else {
            setStatus(saved.status || "idle");
            setTargetEndTimestamp(null);

            setRemainingMs(
              typeof saved.remainingMsWhenPaused === "number"
                ? saved.remainingMsWhenPaused
                : loadedDurations[loadedMode] * 60 * 1000
            );
          }
        }
      } catch {
        // Fallback to default state if storage is malformed
      } finally {
        setIsHydrated(true);
      }
    });
    return () => window.cancelAnimationFrame(restore);
  }, [handleSessionExpired, storageKey, loading]);

  // 4. Persist state to localStorage
  useEffect(() => {
    if (!isHydrated) return;

    const snapshot: PersistedTimerState = {
      planned,
      mode,
      durations,
      status,
      remainingMsWhenPaused: remainingMs,
      targetEndTimestamp,
      isFloatingHidden,
      statsByDate,
    };

    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify(snapshot)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [
    isHydrated, storageKey, planned,
    mode,
    durations,
    status,
    remainingMs,
    targetEndTimestamp,
    isFloatingHidden,
    statsByDate,
  ]);

  // 5. Wall-clock countdown and visibility synchronization
  useEffect(() => {
    if (status !== "running" || !targetEndTimestamp) {
      return;
    }

    const syncClock = () => {
      const diff = targetEndTimestamp - Date.now();

      if (diff <= 0) {
        handleSessionExpired(
          mode,
          durations,
          targetEndTimestamp, planned
        );
      } else {
        setRemainingMs(diff);
      }
    };

    syncClock();

    const intervalId = window.setInterval(
      syncClock,
      250
    );

    document.addEventListener(
      "visibilitychange",
      syncClock
    );

    return () => {
      window.clearInterval(intervalId);

      document.removeEventListener(
        "visibilitychange",
        syncClock
      );
    };
  }, [
    status,
    targetEndTimestamp,
    mode,
    durations,
    planned, handleSessionExpired,
  ]);

  // 6. Start timer
  const start = useCallback(() => {
    if (status === "running") return;

    const baseMs =
      remainingMs > 0
        ? remainingMs
        : durations[mode] * 60 * 1000;

    const endTs = Date.now() + baseMs;

    completedEndTimestampRef.current = null;

    setRemainingMs(baseMs);
    setTargetEndTimestamp(endTs);
    setStatus("running");
  }, [status, remainingMs, durations, mode]);

  // 7. Pause timer
  const pause = useCallback(() => {
    if (status !== "running") return;

    const diff = targetEndTimestamp
      ? Math.max(
          0,
          targetEndTimestamp - Date.now()
        )
      : remainingMs;

    setRemainingMs(diff);
    setTargetEndTimestamp(null);
    setStatus("paused");
  }, [
    status,
    targetEndTimestamp,
    remainingMs,
  ]);

  // 8. Reset timer
  const reset = useCallback(() => {
    setPlanned(undefined);
    setStatus("idle");
    setTargetEndTimestamp(null);

    setRemainingMs(
      durations[mode] * 60 * 1000
    );
  }, [durations, mode]);

  // 9. Switch timer mode
  const switchMode = useCallback(
    (newMode: TimerMode) => {
      setPlanned(undefined);
      setStatus("idle");
      setTargetEndTimestamp(null);
      setMode(newMode);

      setRemainingMs(
        durations[newMode] * 60 * 1000
      );
    },
    [durations]
  );

  // 10. Update timer durations
  const updateDurations = useCallback(
    (newDurations: TimerDurations) => {
      setDurations(newDurations);

      if (status === "idle") {
        setRemainingMs(
          newDurations[mode] * 60 * 1000
        );
      }
    },
    [status, mode]
  );

  // 11. Today's statistics
  const todayStats: DailyStats = {
    date: todayKey,
    focusMinutes: todayKey
      ? statsByDate[todayKey]?.focusMinutes || 0
      : 0,
    completedSessions: todayKey
      ? statsByDate[todayKey]?.completedSessions || 0
      : 0,
  };

  return (
    <FocusTimerContext.Provider
      value={{
        planned,
        startPlanned(block) {
          if(status!=="idle") return;
          const ms=block.minutes*60000;
          completedEndTimestampRef.current=null;
          setMode("focus");
          setPlanned(block);
          setRemainingMs(ms);
          setTargetEndTimestamp(Date.now()+ms);
          setStatus("running");
          setIsFloatingHidden(false);
        },
        mode,
        durations,
        status,
        remainingMs,
        isFloatingHidden,
        todayStats,
        statsByDate,
        start,
        pause,
        reset,
        switchMode,
        updateDurations,
        setFloatingHidden: setIsFloatingHidden,
      }}
    >
      {children}
    </FocusTimerContext.Provider>
  );
}

export function useFocusTimer() {
  const context = useContext(FocusTimerContext);

  if (!context) {
    throw new Error(
      "useFocusTimer must be used within a FocusTimerProvider"
    );
  }

  return context;
}

import { focusApi, getAuthToken } from "@/lib/api";

async function syncCompletedSessionToBackend(
  mode: "focus" | "short_break" | "long_break",
  durationMinutes: number,
  label = ""
) {
  if (!getAuthToken()) return;

  try {
    await focusApi.create({
      mode,
      duration_minutes: durationMinutes,
      label,
    });
  } catch (err) {
    // Keep localStorage stats intact even if offline or token expired
    console.warn("Focus session backend sync skipped:", err);
  }
}
