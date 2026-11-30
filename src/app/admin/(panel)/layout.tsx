import Link from "next/link";
import type { ReactNode } from "react";
import clsx from "clsx";
import { isFullRole, isTopRole, requireAdminUser } from "@/lib/admin/session";
import { logoutAction, setThemeAction } from "../actions";
import { AdminNav } from "@/components/admin/AdminNav";
import { StaffLock, StaffLockToggle } from "@/components/admin/StaffLock";
import { AkatsukiBackdrop, AkatsukiLogo, KanjiRing, RedCloud } from "@/components/admin/theme/akatsuki";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const me = await requireAdminUser();
  // Personal design (set per person in Sanity): for now only «Акацуки».
  const aka = me.theme === "akatsuki";
  const themeSwitch = me.theme ? (
    <form action={setThemeAction}>
      <input type="hidden" name="theme" value={aka ? "default" : "akatsuki"} />
      <button className="font-medium text-brand hover:underline">{aka ? "Обычный дизайн" : "Дизайн «Акацуки» ☁"}</button>
    </form>
  ) : null;
  return (
    <div className={clsx("min-h-dvh lg:flex", aka && "theme-akatsuki relative")}>
      {aka && <AkatsukiBackdrop />}
      <aside
        className={clsx(
          "border-b border-line lg:sticky lg:top-0 lg:h-dvh lg:w-60 lg:shrink-0 lg:border-r lg:border-b-0",
          aka ? "aka-aside relative z-10 overflow-hidden" : "bg-white"
        )}
      >
        <div className="flex items-center justify-between gap-3 px-4 py-3 lg:block lg:px-5 lg:py-6">
          <Link prefetch={false} href="/admin" className={clsx("block", aka && "flex items-center gap-3")}>
            {aka && <AkatsukiLogo className="h-11 w-11 shrink-0 drop-shadow-[0_0_10px_rgba(200,16,46,.5)]" />}
            <span className="block">
              <span className="text-[13px] font-semibold tracking-wide text-brand uppercase">AlemWay</span>
              <span className="block text-[18px] font-bold leading-tight">{aka ? "暁 Админка" : "Админка"}</span>
            </span>
          </Link>
          <div className="flex items-center gap-1 lg:hidden">
            <StaffLockToggle login={me.login} compact />
            <form action={logoutAction}>
              <button className="min-h-10 px-2 text-[14px] text-muted hover:text-ink">Выйти</button>
            </form>
          </div>
        </div>
        <AdminNav owner={me.role === "owner"} money={isTopRole(me.role)} full={isFullRole(me.role)} theme={aka ? "akatsuki" : undefined} />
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
          {themeSwitch && <div className="mt-3">{themeSwitch}</div>}
        </div>
        {aka && <RedCloud className="pointer-events-none absolute -bottom-4 -left-6 hidden w-[200px] opacity-25 lg:block" />}
      </aside>
      <main className={clsx("min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8", aka && "relative z-10")}>
        {themeSwitch && <div className="mb-4 text-[13px] lg:hidden">{themeSwitch}</div>}
        {children}
      </main>
      <StaffLock login={me.login} name={me.name} />
    </div>
  );
}
