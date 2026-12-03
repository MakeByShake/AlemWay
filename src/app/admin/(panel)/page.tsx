import { STAMP_STAGES } from "@/lib/cabinet/fields";
import Link from "next/link";
import { getDashboard, cabinetName, countConsultationsToday, LEAD_STATUSES } from "@/lib/admin/data";
import { almatyNow } from "@/lib/consultation";
import { isFullRole, isTopRole, requireAdminUser } from "@/lib/admin/session";
import { getAiStats } from "@/lib/ai/usage";
import { AiBalance } from "@/components/admin/AiBalance";
import { Badge, Empty, rowTone, PageTitle, Progress, SERVICE_SHORT, fmtDate } from "@/components/admin/bits";

export const metadata = { title: "Главная" };

/** Ferienjob client on a «stamp is in» stage without the stamped declaration file. */
const noStampFile = (c: { service?: string; status?: string; stampFile?: boolean }) =>
  (c.service ?? "ferienjob") === "ferienjob" && STAMP_STAGES.includes(c.status ?? "") && !c.stampFile;

export default async function AdminHome() {
  const me = await requireAdminUser();
  const [d, ai, consToday] = await Promise.all([getDashboard(me.login, !isFullRole(me.role)), isTopRole(me.role) ? getAiStats() : null, countConsultationsToday(almatyNow().date)]);
  const cards = [
    { label: "Мои клиенты", value: d.myClients, href: `/admin/clients?manager=${me.login}` },
    { label: "Консультации сегодня", value: consToday, href: "/admin/consultations", hot: consToday > 0 },
    { label: "Новые заявки", value: d.newLeads, href: "/admin/leads?status=new", hot: d.newLeads > 0 },
    { label: "Заявок за 7 дней", value: d.leadsWeek, href: "/admin/leads" },
    { label: "Клиенты в работе", value: d.activeClients, href: "/admin/clients" },
    { label: "Ждут нашего действия", value: d.waitingAction, href: "/admin/clients?status=signed_uploaded", hot: d.waitingAction > 0 },
    ...(d.deanIssues > 0 ? [{ label: "🟠 Деканат не ставит печать", value: d.deanIssues, href: "/admin/clients?dean=1", hot: true, orange: true }] : []),
    { label: "Новые отзывы", value: d.newFeedback, href: "/admin/feedback?status=new", hot: d.newFeedback > 0 },
  ];
  return (
    <>
      <PageTitle title={`Здравствуйте, ${me.name}!`} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {cards.map((c) => (
          <a key={c.label} href={c.href} className={`card p-4 transition-colors hover:border-brand ${"orange" in c ? "border-orange-400 bg-orange-50" : c.hot ? "border-brand" : ""}`}>
            <p className={`text-[13px] ${"orange" in c ? "font-semibold text-orange-900" : "text-muted"}`}>{c.label}</p>
            <p className={`mt-1 text-[30px] font-bold tabular-nums ${"orange" in c ? "text-orange-600" : c.hot ? "text-brand" : ""}`}>{c.value}</p>
          </a>
        ))}
        {ai && (
          <Link prefetch={false} href="/admin/finance" className="block hover:opacity-90">
            <AiBalance stats={ai} compact />
          </Link>
        )}
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-2 [&>*]:min-w-0">
        <section>
          <h2 className="mb-3 text-[18px] font-bold">Ждут нашего действия</h2>
          {d.actionClients.length === 0 ? (
            <Empty>Нет клиентов, которые ждут нас 👍</Empty>
          ) : (
            <ul className="card divide-y divide-line">
              {d.actionClients.map((c) => (
                <li key={c._id} title={rowTone(c.status, c.dean, noStampFile(c)).title} className={rowTone(c.status, c.dean, noStampFile(c)).cls}>
                  <Link prefetch={false} href={`/admin/clients/${c._id}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-surface">
                    <span className="font-semibold">
                      {c.number ? `№${c.number} · ` : ""}
                      {cabinetName(c)} <span className="ml-1 text-[13px] font-normal text-muted">{SERVICE_SHORT[c.service ?? "ferienjob"]}</span>
                    </span>
                    <span className="flex flex-wrap items-center gap-2">
                      <Progress service={c.service} status={c.status} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section>
          <h2 className="mb-3 text-[18px] font-bold">Последние заявки</h2>
          {d.latestLeads.length === 0 ? (
            <Empty>Заявок пока нет</Empty>
          ) : (
            <ul className="card divide-y divide-line">
              {d.latestLeads.map((l) => {
                const st = LEAD_STATUSES.find((x) => x.value === (l.status ?? "new")) ?? LEAD_STATUSES[0];
                return (
                  <li key={l._id}>
                    <Link prefetch={false} href="/admin/leads" className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-surface">
                      <span>
                        <span className="font-semibold">{l.name || "Без имени"}</span>
                        <span className="ml-2 text-[13px] text-muted">{l.serviceTitle}</span>
                      </span>
                      <span className="flex items-center gap-2 text-[13px] text-muted">
                        {fmtDate(l.createdAt)} <Badge tone={st.tone}>{st.title}</Badge>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
