"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard" },
  { href: "/focus", label: "My Focus Space" },
  { href: "/courses", label: "Courses & Concepts" },
  { href: "/knowledge-graph", label: "Knowledge Graph" },
  { href: "/quizzes", label: "Quizzes" },
  { href: "/flashcards", label: "Flashcards" },
  { href: "/ai-tutor", label: "AI Tutor" },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <nav className="border-b border-stone-200 bg-[#FAF7F2] px-6 py-3">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
        <Link
          href="/courses"
          className="text-base font-semibold tracking-tight text-stone-900"
        >
          Study Intellectual
        </Link>

        <div className="flex items-center gap-2">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg px-3 py-1.5 text-sm transition ${
                  active
                    ? "bg-[#2F4F3E] font-medium text-white"
                    : "text-stone-700 hover:bg-stone-200/70"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}