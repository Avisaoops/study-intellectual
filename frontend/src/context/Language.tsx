"use client";
import {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  useMemo,
  type ReactNode,
  type ComponentProps,
} from "react";
import { useAccount } from "./Account";
import fa from "@/lib/fa.json";
import { jalali, fromJalali, persianDigits } from "@/lib/calendar";
export type Preferences = {
  language: "en" | "fa";
  calendar: "gregory" | "persian";
  firstDay: number;
  clock: "12" | "24";
  dateStyle: "short" | "medium" | "long";
  size: number;
  contrast: boolean;
  motion: boolean;
  quote: string;
  hidden: string[];
};
const defaults: Preferences = {
  language: "en",
  calendar: "gregory",
  firstDay: 0,
  clock: "24",
  dateStyle: "medium",
  size: 100,
  contrast: false,
  motion: false,
  quote: "",
  hidden: [],
};
const dictionary: Record<string, string> = fa;
function format(p: Preferences) {
  const rtl = p.language === "fa";
  const locale = rtl ? "fa-IR" : "en-US";
  const num = (n: number | string) =>
    rtl ? persianDigits(String(n)) : String(n);
  function tr(text: string) {
    if (!rtl) return text;
    const key = text.trim().replace(/\s+/g, " ");
    return Object.hasOwn(dictionary, key)
      ? text.replace(text.trim(), dictionary[key])
      : text;
  }
  function day(
    key: string | null | undefined,
    options: Intl.DateTimeFormatOptions = { dateStyle: p.dateStyle },
  ) {
    if (!key) return "";
    return new Intl.DateTimeFormat(locale, {
      calendar: p.calendar,
      timeZone: "UTC",
      ...options,
    }).format(new Date(key + "T12:00Z"));
  }
  function time(text: string) {
    const [h, m] = text.slice(0, 5).split(":").map(Number);
    return (
      new Intl.DateTimeFormat(locale, {
        hour: "2-digit",
        minute: "2-digit",
        hour12: p.clock === "12",
        timeZone: "UTC",
      }).format(Date.UTC(2020, 0, 1, h, m)) +
      (text.includes("+1d") ? " " + tr("+1d") : "")
    );
  }
  const stamp = (date: Date, withTime = true) =>
    day(date.toLocaleDateString("sv-SE")) +
    (withTime ? " · " + time(date.toTimeString()) : "");
  return {
    p,
    rtl,
    tr,
    num,
    day,
    time,
    stamp,
    visible: (key: string) => !p.hidden.includes(key),
  };
}
const Context = createContext({
  ...format(defaults),
  change: (_patch: Partial<Preferences>) => {
    void _patch;
  },
});
export const useLanguage = () => useContext(Context);
export function LanguageProvider({ children }: { children: ReactNode }) {
  const { profile, save, loading, error, dismiss } = useAccount();
  const [guest, setGuest] = useState<"en" | "fa">("en");
  useLayoutEffect(() => {
    const id = requestAnimationFrame(() =>
      setGuest(localStorage.getItem("grove-language") === "fa" ? "fa" : "en"),
    );
    return () => cancelAnimationFrame(id);
  }, []);
  const p = useMemo(
    () => ({ ...defaults, language: guest, ...profile?.preferences }),
    [guest, profile?.preferences],
  );
  const ui = useMemo(() => format(p), [p]);
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.lang = p.language;
    root.dir = ui.rtl ? "rtl" : "ltr";
    root.dataset.motion = String(p.motion);
    root.dataset.contrast = String(p.contrast);
    root.dataset.scale = String(p.size);
  }, [p, ui.rtl]);
  function change(patch: Partial<Preferences>) {
    const next = { ...p, ...patch };
    if (patch.language) {
      localStorage.setItem("grove-language", next.language);
      setGuest(next.language);
    }
    if (profile) void save({ preferences: next });
  }
  return (
    <Context.Provider value={{ ...ui, change }}>
      {!loading && (
        <a
          href="#main-content"
          className="skip-link"
          onClick={(e) => {
            e.preventDefault();
            const main = Array.from(document.querySelectorAll("main")).find(
              (m) => m.getClientRects().length,
            );
            if (main) {
              main.tabIndex = -1;
              main.focus();
              main.scrollIntoView();
            }
          }}
        >
          {ui.tr("Skip to content")}
        </a>
      )}
      {loading && (
        <div className="account-wait" role="status">
          {ui.tr(error || "Opening Study Grove…")}
          {error && (
            <button onClick={() => location.reload()}>{ui.tr("Retry")}</button>
          )}
        </div>
      )}
      <div style={{ display: loading ? "none" : "contents" }}>{children}</div>
      {!loading && error && (
        <div className="save-error" role="alert">
          {ui.tr(error)} <button onClick={dismiss}>{ui.tr("Dismiss")}</button>
        </div>
      )}
    </Context.Provider>
  );
}
export function LanguageSwitch() {
  const { p, change, tr } = useLanguage();
  return (
    <select
      className="language-picker"
      aria-label={tr("Language")}
      value={p.language}
      onChange={(e) =>
        change({ language: e.target.value as Preferences["language"] })
      }
    >
      <option lang="en" value="en">
        English
      </option>
      <option lang="fa" value="fa">
        فارسی
      </option>
    </select>
  );
}
export function DisplayOptions() {
  const { p, change, tr, num, day } = useLanguage();
  const [quote, setQuote] = useState(p.quote);
  const widgets = {
    path: "Learning paths",
    tasks: "Today’s learning plan",
    goals: "Goals & deadlines",
    focus: "Daily focus",
    tools: "Practice & library",
    recent: "Recent activity",
  };
  return (
    <section className="display-options">
      <h2>{tr("Your preferences")}</h2>
      <small>{tr("Saved automatically")}</small>
      <div className="field-pair">
        <label>
          {tr("Language")}
          <LanguageSwitch />
        </label>
        <label>
          {tr("Calendar")}
          <select
            value={p.calendar}
            onChange={(e) =>
              change({ calendar: e.target.value as Preferences["calendar"] })
            }
          >
            <option value="gregory">{tr("Gregorian")}</option>
            <option value="persian">{tr("Jalali")}</option>
          </select>
        </label>
        <label>
          {tr("First day of week")}
          <select
            value={p.firstDay}
            onChange={(e) => change({ firstDay: +e.target.value })}
          >
            {[5, 6, 0].map((n) => (
              <option key={n} value={n}>
                {day("2024-01-0" + (n + 1), { weekday: "long" })}
              </option>
            ))}
          </select>
        </label>
        <label>
          {tr("Date format")}
          <select
            value={p.dateStyle}
            onChange={(e) =>
              change({ dateStyle: e.target.value as Preferences["dateStyle"] })
            }
          >
            {(["short", "medium", "long"] as const).map((d) => (
              <option key={d} value={d}>
                {day("2026-03-21", { dateStyle: d })}
              </option>
            ))}
          </select>
        </label>
        <label>
          {tr("Time format")}
          <select
            value={p.clock}
            onChange={(e) =>
              change({ clock: e.target.value as Preferences["clock"] })
            }
          >
            {["12", "24"].map((n) => (
              <option key={n} value={n}>
                {tr(n + " hours")}
              </option>
            ))}
          </select>
        </label>
        <label>
          {tr("Text size")}
          <select
            value={p.size}
            onChange={(e) => change({ size: +e.target.value })}
          >
            {[100, 115, 130].map((n) => (
              <option key={n} value={n}>
                {num(n)}%
              </option>
            ))}
          </select>
        </label>
      </div>
      {(["motion", "contrast"] as const).map((k) => (
        <label key={k} className="check">
          <input
            type="checkbox"
            checked={p[k]}
            onChange={(e) => change({ [k]: e.target.checked })}
          />
          {tr(k === "motion" ? "Reduce motion" : "High contrast")}
        </label>
      ))}
      <label>
        {tr("Personal quote")}
        <input
          dir="auto"
          maxLength={280}
          value={quote}
          onChange={(e) => setQuote(e.target.value)}
          onBlur={() => {
            if (quote !== p.quote) change({ quote: quote.trim() });
          }}
        />
      </label>
      <h3>{tr("Home widgets")}</h3>
      <div className="widget-options">
        {Object.entries(widgets).map(([k, label]) => (
          <label key={k} className="check">
            <input
              type="checkbox"
              checked={!p.hidden.includes(k)}
              onChange={(e) =>
                change({
                  hidden: e.target.checked
                    ? p.hidden.filter((x) => x !== k)
                    : [...p.hidden, k],
                })
              }
            />
            {tr(label)}
          </label>
        ))}
      </div>
    </section>
  );
}
type DateProps = Omit<
  ComponentProps<"input">,
  "onChange" | "defaultValue" | "value" | "min" | "max"
