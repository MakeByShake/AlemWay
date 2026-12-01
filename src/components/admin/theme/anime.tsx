/**
 * Personal anime designs for the admin: backgrounds drawn here (SVG + CSS), no pictures from outside
 * and no characters from real anime. Colours are in app/admin/(panel)/anime-themes.css.
 */

export const ANIME_THEMES = ["sakura", "neon", "manga", "tsukimi", "retro"] as const;
export type AnimeTheme = (typeof ANIME_THEMES)[number];
export const isAnimeTheme = (t: string | undefined): t is AnimeTheme => !!t && (ANIME_THEMES as readonly string[]).includes(t);

/** Title (with the kanji shown next to «Админка»), a short line and the colours of the little preview
 *  on the «Дизайн» page: page, menu, card, main colour, text. */
export type ThemeInfo = { title: string; kanji?: string; about: string; group: string; swatch: [string, string, string, string, string] };
export const THEME_INFO: Record<string, ThemeInfo> = {
  default: { title: "Обычный", group: "Обычный", about: "Белая админка, как у всей команды", swatch: ["#f5f6fa", "#ffffff", "#ffffff", "#2340ff", "#0b0f24"] },
  akatsuki: { title: "Акацуки ☁", kanji: "暁", group: "Аниме", about: "Чёрный плащ, красные облака", swatch: ["#0d0a0c", "#0a0708", "#171215", "#e0283c", "#f4ece8"] },
  sakura: { title: "Сакура 🌸", kanji: "桜", group: "Аниме", about: "Светлая, розовая, падают лепестки", swatch: ["#fff6f9", "#fff0f6", "#ffffff", "#e2457f", "#3b1d2b"] },
  neon: { title: "Неон-Токио 🌃", kanji: "夜", group: "Аниме", about: "Ночной город, розовый и голубой неон", swatch: ["#07061a", "#0b0924", "#100e2c", "#ff3ea5", "#eef0ff"] },
  manga: { title: "Манга 💥", kanji: "漫", group: "Аниме", about: "Бумага, чёрная тушь, жёлтый маркер", swatch: ["#fbfaf5", "#ffffff", "#ffffff", "#111111", "#111111"] },
  tsukimi: { title: "Лунная ночь 🌙", kanji: "月", group: "Аниме", about: "Тёмно-синяя ночь, луна и звёзды", swatch: ["#0a1230", "#08102b", "#111b40", "#f2c766", "#eef1fa"] },
  retro: { title: "Ретро-веб 💾", kanji: "💾", group: "Ретро", about: "Сайты 90-х: пиксели, окна как в Windows 95", swatch: ["#1b1740", "#13102e", "#f4ecd8", "#ff7a29", "#1b1740"] },
};

