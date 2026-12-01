import Link from "next/link";
import type { ReactNode } from "react";
import clsx from "clsx";
import { canPickTheme, isFullRole, isTopRole, requireAdminUser, themeOf } from "@/lib/admin/session";
import { logoutAction } from "../actions";
import { AdminNav } from "@/components/admin/AdminNav";
import { StaffLock, StaffLockToggle } from "@/components/admin/StaffLock";
import { AkatsukiBackdrop, AkatsukiLogo, KanjiRing, RedCloud } from "@/components/admin/theme/akatsuki";
import { AnimeBackdrop, THEME_INFO, isAnimeTheme } from "@/components/admin/theme/anime";
import { ThemePics } from "@/components/admin/theme/ThemePics";
import "@fontsource/pixelify-sans/400.css";
import "@fontsource/pixelify-sans/700.css";
import "./anime-themes.css";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const me = await requireAdminUser();
  // Personal design (per person in Sanity): «Акацуки» or one of the anime designs. Only people who already
  // have a design, and the «Администратор», see the «Дизайн» section; everyone else keeps the usual admin.
  const theme = themeOf(me);
  const aka = theme === "akatsuki";
  const anime = isAnimeTheme(theme) ? theme : undefined;
  const kanji = THEME_INFO[theme ?? ""]?.kanji;
  const design = canPickTheme({ ...me, theme });
  // Own pictures (uploaded on the «Дизайн» page): faded behind the admin, a card in the menu, tap to see big.
  const pics = design ? (me.pics ?? []).map((p) => p._key) : [];
  return (
    <div className={clsx("min-h-dvh lg:flex", aka && "theme-akatsuki relative", anime && `theme-${anime} relative`)}>
      {aka && <AkatsukiBackdrop />}
      {anime && <AnimeBackdrop theme={anime} />}
      {pics.length > 0 && <ThemePics keys={pics} kind="back" />}
      <aside
        className={clsx(
          "border-b border-line lg:sticky lg:top-0 lg:h-dvh lg:w-60 lg:shrink-0 lg:border-r lg:border-b-0",
          aka ? "aka-aside relative z-10 overflow-hidden" : anime ? "anime-aside relative z-10" : "relative z-10 bg-white",
          pics.length > 0 && "lg:overflow-y-auto"
        )}
      >
        <div className="flex items-center justify-between gap-3 px-4 py-3 lg:block lg:px-5 lg:py-6">
          <Link prefetch={false} href="/admin" className={clsx("block", aka && "flex items-center gap-3")}>
            {aka && <AkatsukiLogo className="h-11 w-11 shrink-0 drop-shadow-[0_0_10px_rgba(200,16,46,.5)]" />}
            <span className="block">
              <span className="text-[13px] font-semibold tracking-wide text-brand uppercase">AlemWay</span>
              <span className="block text-[18px] font-bold leading-tight">{kanji ? `${kanji} Админка` : "Админка"}</span>
            </span>
          </Link>
          <div className="flex items-center gap-1 lg:hidden">
            {pics.length > 0 && <ThemePics keys={pics} kind="mini" />}
            <StaffLockToggle login={me.login} compact />
            <form action={logoutAction}>
              <button className="min-h-10 px-2 text-[14px] text-muted hover:text-ink">Выйти</button>
            </form>
          </div>
        </div>
        <AdminNav owner={me.role === "owner"} money={isTopRole(me.role)} full={isFullRole(me.role)} theme={aka ? "akatsuki" : undefined} design={design} />
        {pics.length > 0 && (
          <div className="hidden px-4 pt-4 lg:block">
            <ThemePics keys={pics} kind="side" />
          </div>
        )}
        <div className="hidden px-5 pt-6 text-[13px] text-muted lg:block">
          <p className={clsx(aka && "flex items-center gap-2.5")}>
            {aka && <KanjiRing />}
            <span>
              Вы вошли как <b className="text-ink">{me.name}</b>
            </span>
          </p>
          <form action={logoutAction} className="mt-2">
            <button className="font-medium text-brand hover:underline">Выйти</button>
          </form>
          <p className="mt-3">
            <StaffLockToggle login={me.login} />
          </p>
        </div>
        {aka && <RedCloud className="pointer-events-none absolute -bottom-4 -left-6 hidden w-[200px] opacity-25 lg:block" />}
      </aside>
      <main className={clsx("min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8", (aka || anime || pics.length > 0) && "relative z-10")}>
        {children}
      </main>
      <StaffLock login={me.login} name={me.name} />
    </div>
  );
}
