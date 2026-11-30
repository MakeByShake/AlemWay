/**
 * Personal admin theme «Акацуки»: our own drawings (red clouds, ninja icons), no images from outside.
 * Colours are in globals.css (`.theme-akatsuki`); these are the pictures.
 */

type P = { className?: string };

/** The red cloud with a white outline and three curls. */
export function RedCloud({ className, outline = "#fff" }: P & { outline?: string }) {
  return (
    <svg viewBox="0 0 120 74" className={className} aria-hidden>
      <path
        d="M22 61C6 61 3 41 17 36 13 21 30 11 42 19 46 5 68 3 75 17 86 7 106 14 101 31 115 33 117 56 101 59 97 68 82 69 77 62 70 70 55 70 49 62 41 70 27 69 22 61Z"
        fill="#c8102e"
        stroke={outline}
        strokeWidth="4.5"
        strokeLinejoin="round"
      />
      <g fill="none" stroke={outline} strokeWidth="4" strokeLinecap="round">
        <path d="M27 50c-2-8 9-11 11-4 1 4-4 6-6 3" />
        <path d="M58 33c-2-9 10-12 12-4 1 4-4 6-6 3" />
        <path d="M84 49c-2-8 9-11 11-4 1 4-4 6-6 3" />
      </g>
    </svg>
  );
}

/** Logo: a plane flying out of the red cloud (AlemWay = travel). */
export function AkatsukiLogo({ className }: P) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect x="1" y="1" width="62" height="62" rx="15" fill="#0b0809" stroke="#3a2c31" strokeWidth="2" />
      <path d="M14 46c6-14 16-22 30-28" fill="none" stroke="#c8102e" strokeWidth="3" strokeLinecap="round" opacity=".8" />
      <path d="M11 44c5-10 12-17 22-22" fill="none" stroke="#c8102e" strokeWidth="2" strokeLinecap="round" opacity=".5" />
      <g transform="translate(43 18) rotate(40)">
        <path d="M0-12 2-4 12 2 12 5 2 2 1 9 5 12 5 14 0 12.5-5 14-5 12-1 9-2 2-12 5-12 2-2-4Z" fill="#e0283c" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
      </g>
      <g transform="translate(26 36) scale(.27)">
        <RedCloudPaths />
      </g>
    </svg>
  );
}

function RedCloudPaths() {
  return (
    <>
      <path d="M22 61C6 61 3 41 17 36 13 21 30 11 42 19 46 5 68 3 75 17 86 7 106 14 101 31 115 33 117 56 101 59 97 68 82 69 77 62 70 70 55 70 49 62 41 70 27 69 22 61Z" fill="#c8102e" stroke="#fff" strokeWidth="6" strokeLinejoin="round" />
      <g fill="none" stroke="#fff" strokeWidth="5.5" strokeLinecap="round">
        <path d="M27 50c-2-8 9-11 11-4 1 4-4 6-6 3" />
        <path d="M58 33c-2-9 10-12 12-4 1 4-4 6-6 3" />
        <path d="M84 49c-2-8 9-11 11-4 1 4-4 6-6 3" />
      </g>
    </>
  );
}

/** A ring with one kanji, like the members' rings: 朱 = «алый». */
export function KanjiRing({ kanji = "朱", className }: P & { kanji?: string }) {
  return (
    <span
      className={`inline-grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-[#c8102e] bg-[#1a0b0e] text-[15px] font-bold text-[#ff5c6c] shadow-[0_0_12px_rgba(200,16,46,.45)] ${className ?? ""}`}
      aria-hidden
    >
      {kanji}
    </span>
  );
}

/** Background: big red clouds floating behind the pages (only seen between the cards). */
export function AkatsukiBackdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden>
      <RedCloud className="aw-float absolute -top-6 right-[6%] w-[260px] opacity-[.13]" />
      <RedCloud className="aw-float-slow absolute top-[38%] -right-16 w-[340px] opacity-[.09]" />
      <RedCloud className="aw-float absolute bottom-[4%] left-[20%] w-[220px] opacity-[.08] lg:left-[30%]" />
      <RedCloud className="aw-float-slow absolute bottom-[30%] left-[48%] hidden w-[150px] opacity-[.06] lg:block" />
    </div>
  );
}

// --- Ninja icons for the menu (same size and stroke as the usual icons). ---

