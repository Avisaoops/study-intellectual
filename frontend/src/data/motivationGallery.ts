export type MotivationCategory =
  | "Study Motivation"
  | "Discipline & Success"
  | "Funny Motivation"
  | "Dark Academia"
  | "Cozy Study"
  | "Nature & Calm";

export const MOTIVATION_CATEGORIES: MotivationCategory[] = [
  "Study Motivation",
  "Discipline & Success",
  "Funny Motivation",
  "Dark Academia",
  "Cozy Study",
  "Nature & Calm",
];

export interface MotivationItem {
  id: string;
  title: string;
  caption: string;
  category: MotivationCategory;
  imageUrl: string;
  isCustom?: boolean;
}

function makeSvgDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;
}

export const BUILT_IN_GALLERY: MotivationItem[] = [
  {
    id: "preset-study-1",
    title: "One Concept at a Time",
    caption: "Deep understanding beats rushed cramming every single time.",
    category: "Study Motivation",
    imageUrl: makeSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
        <defs>
          <linearGradient id="g1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#f5efe6"/>
            <stop offset="100%" stop-color="#d8e2dc"/>
          </linearGradient>
        </defs>
        <rect width="800" height="500" fill="url(#g1)"/>
        <circle cx="640" cy="110" r="95" fill="#c89d54" opacity="0.22"/>
        <rect x="90" y="110" width="620" height="280" rx="24" fill="#fffdf9" stroke="#b8c4bc" stroke-width="2"/>
        <text x="130" y="190" font-family="Georgia, serif" font-size="38" fill="#1f2933">One Concept at a Time</text>
        <text x="130" y="245" font-family="sans-serif" font-size="22" fill="#52606d">Show up for 25 minutes. Let clarity compound.</text>
        <rect x="130" y="290" width="190" height="42" rx="21" fill="#3b6e5c"/>
        <text x="155" y="317" font-family="sans-serif" font-size="16" fill="#ffffff">STUDY SANCTUARY</text>
      </svg>
    `),
  },
  {
    id: "preset-discipline-1",
    title: "Quiet Consistency",
    caption: "Motivation starts the session; discipline finishes the chapter.",
    category: "Discipline & Success",
    imageUrl: makeSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
        <defs>
          <linearGradient id="g2" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#2c3e35"/>
            <stop offset="100%" stop-color="#1b2620"/>
          </linearGradient>
        </defs>
        <rect width="800" height="500" fill="url(#g2)"/>
        <line x1="110" y1="130" x2="690" y2="130" stroke="#c89d54" stroke-width="2" opacity="0.6"/>
        <text x="110" y="215" font-family="Georgia, serif" font-size="42" fill="#f7f3eb">Quiet Consistency</text>
        <text x="110" y="270" font-family="sans-serif" font-size="22" fill="#cbd5c0">Small daily reps build unshakeable mastery.</text>
        <text x="110" y="355" font-family="monospace" font-size="16" fill="#d4af37">DISCIPLINE &gt; MOOD</text>
      </svg>
    `),
  },
  {
    id: "preset-funny-slipper",
    title: "The Slipper Procrastination Alert",
    caption: "Put the phone down before the slipper enters the chat.",
    category: "Funny Motivation",
    imageUrl: makeSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
        <rect width="800" height="500" fill="#fdf6e7"/>
        <circle cx="590" cy="245" r="130" fill="#fce8c3"/>
        <!-- Stylized humorous slipper -->
        <path d="M475 265 C475 215, 535 190, 610 195 C665 198, 705 225, 705 255 C705 282, 665 292, 605 290 C540 288, 475 292, 475 265 Z" fill="#c85a32" stroke="#5c2613" stroke-width="4"/>
        <path d="M565 196 C580 225, 575 255, 555 286" fill="none" stroke="#f7d08a" stroke-width="6" stroke-linecap="round"/>
        <!-- Expressive eyes above slipper -->
        <circle cx="555" cy="145" r="22" fill="#ffffff" stroke="#1f2933" stroke-width="3"/>
        <circle cx="615" cy="145" r="22" fill="#ffffff" stroke="#1f2933" stroke-width="3"/>
        <circle cx="550" cy="145" r="8" fill="#1f2933"/>
        <circle cx="610" cy="145" r="8" fill="#1f2933"/>
        <text x="70" y="165" font-family="Georgia, serif" font-size="34" font-weight="bold" fill="#1f2933">Stop Procrastinating!</text>
        <text x="70" y="215" font-family="sans-serif" font-size="22" fill="#4a5568">A concerned guardian is holding</text>
        <text x="70" y="246" font-family="sans-serif" font-size="22" fill="#4a5568">a slipper and watching your tab count.</text>
        <rect x="70" y="295" width="260" height="46" rx="12" fill="#1f2933"/>
        <text x="92" y="324" font-family="sans-serif" font-size="17" fill="#fdf6e7">Back to the study block, bestie.</text>
      </svg>
    `),
  },
  {
    id: "preset-academia-1",
    title: "Midnight Library Notes",
    caption: "Read slowly, question assumptions, and connect ideas.",
    category: "Dark Academia",
    imageUrl: makeSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
        <defs>
          <linearGradient id="g4" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1a1614"/>
            <stop offset="100%" stop-color="#2e241d"/>
          </linearGradient>
        </defs>
        <rect width="800" height="500" fill="url(#g4)"/>
        <rect x="85" y="95" width="630" height="310" rx="12" fill="none" stroke="#9c7a54" stroke-width="1.5" opacity="0.65"/>
        <text x="125" y="195" font-family="Georgia, serif" font-size="40" fill="#eadbc8">First Principles &amp; Deep Thought</text>
        <text x="125" y="250" font-family="Georgia, serif" font-style="italic" font-size="22" fill="#c2a888">“To understand is to reconstruct from the ground up.”</text>
        <text x="125" y="340" font-family="sans-serif" font-size="15" letter-spacing="2" fill="#9c7a54">DARK ACADEMIA EDITION</text>
      </svg>
    `),
  },
  {
    id: "preset-cozy-1",
    title: "Warm Mug & Window Light",
    caption: "Soft lighting, steady breathing, zero rush.",
    category: "Cozy Study",
    imageUrl: makeSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
        <defs>
          <linearGradient id="g5" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#f7efe5"/>
            <stop offset="100%" stop-color="#ead7c3"/>
          </linearGradient>
        </defs>
        <rect width="800" height="500" fill="url(#g5)"/>
        <circle cx="620" cy="250" r="110" fill="#d9a773" opacity="0.25"/>
        <text x="90" y="195" font-family="Georgia, serif" font-size="38" fill="#3b2f2f">Warm Mug &amp; Calm Focus</text>
        <text x="90" y="250" font-family="sans-serif" font-size="22" fill="#6b584c">Make your desk a place you actually want to sit.</text>
      </svg>
    `),
  },
  {
    id: "preset-nature-1",
    title: "Still Forest Morning",
    caption: "Clear mind, steady pace, sustainable energy.",
    category: "Nature & Calm",
    imageUrl: makeSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
        <defs>
          <linearGradient id="g6" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#e3ede6"/>
            <stop offset="100%" stop-color="#b7cfc0"/>
          </linearGradient>
        </defs>
        <rect width="800" height="500" fill="url(#g6)"/>
        <circle cx="150" cy="110" r="70" fill="#f4d58d" opacity="0.5"/>
        <text x="95" y="210" font-family="Georgia, serif" font-size="40" fill="#1e352f">Breathe. Focus. Continue.</text>
        <text x="95" y="265" font-family="sans-serif" font-size="22" fill="#3c5a50">Calm attention unlocks lasting memory.</text>
      </svg>
    `),
  },
];

export const STUDY_QUOTES: { text: string; author: string }[] = [
  {
    text: "You do not rise to the level of your goals; you fall to the level of your systems.",
    author: "James Clear",
  },
  {
    text: "Testing yourself on what you just learned is one of the strongest ways to build memory.",
    author: "Study Intellectual Principle",
  },
  {
    text: "Clarity comes from engagement, not from waiting until you feel ready.",
    author: "Study Intellectual Principle",
  },
  {
    text: "Guard your attention like your most precious resource—because it shapes what you keep.",
    author: "Study Intellectual Principle",
  },
];