> & {
  onPick?: (iso: string) => void;
  value?: string;
  defaultValue?: string;
  min?: string;
  max?: string;
};
export function DateField(props: DateProps) {
  const { p } = useLanguage();
  if (p.calendar === "persian")
    return <JalaliField key={props.value || props.defaultValue} {...props} />;
  const { onPick, ...rest } = props;
  return (
    <input
      {...rest}
      type="date"
      onChange={(e) => {
        if (e.target.value && e.target.validity.valid) onPick?.(e.target.value);
      }}
    />
  );
}
function JalaliField({
  name,
  value,
  defaultValue,
  min,
  max,
  onPick,
  ...rest
}: DateProps) {
  const { rtl, num } = useLanguage();
  const [text, set] = useState(num(jalali(value || defaultValue || "")));
  const iso = fromJalali(text);
  const message = rtl
    ? "تاریخ شمسی معتبر به شکل ۱۴۰۴/۰۱/۰۱ وارد کنید"
    : "Enter a valid Jalali date as 1404/01/01";
  return (
    <>
      <input
        {...rest}
        type="text"
        dir="ltr"
        ref={(input) => {
          const form = input?.form;
          if (!input || !form) return;
          const reset = () => {
            input.setCustomValidity("");
            set(num(jalali(value || defaultValue || "")));
          };
          form.addEventListener("reset", reset);
          return () => form.removeEventListener("reset", reset);
        }}
        title={message}
        placeholder={num("1404/01/01")}
        value={text}
        onChange={(e) => {
          const raw = e.target.value,
            d = fromJalali(raw);
          set(raw);
          const invalid = raw && (!d || (min && d < min) || (max && d > max));
          e.target.setCustomValidity(invalid ? message : "");
          if (!invalid && d && raw.length === 10) onPick?.(d);
        }}
        onBlur={(e) => {
          if (onPick) {
            if (iso && e.currentTarget.validity.valid) onPick(iso);
            else set(num(jalali(value || "")));
          }
        }}
      />
      <input type="hidden" name={name} value={iso} />
    </>
  );
}
