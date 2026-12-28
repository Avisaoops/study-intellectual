"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const links = [
  ["/", "Dashboard"], ["/courses", "Courses"], ["/knowledge-graph", "Knowledge graph"],
  ["/flashcards", "Flashcards"], ["/quizzes", "Quizzes"], ["/ai-tutor", "Tutor"],
];

export function Navbar() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <nav className="study-nav" aria-label="Main" onKeyDown={e => {
      if (e.key === "Escape") setOpen(false);
    }}>
      <div>
        <Link href="/" className="brand" onClick={() => setOpen(false)}>
          <svg width="35" height="35" viewBox="0 0 36 36" fill="none" aria-hidden="true">
            <circle cx="18" cy="12" r="6" fill="#d89848"/>
            <path fill="#285643" d="M2 12Q11 12 17 19V31Q10 25 2 25ZM34 12Q25 12 19 19V31Q26 25 34 25Z"/>
            <path stroke="#faf7f2" d="M5 18Q10 18 15 22M31 18Q26 18 21 22"/>
          </svg>
          Study Intellectual
        </Link>
        <div id="study-links" data-open={open}>
          {links.map(([href, label]) => (
            <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
              onClick={() => setOpen(false)}>{label}</Link>
          ))}
        </div>
        <Link href="/focus" className="focus-link" aria-current={path === "/focus" ? "page" : undefined}
          onClick={() => setOpen(false)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <circle cx="12" cy="14" r="8"/><path d="M9 2h6m-3 0v4m0 8 3-4m3-2 2-2"/>
          </svg>Focus
        </Link>
        <button aria-controls="study-links" aria-expanded={open} aria-label="Menu" onClick={() => setOpen(!open)}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d={open ? "M5 5l14 14M5 19 19 5" : "M3 5h18M3 12h18M3 19h18"}/></svg>
        </button>
      </div>
    </nav>
  );
}
