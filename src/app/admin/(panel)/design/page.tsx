import { redirect } from "next/navigation";
import { ADMIN_THEMES, canPickTheme, requireAdminUser, themeOf } from "@/lib/admin/session";
import { setThemeAction } from "../../actions";
import { PageTitle } from "@/components/admin/bits";
import { THEME_INFO } from "@/components/admin/theme/anime";

export const metadata = { title: "Дизайн" };

/** «Дизайн»: the person picks the look of their own admin. Only for people who may pick (see canPickTheme). */
export default async function DesignPage() {
  const me = await requireAdminUser();
  const current = themeOf(me) ?? "default";
  if (!canPickTheme({ ...me, theme: themeOf(me) })) redirect("/admin");
  const groups = [...new Set(ADMIN_THEMES.map((t) => THEME_INFO[t].group))];
  return (
    <>
      <PageTitle title="Дизайн кабинета">
        <p className="text-[14px] text-muted">Видите только вы, у команды админка не меняется.</p>
      </PageTitle>
      {groups.map((g) => (
        <section key={g} className="mb-8">
          <h2 className="mb-3 text-[13px] font-semibold tracking-[0.08em] text-muted uppercase">{g}</h2>
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {ADMIN_THEMES.filter((t) => THEME_INFO[t].group === g).map((t) => {
              const info = THEME_INFO[t];
              const [bg, side, card, brand, ink] = info.swatch;
              const on = current === t;
              return (
                <li key={t}>
                  <form action={setThemeAction} className="h-full">
                    <input type="hidden" name="theme" value={t} />
                    <button
                      aria-pressed={on}
                      className="card flex h-full w-full flex-col overflow-hidden text-left transition-shadow hover:shadow-md aria-pressed:ring-2 aria-pressed:ring-brand"
                    >
                      {/* Little picture of the admin in this design: menu on the left, two cards, one button. */}
                      <span className="flex h-28 w-full" style={{ background: bg }} aria-hidden>
                        <span className="flex w-1/4 flex-col gap-1.5 p-2" style={{ background: side, borderRight: `1px solid ${ink}22` }}>
                          <span className="h-1.5 w-3/4 rounded" style={{ background: brand }} />
                          <span className="h-1.5 w-2/3 rounded opacity-40" style={{ background: ink }} />
                          <span className="h-1.5 w-1/2 rounded opacity-40" style={{ background: ink }} />
                          <span className="h-1.5 w-2/3 rounded opacity-40" style={{ background: ink }} />
                        </span>
                        <span className="flex flex-1 flex-col gap-2 p-3">
                          <span className="h-2.5 w-1/2 rounded" style={{ background: ink }} />
                          <span className="flex gap-2">
                            <span className="h-10 flex-1 rounded-md" style={{ background: card, border: `1px solid ${ink}22` }} />
                            <span className="h-10 flex-1 rounded-md" style={{ background: card, border: `1px solid ${ink}22` }} />
                          </span>
                          <span className="h-4 w-16 rounded-md" style={{ background: brand }} />
                        </span>
                      </span>
                      <span className="flex flex-1 items-start justify-between gap-3 p-4">
                        <span>
                          <span className="block text-[16px] font-semibold text-ink">{info.title}</span>
                          <span className="mt-0.5 block text-[14px] text-muted">{info.about}</span>
                        </span>
                        <span
                          className={
                            on
                              ? "shrink-0 rounded-full bg-brand px-2.5 py-1 text-[12px] font-semibold text-white"
                              : "shrink-0 rounded-full border border-line px-2.5 py-1 text-[12px] font-semibold text-muted"
                          }
                        >
                          {on ? "✓ Включён" : "Включить"}
                        </span>
                      </span>
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