const base = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** Главная: the swirl of the village. */
export const IconSwirl = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden>
    <path d="M12.5 12.2a1.2 1.2 0 1 1-1.6-1.2 3 3 0 1 1-2.3 4.4 5.2 5.2 0 1 1 9.6-3.3c0 3-1.6 5.6-4.2 6.9" />
    <path d="M14 19 20.5 21.5 18.5 15.5" />
  </svg>
);
/** Заявки: a scroll. */
export const IconScroll = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden>
    <path d="M6 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7" />
    <path d="M6 4a2 2 0 0 0-2 2v1h4V6a2 2 0 0 0-2-2ZM7 20a2 2 0 0 1-2-2v-1h4v1a2 2 0 0 1-2 2Z" />
    <path d="M11 9h5M11 12.5h5M11 16h3" />
  </svg>
);
/** Клиенты: a shuriken. */
export const IconShuriken = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden>
    <path d="M12 2.5 14 10l7.5 2-7.5 2-2 7.5-2-7.5-7.5-2L10 10Z" />
    <circle cx="12" cy="12" r="1.6" />
  </svg>
);
/** Чаты: a kunai. */
export const IconKunai = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden>
    <path d="M20.5 3.5 13 6.5l-2.5 4 3 3 4-2.5Z" />
    <path d="m10.5 13.5-4 4M8 15l1 1M6.5 16.5l1 1" />
    <circle cx="4.5" cy="19.5" r="1.8" />
  </svg>
);
/** Работодатели: a gate. */
export const IconGate = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden>
    <path d="M2.5 5.5c3 1 16 1 19 0M4 9h16M7 6.5V21M17 6.5V21M12 6.5V9" />
  </svg>
);
/** Консультации: the moon. */
export const IconMoon = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden>
    <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z" />
    <path d="M17 3v3M15.5 4.5h3" />
  </svg>
);
/** Активность: three tomoe in a circle. */
export const IconTomoe = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="1.3" fill="currentColor" />
    {[0, 120, 240].map((a) => (
      <g key={a} transform={`rotate(${a} 12 12)`}>
        <circle cx="12" cy="6.6" r="1.5" fill="currentColor" stroke="none" />
        <path d="M13.4 6.4c1.6.5 2.4 1.7 2.4 3" strokeWidth="1.4" />
      </g>
    ))}
  </svg>
);
/** Финансы: a ryo coin with a square hole. */
export const IconRyo = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden>
    <ellipse cx="12" cy="12" rx="7" ry="9.5" />
    <rect x="10" y="10" width="4" height="4" rx=".5" />
    <path d="M12 4.5v3M12 16.5v3" />
  </svg>
);
/** Отзывы: a paper seal (ofuda). */
export const IconSeal = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden>
    <path d="M7 2.5h10v19l-5-3-5 3Z" />
    <path d="M10 7h4M10 10.5h4M12 7v6" />
  </svg>
);
/** Команда: the cloud. */
export const IconCloud = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden>
    <path d="M6 18.5a3.5 3.5 0 0 1-.6-7A4.5 4.5 0 0 1 12 7.2a4 4 0 0 1 7 2.6 3.4 3.4 0 0 1-.5 6.8c-.6 1.3-2.4 1.6-3.3.6-1 1.4-3.1 1.6-4.2.3-1 1.3-2.8 1.4-3.5 1Z" />
    <path d="M9.5 13.5c-.3-1.6 2-2.1 2.3-.8" />
  </svg>
);
/** Тексты сайта: a brush. */
export const IconBrush = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden>
    <path d="m14 4 6 6-8.5 8.5-6-6Z" />
    <path d="M5.5 12.5c-2 1-2.5 3.5-2.5 8 4.5 0 7-.5 8-2.5" />
    <path d="m17 7-1.5 1.5" />
  </svg>
);

/** Menu link → ninja icon. */
export const AKATSUKI_ICONS: Record<string, (p: P) => React.JSX.Element> = {
  "/admin": IconSwirl,
  "/admin/leads": IconScroll,
  "/admin/clients": IconShuriken,
  "/admin/chats": IconKunai,
  "/admin/employers": IconGate,
  "/admin/consultations": IconMoon,
  "/admin/activity": IconTomoe,
  "/admin/finance": IconRyo,
  "/admin/feedback": IconSeal,
  "/admin/team": IconCloud,
  "/studio": IconBrush,
};