/** One five-petal sakura flower (or a single petal). */
function Petal({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 20 20" className={className} style={style} aria-hidden>
      <path d="M10 2c3 2.5 4 6 0 10C6 8 7 4.5 10 2Z" fill="#ffb7ce" />
      <path d="M10 2c.6 1.6.6 3.2 0 4.6" stroke="#f28aac" strokeWidth=".8" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function SakuraBranch({ className }: { className?: string }) {
  const flower = (x: number, y: number, s: number) => (
    <g transform={`translate(${x} ${y}) scale(${s})`} key={`${x}-${y}`}>
      {[0, 72, 144, 216, 288].map((r) => (
        <path key={r} d="M0 0c-4-6-3-12 0-14 3 2 4 8 0 14Z" fill="#ffc6d8" stroke="#f49ab8" strokeWidth=".6" transform={`rotate(${r})`} />
      ))}
      <circle r="2.2" fill="#f2668f" />
    </g>
  );
  return (
    <svg viewBox="0 0 300 160" className={className} aria-hidden>
      <path d="M300 18C240 22 200 40 160 70s-90 58-150 66" fill="none" stroke="#7a4a52" strokeWidth="6" strokeLinecap="round" />
      <path d="M210 36c-6 20-2 38 10 52M140 82c10 14 26 22 44 22" fill="none" stroke="#7a4a52" strokeWidth="3.5" strokeLinecap="round" />
      {[flower(250, 22, 1.1), flower(205, 40, 0.9), flower(222, 86, 1), flower(165, 66, 1.15), flower(186, 104, 0.85), flower(110, 98, 1), flower(60, 120, 0.8), flower(275, 50, 0.75)]}
    </svg>
  );
}

const PETALS = [
  { left: "8%", size: 14, dur: 15, delay: 0 },
  { left: "22%", size: 11, dur: 19, delay: 4 },
  { left: "38%", size: 16, dur: 17, delay: 8 },
  { left: "55%", size: 12, dur: 21, delay: 2 },
  { left: "70%", size: 15, dur: 16, delay: 10 },
  { left: "84%", size: 10, dur: 20, delay: 6 },
  { left: "93%", size: 13, dur: 18, delay: 12 },
];

function SakuraBackdrop() {
  return (
    <>
      <SakuraBranch className="absolute -top-2 right-0 w-[300px] opacity-80 sm:w-[380px]" />
      <SakuraBranch className="absolute bottom-0 -left-10 hidden w-[320px] rotate-180 opacity-40 lg:block" />
      {PETALS.map((p) => (
        <Petal key={p.left} className="aw-petal" style={{ left: p.left, width: p.size, height: p.size, animationDuration: `${p.dur}s`, animationDelay: `${p.delay}s` }} />
      ))}
    </>
  );
}

function NeonBackdrop() {
  return (
    <>
      {/* Retro sun over the city, a skyline and a glowing grid floor. */}
      <svg viewBox="0 0 400 220" preserveAspectRatio="xMaxYMax slice" className="absolute right-0 bottom-0 h-[55vh] w-full opacity-60 lg:w-[70%]" aria-hidden>
        <defs>
          <linearGradient id="nsun" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffd36e" />
            <stop offset="1" stopColor="#ff3ea5" />
          </linearGradient>
        </defs>
        <circle cx="290" cy="120" r="62" fill="url(#nsun)" opacity=".55" />
        {[100, 112, 124, 136, 148].map((y, i) => (
          <rect key={y} x="220" y={y} width="140" height={2 + i} fill="#07061a" />
        ))}
        <path
          d="M140 220V150h18v-20h14v28h12v-46h20v60h10v-30h16v40h12v-64h22v54h10v-24h18v38h14v-50h20v66h16v-32h14v52h20v-26h16v44Z"
          fill="#0b0924"
          stroke="#22e6ff"
          strokeOpacity=".5"
          strokeWidth="1.2"
        />
        {[166, 196, 238, 282, 320, 352].map((x, i) => (
          <rect key={x} x={x} y={170 + (i % 3) * 8} width="3" height="3" fill={i % 2 ? "#ff3ea5" : "#22e6ff"} className="aw-neon" />
        ))}
      </svg>
      <div
        className="absolute inset-x-0 bottom-0 h-[22vh] opacity-40"
        style={{
          backgroundImage: "linear-gradient(rgba(34,230,255,.55) 1px, transparent 1px), linear-gradient(90deg, rgba(255,62,165,.5) 1px, transparent 1px)",
          backgroundSize: "44px 44px",
          transform: "perspective(320px) rotateX(58deg)",
          transformOrigin: "bottom",
          maskImage: "linear-gradient(to top, #000, transparent)",
        }}
      />
    </>
  );
}

function MangaBackdrop() {
  // Speed lines from the top-right corner and one big «ドン!» sound effect, like a manga panel.
  const lines = Array.from({ length: 28 }, (_, i) => (i / 28) * 90 + 180);
  return (
    <>
      <svg viewBox="0 0 400 400" className="absolute -top-10 -right-10 w-[70vw] max-w-[720px] opacity-[.07]" aria-hidden>
        {lines.map((a) => (
          <path key={a} d={`M400 0 L${400 + 560 * Math.cos((a * Math.PI) / 180)} ${-560 * Math.sin((a * Math.PI) / 180)}`} stroke="#000" strokeWidth={a % 3 === 0 ? 5 : 2} />
        ))}
      </svg>
      <span className="absolute right-[5%] bottom-[6%] hidden -rotate-12 text-[110px] leading-none font-black text-black opacity-[.07] lg:block">ドン!</span>
    </>
  );
}

function TsukimiBackdrop() {
  const stars = [
    [6, 10, 2], [14, 30, 1.5], [24, 8, 1.2], [33, 22, 2], [46, 6, 1.4], [58, 18, 1.2], [66, 34, 1.8], [72, 12, 1.2],
    [8, 52, 1.2], [20, 70, 1.6], [42, 60, 1.2], [54, 82, 1.5], [90, 46, 1.3], [96, 70, 1.8], [80, 88, 1.2], [36, 92, 1.4],
  ];
  return (
    <>
      {stars.map(([x, y, r], i) => (
        <span
          key={i}
          className="aw-twinkle absolute rounded-full bg-[#fff6d8]"
          style={{ left: `${x}%`, top: `${y}%`, width: r * 1.6, height: r * 1.6, animationDelay: `${(i % 5) * 0.7}s`, boxShadow: "0 0 6px #fff6d8" }}
        />
      ))}
      {/* Full moon with soft glow and a thin cloud. */}
      <svg viewBox="0 0 200 200" className="absolute top-[4%] right-[5%] w-[150px] sm:w-[200px]" aria-hidden>
        <defs>
          <radialGradient id="tmoon" cx=".42" cy=".4" r=".7">
            <stop offset="0" stopColor="#fff8e1" />
            <stop offset=".7" stopColor="#f6dc95" />
            <stop offset="1" stopColor="#e9c16a" />
          </radialGradient>
        </defs>
        <circle cx="100" cy="100" r="92" fill="#f2c766" opacity=".08" />
        <circle cx="100" cy="100" r="60" fill="url(#tmoon)" opacity=".9" />
        <circle cx="82" cy="88" r="9" fill="#e5bd63" opacity=".35" />
        <circle cx="116" cy="116" r="6" fill="#e5bd63" opacity=".3" />
        <path d="M30 140c18-10 40-10 58-2 16-8 40-8 58 4" fill="none" stroke="#9aa6c8" strokeWidth="5" strokeLinecap="round" opacity=".35" />
      </svg>
      {/* Pampas grass at the bottom (the moon-viewing night). */}
      <svg viewBox="0 0 300 120" className="absolute right-[4%] bottom-0 hidden w-[300px] opacity-30 lg:block" aria-hidden>
        {[30, 60, 90, 120, 150, 180, 210].map((x, i) => (
          <path key={x} d={`M${x} 120 C${x + 4} 80 ${x + 14} ${50 - (i % 3) * 10} ${x + 26} ${30 - (i % 2) * 12}`} fill="none" stroke="#c9b98a" strokeWidth="2.5" strokeLinecap="round" />
        ))}
      </svg>
    </>
  );
}


/** Pixel sparkles, a ringed planet and a little old computer around the panel (90s web style). */
function RetroBackdrop() {
  const sparks = [[4, 12], [16, 70], [9, 44], [3, 88], [96, 18], [98, 56], [94, 90], [12, 28]];
  return (
    <>
      {sparks.map(([x, y], i) => (
        <svg key={i} viewBox="0 0 7 7" className="aw-twinkle absolute w-3" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * 0.6}s` }} aria-hidden shapeRendering="crispEdges">
          <path d="M3 0h1v2H3zM3 5h1v2H3zM0 3h2v1H0zM5 3h2v1H5zM2 2h3v3H2z" fill={i % 2 ? "#ff7a29" : "#2ec4b6"} />
        </svg>
      ))}
      {/* Ringed planet, pixel style. */}
      <svg viewBox="0 0 32 20" className="absolute bottom-[3%] left-[2%] hidden w-[120px] opacity-90 lg:block" shapeRendering="crispEdges" aria-hidden>
        <path d="M11 3h10v1h2v2h1v8h-1v2h-2v1H11v-1H9v-2H8V6h1V4h2z" fill="#2ec4b6" />
        <path d="M11 5h4v2h-4zM18 11h3v2h-3zM12 13h2v1h-2z" fill="#1f9c92" />
        <path d="M0 11h4v1h4v1h16v-1h4v-1h4v1h-2v1h-4v1h-4v1H12v-1H8v-1H4v-1H0z" fill="#ff7a29" />
      </svg>
    </>
  );
}

/** The background pictures for a design (fixed behind the panel, never catches clicks). */
export function AnimeBackdrop({ theme }: { theme: AnimeTheme }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden>
      {theme === "sakura" && <SakuraBackdrop />}
      {theme === "neon" && <NeonBackdrop />}
      {theme === "manga" && <MangaBackdrop />}
      {theme === "tsukimi" && <TsukimiBackdrop />}
      {theme === "retro" && <RetroBackdrop />}
    </div>
  );
}
