"use client";

import { useEffect, useSyncExternalStore } from "react";
import { getAuthToken } from "./api";

function subscribe(refresh: () => void) {
  window.addEventListener("storage", refresh);
  window.addEventListener("study-auth", refresh);
  return () => {
    window.removeEventListener("storage", refresh);
    window.removeEventListener("study-auth", refresh);
  };
}

export function useStudyData(load: () => Promise<void>) {
  const token = useSyncExternalStore(subscribe, getAuthToken, () => null);
  useEffect(() => {
    if (token) void load();
  }, [token, load]);
  return Boolean(token);
}
