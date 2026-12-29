"use client";
import { useLanguage, LanguageSwitch } from "@/context/Language";

import { useAccount } from "@/context/Account";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useFocusSanctuary } from "@/context/FocusSanctuaryContext";

const links = [
  ["/", "Home", "M3 10 12 2l9 8v11h-7v-7h-4v7H3Z"],
  [
    "/courses",
    "Library",
    "M2 4q5-2 10 2 5-4 10-2v16q-5-2-10 1-5-3-10-1ZM12 6v15",
  ],
  [
    "/paths",
    "Learning paths",
    "M4 20h4a4 4 0 0 0 0-8H6a4 4 0 0 1 0-8h14M16 1l4 3-4 3M2 20h2",
  ],
  [
    "/focus",
    "Focus Space",
    "M12 22v-6Q2 16 2 6q10 0 10 10Q12 3 22 3q0 11-10 12",
  ],
  [
    "/practice",
    "Practice",
    "M2 7l10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5",
  ],
  [
    "/planner",
    "Planner",
    "M3 5h18v16H3ZM3 10h18M7 2v5m10-5v5M7 14h1m4 0h1m4 0h1M7 18h1m4 0h1",
  ],
  ["/insights", "Insights", "M3 21V10h4v11Zm7 0V3h4v18Zm7 0V6h4v15Z"],
];
const styles = ["Botanical", "Dark Academia", "Minimal"];

export function Navbar() {
  const ui = useLanguage();
  const { profile, save } = useAccount();
  const path = usePathname();
  const { sanctuaryTheme, setSanctuaryTheme } = useFocusSanctuary();
  const [guestStyle, setStyle] = useState(0);
  const style = profile ? styles.indexOf(profile.theme) : guestStyle;
  const [open, setOpen] = useState(false);
  const [small, setSmall] = useState(false);
  const [now, setNow] = useState<Date>();
  const dark = sanctuaryTheme === "dark";
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setNow(new Date());
      const saved = styles.indexOf(localStorage.getItem("grove-style") ?? "");
      if (saved >= 0) setStyle(saved);
      setSmall(localStorage.getItem("grove-compact") === "yes");
    });
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => {
      cancelAnimationFrame(frame);
      clearInterval(timer);
    };
  }, []);
  return (
    <nav
      className="study-nav"
      data-theme={sanctuaryTheme}
      data-style={style}
      data-small={small}
      data-open={open}
      aria-label={ui.tr("Workspace")}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setOpen(false);
          document.querySelector<HTMLButtonElement>(".menu-toggle")?.focus();
        }
      }}
    >
      <aside id="grove-menu" className="grove-side">
        <Link
          href="/"
          className="grove-name"
          onClick={() => setOpen(false)}
          aria-label={ui.tr("Study Grove")}
        >
          <svg
            width="48"
            height="48"
            viewBox="0 0 52 52"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              d="M5 48Q24 20 44 7"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            />
            <path d="M34 15Q34 4 51 3Q44 16 34 15M24 24Q17 14 29 4Q32 17 24 24M15 35Q3 30 9 14Q18 22 15 35M17 33Q32 26 39 38Q24 41 17 33M28 22Q43 13 51 25Q36 28 28 22" />
          </svg>
          <span>{ui.tr("Study Grove")}</span>
        </Link>
        {links.map(([href, title, d]) => (
          <Link
            key={href}
            href={href}
            title={ui.tr(title)}
            aria-label={ui.tr(title)}
            aria-current={
              path === href ||
              (title === "Practice" &&
                ["/flashcards", "/quizzes", "/ai-tutor"].includes(path)) ||
              (title === "Library" && path === "/knowledge-graph")
                ? "page"
                : undefined
            }
            onClick={() => setOpen(false)}
          >
            <svg
              width="23"
              height="23"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinejoin="round"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d={d} />
            </svg>
            <span>{ui.tr(title)}</span>
          </Link>
        ))}
        <Link
          href={profile ? "/settings" : "/login"}
          className="account-link"
          title={profile ? ui.tr("Settings") : ui.tr("Sign in")}
          aria-label={profile ? ui.tr("Settings") : ui.tr("Sign in")}
          onClick={() => setOpen(false)}
        >
          <svg
            width="23"
            height="23"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
          >
            <circle cx="12" cy="8" r="4" />
            <path d="M4 22a8 8 0 0 1 16 0" />
          </svg>
          <span>{profile ? ui.tr("Settings") : ui.tr("Sign in")}</span>
        </Link>
      </aside>
      {open && (
        <button
          className="veil"
          aria-label={ui.tr("Close navigation")}
          onClick={() => setOpen(false)}
        />
      )}
      <header className="grove-top">
        <button
          className="menu-toggle"
          aria-controls="grove-menu"
          aria-label={ui.tr("Toggle navigation")}
          onClick={() => {
            if (matchMedia("(max-width: 900px)").matches) {
              setOpen(!open);
              if (!open)
                requestAnimationFrame(() =>
                  document.querySelector<HTMLElement>(".grove-side a")?.focus(),
                );
            } else {
              setSmall(!small);
              localStorage.setItem("grove-compact", small ? "no" : "yes");
            }
          }}
        >
          <svg
            width="21"
            height="21"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M2 5h20M2 12h20M2 19h20" />
          </svg>
        </button>
        <time>{now && ui.stamp(now, false)}</time>
        <strong>{ui.tr("Study Grove")}</strong>
        <LanguageSwitch />
        <select
          aria-label={ui.tr("Theme")}
          value={style}
          onChange={(e) => {
            const i = Number(e.target.value);
            if (profile) void save({ theme: styles[i], dark: i === 1 });
            else {
              setStyle(i);
              localStorage.setItem("grove-style", styles[i]);
              setSanctuaryTheme(i === 1 ? "dark" : "light");
            }
          }}
        >
          {styles.map((label, i) => (
            <option key={label} value={i}>
              {ui.tr(label)}
            </option>
          ))}
        </select>
        <button
          className="theme-switch"
          aria-label={ui.tr("Dark mode")}
          aria-pressed={dark}
          onClick={() => setSanctuaryTheme(dark ? "light" : "dark")}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          >
            {dark ? (
              <>
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1" />
              </>
            ) : (
              <path d="M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z" />
            )}
          </svg>
        </button>
      </header>
    </nav>
  );
}
