"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  ReactNode,
} from "react";
import { apiFetch, getAuthToken } from "@/lib/api";
import type { FocusTodo } from "./FocusSanctuaryContext";

export const themes = ["Botanical", "Dark Academia", "Minimal"];
export type Profile = {
  preferences?: Partial<import("./Language").Preferences>;
  availability?: number[];
  paths: import("@/lib/paths").Path[];
  interests: string[];
  learning_goal: string;
  username: string;
  user_id: number;
  display_name: string;
  university: string;
  major: string;
  semester: number | null;
  preferred_time: string | null;
  goal: number;
  theme: string;
  dark: boolean;
  onboarded: boolean;
  avatar: string;
  tasks: FocusTodo[];
  exams: { name: string; date: string | null; completed?: boolean }[];
};
type Changes = Partial<Omit<Profile, "user_id" | "username">>;
const Account = createContext<{
  profile: Profile | null;
  save: (fields: Changes) => Promise<boolean>;
  pending: boolean;
  loading: boolean;
  error?: string;
  dismiss?: () => void;
}>({ profile: null, save: async () => false, pending: false, loading: true });
export const useAccount = () => useContext(Account);

export function AccountProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>();
  const [error, setError] = useState("");
  const [count, setCount] = useState(0);
  const queue = useRef(Promise.resolve());
  const confirmed = useRef<Profile | null>(null);
  const pending = useRef<Changes[]>([]);
  useEffect(() => {
    let active = true;
    const token = getAuthToken();
    const refresh = () => {
      if (token !== getAuthToken())
        window.location.replace(getAuthToken() ? "/onboarding" : "/login");
    };
    const load = async () => {
      try {
        const data = token ? await apiFetch<Profile>("/auth/workspace/") : null;
        if (active) {
          confirmed.current = data;
          setProfile(data);
        }
      } catch {
        if (active)
          setError(
            "Could not load your account. Check that the Django server is running.",
          );
      }
    };
    void load();
    window.addEventListener("storage", refresh);
    window.addEventListener("study-auth", refresh);
    return () => {
      active = false;
      window.removeEventListener("storage", refresh);
      window.removeEventListener("study-auth", refresh);
    };
  }, []);
  function save(fields: Changes) {
    if (!profile) return Promise.resolve(false);
    const token = getAuthToken();
    pending.current.push(fields);
    setCount((n) => n + 1);
    setProfile((prev) => (prev ? { ...prev, ...fields } : prev));
    let ok = false;
    queue.current = queue.current.then(async () => {
      try {
        if (!token || token !== getAuthToken()) throw new Error();
        confirmed.current = await apiFetch<Profile>("/auth/workspace/", {
          method: "PATCH",
          body: JSON.stringify(fields),
        });
        ok = true;
      } catch {
        setError(
          "A change could not be saved. Check the fields and your connection, then try again.",
        );
      } finally {
        pending.current.shift();
        setProfile(Object.assign({}, confirmed.current, ...pending.current));
        setCount((n) => n - 1);
      }
    });
    return queue.current.then(() => ok);
  }
  // Render the route during validation, but wait for identity before displaying it.
  const loading = profile === undefined;
  return (
    <Account.Provider
      value={{
        profile: profile ?? null,
        save,
        loading,
        error,
        dismiss: () => setError(""),
        pending: count > 0,
      }}
    >
      {children}
    </Account.Provider>
  );
}
