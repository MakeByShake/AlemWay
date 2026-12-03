import clsx from "clsx";
import type { ReactNode } from "react";
import { STAMP_STAGES, pipelineState, serviceOf, type CabinetStatus } from "@/lib/cabinet/fields";

/** Server-safe pieces of the admin pages. */

const TONES = {
  blue: "bg-brand-soft text-brand",
  amber: "bg-warn-soft text-warn",
  green: "bg-accent-soft text-[#0a7a42]",
  gray: "bg-surface text-muted",
  red: "bg-red-50 text-red-700",
  orange: "bg-orange-500 text-white",
} as const;
export type Tone = keyof typeof TONES;

export function Badge({ tone = "gray", children, className, title }: { tone?: Tone; children: ReactNode; className?: string; title?: string }) {
  return <span title={title} className={clsx("inline-flex items-center rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold whitespace-nowrap", TONES[tone], className)}>{children}</span>;
}

/** A list row: is there everything a client on stage 3 «Печать есть» and later must have? */
export type GapsRow = { service?: string; status?: string; stampFile?: boolean; noPassport?: boolean; noCert?: boolean };

/** What is missing for a Ferienjob client who is already on stage 3 or further (empty = all in place). */
export function stageGaps(c: GapsRow): string[] {
  if (serviceOf(c.service) !== "ferienjob" || !STAMP_STAGES.includes(c.status ?? "")) return [];
  return [!c.stampFile && "декларации с печатью", c.noPassport && "паспорта", c.noCert && "справки"].filter(Boolean) as string[];
}

/** «Деканат не ставит печать» — the client waits for us. */
/** Row colour in client lists: orange — dean won't stamp, blue — waiting for the dean, green — signed, white — nothing yet. */
export function rowTone(status?: string | null, dean?: boolean, noStampFile?: boolean): { cls: string; title: string } {
  if (dean) return { cls: "border-l-4 border-l-orange-500 bg-orange-50", title: "Деканат не ставит печать — ждут нашего действия" };
  const st = status ?? "waiting_data";
  if (st === "waiting_data") return { cls: "border-l-4 border-l-transparent", title: "Документы и анкета" };
  if (st === "declaration_ready") return { cls: "border-l-4 border-l-blue-500 bg-blue-50", title: "Ждут подпись и печать декана" };
  // Stage says «печать есть», but a required document is not in the cabinet (stamped declaration, passport or certificate).
  if (noStampFile) return { cls: "border-l-4 border-l-red-500 bg-red-50", title: "Этап дальше печати, но в кабинете не хватает документов" };
  return { cls: "border-l-4 border-l-emerald-500 bg-emerald-50", title: "Подпись и печать есть" };
}

/** Colour legend above client lists. */
export function RowLegend() {
  const items = [
    ["bg-orange-500", "декан не ставит печать — ждут нас"],
    ["bg-blue-500", "ждут печать декана"],
    ["bg-emerald-500", "подпись и печать есть"],
    ["bg-red-500", "этап с печатью, а документов не хватает"],
    ["border border-line bg-white", "документы и анкета"],
  ];
  return (
    <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
      {items.map(([c, t]) => (
        <span key={t} className="inline-flex items-center gap-1.5">
          <span className={`h-2.5 w-2.5 rounded-full ${c}`} />
          {t}
        </span>
      ))}
    </div>
  );
}

export function DeanBadge() {
  return (
    <span
      title="Деканат не ставит печать — клиент ждёт нашего действия"
      className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-orange-300 bg-orange-50 px-2 py-0.5 text-[12px] font-semibold text-orange-700"
    >
      <span className="h-2 w-2 rounded-full bg-orange-500" />
      Нет печати
    </span>
  );
}

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <h1 className="text-[26px] font-bold sm:text-[30px]">{title}</h1>
      {children}
    </div>
  );
}

export function FilterTabs({ base, current, items, param = "status" }: { base: string; current?: string; items: { value: string; title: string }[]; param?: string }) {
  const all = [{ value: "", title: "Все" }, ...items];
  return (
    <div className="mb-5 flex flex-wrap gap-2">
      {all.map((i) => (
        <a
          key={i.value || "all"}
          href={i.value ? `${base}?${param}=${i.value}` : base}
          className={clsx(
            "rounded-full border px-3.5 py-1.5 text-[14px] font-medium",
            (current ?? "") === i.value ? "border-brand bg-brand text-white" : "border-line bg-white hover:border-brand"
          )}
        >
          {i.title}
        </a>
      ))}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="card p-8 text-center text-[15px] text-muted">{children}</div>;
}

export function fmtDate(iso?: string | null, withTime = true) {
  if (!iso) return "—";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Asia/Almaty",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(withTime && iso.length > 10 ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(d);
}

/**
 * WhatsApp chat with a number, in WhatsApp Web (the team works there, WhatsApp Business in the browser).
 * Optional text is pre-filled. Links open in one reused tab (target WA_TARGET), not a new tab each time.
 */
export function waLink(phone?: string, text?: string) {
  const d = (phone ?? "").replace(/\D/g, "").replace(/^8(\d{10})$/, "7$1");
  if (d.length < 11) return null;
  return `https://web.whatsapp.com/send?phone=${d}${text ? `&text=${encodeURIComponent(text)}` : ""}`;
}
export const WA_TARGET = "alemway-whatsapp";

/** Where the client is in the process — the same steps the client sees in the cabinet. */
export function clientProgress(service: string | undefined, status: string | undefined) {
  const p = pipelineState(serviceOf(service), status as CabinetStatus | undefined);
  const tone: Tone = p.rejected ? "red" : p.finished ? "green" : p.current.who === "client" ? "amber" : "blue";
  return {
    step: p.finished ? p.steps.length : p.index + 1,
    total: p.steps.length,
    label: p.rejected ? "Отказ" : p.finished ? "Завершено ✅" : p.current.title.ru,
    next: p.next?.title.ru ?? null,
    who: p.current.who,
    tone,
  };
}

export function Progress({ service, status }: { service?: string; status?: string }) {
  const p = clientProgress(service, status);
  return (
    <div className="flex min-w-0 max-w-full flex-wrap items-center gap-x-2.5 gap-y-1.5">
      <div className="flex shrink-0 gap-1" aria-hidden>
        {Array.from({ length: p.total }, (_, i) => (
          <span key={i} className={clsx("h-1.5 w-3.5 rounded-full sm:w-5", i < p.step ? (p.tone === "green" ? "bg-accent" : p.tone === "red" ? "bg-red-500" : "bg-brand") : "bg-line")} />
        ))}
      </div>
      <Badge tone={p.tone} className="max-w-full !whitespace-normal sm:min-w-[210px]">
        {p.step}/{p.total} · {p.label}
      </Badge>
      {p.next && <span className="hidden text-[12.5px] text-muted 2xl:inline">→ {p.next}</span>}
    </div>
  );
}

export const SERVICE_SHORT: Record<string, string> = { ferienjob: "🇩🇪 Германия", keta: "🇰🇷 K-ETA" };
