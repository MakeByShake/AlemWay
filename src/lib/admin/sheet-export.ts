import "server-only";
import { latinName } from "@/lib/translit";
import { createHmac, timingSafeEqual } from "node:crypto";
import { writeClient } from "@/lib/cabinet/server";
import { NO_UNI, uniShort } from "@/lib/admin/universities";
import { shareUrl, type ShareKind } from "@/lib/cabinet/share";

/**
 * Data for the team's Google Sheet («Alemway» tab): one row per Germany client, keyed by phone.
 * The Apps Script in the sheet fetches this every 10 minutes and updates only these columns.
 */

export type SheetCell = { v: string; link?: string; bg?: string; color?: string; bold?: boolean };
export type SheetRow = { key: string; cells: Record<string, SheetCell> };

/** Secret part of the export URL (derived from the admin secret, so no extra setting is needed). */
export function sheetKey() {
  const s = process.env.ADMIN_SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("ADMIN_SESSION_SECRET is not set");
  return createHmac("sha256", s).update("sheet-export-v1").digest("base64url").slice(0, 32);
}
export function checkSheetKey(k: string) {
  const a = Buffer.from(sheetKey());
  const b = Buffer.from(k);
  return a.length === b.length && timingSafeEqual(a, b);
}

const STAGE: Record<string, [string, string]> = {
  waiting_data: ["1. Анкета и документы", "#F2F2F2"],
  declaration_ready: ["2. Подпись декана", "#FFF4CC"],
  signed_uploaded: ["3. Проверить и отдать партнёру", "#D6E8FF"],
  sent_partner: ["4. У партнёра, ждём ZAV", "#E8DDFB"],
  zav_received: ["5. ZAV получен", "#D9F2E1"],
  visa_applying: ["6. Подача на визу", "#D9F2E1"],
  visa_received: ["7. Виза есть", "#C6EBD2"],
  done: ["8. Улетел", "#C6EBD2"],
};
const ORDER = Object.keys(STAGE);
const MALE = new Set("merab vadim alan mukhammed nursultan farrukh alisher semyon yelaman мади margulan medeu danial damir aidaulet alikhan adilbek султанбек нурадил taimas ерасыл ansar adilkhan serik elbek nursat ерназар".split(" "));
const FEMALE = new Set("madina raushan ayaulym aiaru amina zhanel darina aisha assel moldir торгын дана назерке эвелина акниет".split(" "));

const de = (iso?: string) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10).split("-").reverse().join(".") : "");
const digits = (p?: string) => (p ?? "").replace(/\D/g, "").slice(-10);
const phone = (p?: string) => {
  const d = digits(p);
  return d.length === 10 ? `+7 ${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 8)} ${d.slice(8)}` : (p ?? "");
};
const caps = (s: string) => (s && s === s.toUpperCase() ? s.charAt(0) + s.slice(1).toLowerCase() : s);

type Row = {
  _id: string;
  number?: number;
  status?: string;
  clientName?: string;
  clientPhone?: string;
  employerName?: string;
  zavReceivedAt?: string;
  dean?: boolean;
  data?: Record<string, string>;
  archivedData?: Record<string, string>;
  files?: Record<string, { path?: string } | null>;
  checks?: string[];
  ai?: { txtfPersonVorname?: string; txtfPersonNachname?: string };
};

/**
 * The partner takes only students whose holidays start no later than 4 June (their request, 23.11.2026).
 * Compared by month and day, so a wrong year typed by the client doesn't matter. No date yet → not sent:
 * the client appears in the sheet by itself once the questionnaire has a fitting date.
 */
export const PARTNER_LAST_BREAK_START = "06-04";
const fitsPartner = (breakFrom?: string) => !!breakFrom && /^\d{4}-\d{2}-\d{2}$/.test(breakFrom) && breakFrom.slice(5) <= PARTNER_LAST_BREAK_START;

/** The client has sent the stamped declaration (stage 3 or later) — the rest are still waiting for the dean. */
const isStamped = (c: Row) => !c.dean && ORDER.indexOf(c.status ?? "waiting_data") >= 2;

/**
 * Partner sheet: rows to show, and phone keys of our clients to take out of this tab.
 * part «ready» — declaration already stamped, «pending» — not stamped yet, «all» — both (old single-tab script).
 */
export async function sheetRows(base = "https://alemway.kz", part: "all" | "ready" | "pending" = "all"): Promise<{ rows: SheetRow[]; remove: string[] }> {
  const list = await writeClient().fetch<Row[]>(
    `*[_type == "cabinet" && !(_id in path("drafts.**")) && coalesce(group, "new") != "baybol" && coalesce(service, "ferienjob") == "ferienjob"] | order(coalesce(number, 0) asc){
      _id, number, status, clientName, clientPhone, employerName, zavReceivedAt, data, archivedData, files,
      "dean": defined(deanIssue) && !defined(deanIssue.resolvedAt), "checks": aiCheck.checks,
      "ai": aiCheck.fields{txtfPersonVorname, txtfPersonNachname}
    }`
  );
  const out: SheetRow[] = [];
  const remove: string[] = [];
  for (const c of list) {
    const d = { ...Object.fromEntries(Object.entries(c.archivedData ?? {}).filter(([, v]) => v)), ...Object.fromEntries(Object.entries(c.data ?? {}).filter(([, v]) => v)) };
    if (!fitsPartner(d.breakFrom) || (part !== "all" && isStamped(c) !== (part === "ready"))) {
      const k = digits(c.clientPhone || d.phone);
      if (k.length >= 10) remove.push(k);
      continue;
    }
    let first = caps((c.ai?.txtfPersonVorname || d.firstName || "").trim());
    let last = caps((c.ai?.txtfPersonNachname || d.lastName || "").trim());
    if (!first && !last) {
      const parts = (c.clientName ?? "").trim().split(/\s+/);
      if (parts.length >= 2) [last, first] = parts;
      else first = parts[0] ?? "";
    }
    if (/^(бла|тест|test)?$/i.test(first) && /^(бла|тест|test)?$/i.test(last)) continue;
    // Partners see names in Latin only.
    first = latinName(first);
    last = latinName(last);
    const key = digits(c.clientPhone || d.phone);
    if (key.length < 10) continue;

    const st = c.status ?? "waiting_data";
    const step = Math.max(ORDER.indexOf(st), 0);
    const has = (k: string) => Boolean(c.files?.[k]?.path);
    const link = (k: ShareKind) => (has(k) ? shareUrl(base, c._id, k) : undefined);
    const pno = (c.checks ?? []).join(" ").match(/[Пп]аспорт[^.]{0,20}?\b([A-Z]?\d{7,9})\b/)?.[1] ?? "";

    const sl = last.toLowerCase();
    const fl = first.toLowerCase();
    const sex = /(ova|eva|yeva|ina|kyzy|qyzy|kizi|ова|ева|ина|қызы|кызы)$/.test(sl)
      ? "weiblich"
      : /(ov|ev|yev|in|uly|ul|ugli|ов|ев|ин|ұлы|улы)$/.test(sl)
        ? "männlich"
        : MALE.has(fl)
          ? "männlich"
          : FEMALE.has(fl)
            ? "weiblich"
            : "";

    let lic = (d.driverLicense ?? "").trim();
    lic = /^[BbВв]$/.test(lic) ? "B" : /^(нет|-|i)$/i.test(lic) ? "" : lic;
    if (d.licenseStatus === "none") lic = "Нет";
    else if (d.licenseStatus === "soon" && !has("license")) lic = `получает${d.licenseReady ? ` (${d.licenseReady})` : ""}`;
    else if (!lic && has("license")) lic = "есть";

    const imma: SheetCell = c.dean
      ? { v: "❗ декан не ставит печать", bg: "#FFD8B0", color: "#B54708", bold: true }
      : step >= 2 || has("signed")
        ? { v: "Imma (подписана)", link: link("signed") ?? link("declaration") }
        : has("declaration")
          ? { v: "Imma (ждём подпись)", link: link("declaration") }
          : { v: "" };

    const cells: Record<string, SheetCell> = {
      Vorname: { v: first, bold: true },
      Handynummer: { v: phone(c.clientPhone || d.phone) },
      Familienname: { v: last, bold: true },
      Geschlecht: sex ? { v: sex, bg: sex === "weiblich" ? "#F8D7DA" : "#D6E4F5", color: sex === "weiblich" ? "#9B1C31" : "#1F4E9C" } : { v: "" },
      Empfang: { v: "Казахстан", bg: "#D6E4F5", color: "#1F4E9C" },
      "Bescheinigung Uebersetzung": { v: has("enrollment") ? "Справка EN" : "", link: link("enrollment") },
      Arbeitgeber: { v: c.employerName ?? "" },
      "Ferien ab": { v: de(d.breakFrom) },
      "Ferien bis": { v: de(d.breakTo) },
      "Текущий уровень": { v: STAGE[st]?.[0] ?? st, bg: STAGE[st]?.[1] },
      Passnummer: { v: pno },
      Geburstdatum: { v: de(d.birthDate) },
      Reisepass: { v: has("passport") ? (pno ? `Reisepass ${pno}` : "Reisepass") : "", link: link("passport") },
      Führerschein: { v: lic, link: link("license") },
      "Bescheinigung Original": { v: has("enrollment") ? "Справка" : "", link: link("enrollment") },
      Imma: imma,
      ZAV: step >= 4 ? { v: `✓ ${de(c.zavReceivedAt)}`.trim(), link: link("zav"), color: "#0A7A42", bold: true } : { v: "" },
    };
    out.push({ key, cells });
  }
  return { rows: out, remove };
}


// ---------- Team sheet «wt 2027 AlemWay» → tab «Клиенты» (simple colour view) ----------

const TEAM_STAGE: Record<string, [string, string, string]> = {
  waiting_data: ["1. Анкета и документы", "клиент", "#F2F2F2"],
  declaration_ready: ["2. Подпись декана", "клиент", "#FFF4CC"],
  signed_uploaded: ["3. Проверить и отдать партнёру", "МЫ", "#D6E8FF"],
  sent_partner: ["4. У партнёра, ждём ZAV", "партнёр", "#E8DDFB"],
  zav_received: ["5. ZAV получен", "МЫ", "#D9F2E1"],
  visa_applying: ["6. Подача на визу", "МЫ", "#D9F2E1"],
  visa_received: ["7. Виза есть", "—", "#C6EBD2"],
  done: ["8. Улетел", "—", "#C6EBD2"],
};
const UNI: [RegExp, string][] = [
  [/al-?farabi|аль-?фараби|казну\b/i, "КазНУ"], [/abai|абай|педагогическ/i, "КазНПУ им. Абая"], [/information technolog|iitu|информационных технолог/i, "МУИТ (IITU)"],
  [/narxoz/i, "Narxoz"], [/\bsdu\b/i, "SDU"], [/saginov|сагинов|караганд.*технич/i, "КарТУ им. Сагинова"], [/civil aviation|гражданской авиац/i, "Академия ГА"],
  [/gumilyov|гумил/i, "ЕНУ им. Гумилёва"], [/international business|сагадиев|международного бизнеса/i, "УМБ"], [/aktobe regional|zhubanov|жубанов/i, "АРУ им. Жубанова"],
  [/south kazakhstan medical|юкма|южно.?казахстанская медицинская/i, "ЮКМА"], [/technology and business|технологий и бизнеса|кулажанов/i, "КазУТБ"], [/ауэс|энергетики/i, "АУЭС"],
  [/мирас|miras/i, "Мирас"], [/satbayev|сатпаев/i, "Satbayev University"], [/поспелов|медицин.*караганд|қарағанды медицин/i, "КМУ (Караганда)"],
  [/казнму|асфендиярова/i, "КазНМУ"], [/astana international/i, "AIU (Астана)"], [/атырау|досмухамедов/i, "АУ им. Досмухамедова"], [/almaty technological|алматинский технологич|\bату\b/i, "АТУ"],
];
const shortUni = (v?: string) => {
  for (const [re, s] of UNI) if (re.test(v ?? "")) return s;
  return (v ?? "").replace(/(Non-Profit )?JSC|НАО|АО|["«»]/g, "").trim().slice(0, 28);
};

type TeamRow = Row & { party?: string; aiStatus?: string; missing?: string[]; von?: string; bis?: string; uniAi?: string };

/** Holidays as in the declaration we made (DD.MM.YYYY), else as in the questionnaire; odd ones get flagged. */
function teamBreak(c: TeamRow, d: Record<string, string>) {
  const ok = (v?: string) => (v && /^\d{2}\.\d{2}\.\d{4}$/.test(v) ? v : "");
  const from = (c.files?.declaration?.path && ok(c.von)) || de(d.breakFrom);
  const to = (c.files?.declaration?.path && ok(c.bis)) || de(d.breakTo);
  if (!from || !to) return { text: "", odd: false };
  const t = (v: string) => Date.UTC(+v.slice(6, 10), +v.slice(3, 5) - 1, +v.slice(0, 2));
  const days = Math.round((t(to) - t(from)) / 864e5) + 1;
  // Not 2027, under 60 or over 110 days — almost always a mistake in the questionnaire or the certificate.
  const odd = !from.endsWith(".2027") || !to.endsWith(".2027") || !(days >= 60 && days <= 110);
  return { text: `${from} – ${to}`, odd };
}

/**
 * part «late»: only students who already have a declaration but whose holidays start after 4 June —
 * the partner doesn't take them (tab «После 4 июня» in our sheet).
 */
export async function teamSheetRows(base = "https://alemway.kz", part: "all" | "late" = "all"): Promise<SheetRow[]> {
  const list = await writeClient().fetch<TeamRow[]>(
    `*[_type == "cabinet" && !(_id in path("drafts.**")) && coalesce(group, "new") != "baybol" && coalesce(service, "ferienjob") == "ferienjob"] | order(coalesce(number, 0) asc){
      _id, number, status, clientName, clientPhone, data, archivedData, files, party,
      "dean": defined(deanIssue) && !defined(deanIssue.resolvedAt), "aiStatus": aiCheck.status, "missing": aiCheck.missing,
      "von": aiCheck.fields.dateStudiumFerienVon, "bis": aiCheck.fields.dateStudiumFerienBis, "uniAi": aiCheck.fields.txtfDritteName
    }`
  );
  const nameOf = (c: TeamRow) => {
    const n = (c.clientName ?? "").replace(/\s+/g, " ").trim();
    const full = [c.data?.lastName, c.data?.firstName].filter(Boolean).join(" ").trim();
    return n.split(" ").length >= 2 || !full ? n : full;
  };
  const out: (SheetRow & { uni: string; n: number; stamped: boolean })[] = [];
  for (const c of list) {
    const name = latinName(nameOf(c));
    if (/^(бла|тест|test)(\s|$)/i.test(name)) continue;
    const d = { ...Object.fromEntries(Object.entries(c.archivedData ?? {}).filter(([, v]) => v)), ...Object.fromEntries(Object.entries(c.data ?? {}).filter(([, v]) => v)) };
    const key = digits(c.clientPhone || d.phone);
    if (key.length < 10) continue;
    const st = c.status ?? "waiting_data";
    const [title, who, color] = TEAM_STAGE[st] ?? [st, "", "#FFFFFF"];
    const step = Math.max(ORDER.indexOf(st), 0);
    if (part === "late" && (fitsPartner(d.breakFrom) || (step < 1 && !c.files?.declaration?.path))) continue;
    const bg = c.dean ? "#FFD8B0" : color;
    const dean = c.dean ? "❗ не ставит" : step >= 2 ? "✓ есть" : c.files?.declaration?.path ? "ждём" : "—";
    // The file behind «Декан»: the stamped declaration, else the one waiting for the stamp.
    const deanFile: ShareKind | undefined = c.files?.signed?.path && step >= 2 ? "signed" : c.files?.declaration?.path ? "declaration" : undefined;
    const mates = list.filter((x) => c.party && x.party === c.party && x._id !== c._id).map((x) => (x.data?.firstName || nameOf(x).split(" ").pop() || "").trim());
    let lic = (d.driverLicense ?? "").trim();
    lic = /^[BbВв]$/.test(lic) ? "B" : /^(нет|-|i)$/i.test(lic) ? "" : lic;
    if (d.licenseStatus === "soon" && !c.files?.license?.path) lic = "получает";
    const note = c.aiStatus === "НЕ ГОТОВО" && c.missing?.length ? `Нет: ${c.missing[0].split(/[:—(.]/)[0].trim().slice(0, 40)}` : "";
    const city = (d.city ?? "").replace(/^Г\.\s*/i, "").replace("Almaty", "Алматы").replace("Astana", "Астана").trim();
    const cell = (v: string, extra: Partial<SheetCell> = {}): SheetCell => ({ v, bg, ...extra });
    const br = teamBreak(c, d);
    const uni = uniShort(c.uniAi?.trim() || d.uniName);
    out.push({
      key,
      uni,
      n: c.number ?? 0,
      stamped: !c.dean && step >= 2,
      cells: {
        "№": cell(String(c.number ?? "")),
        "ФИО": cell(name, { bold: true }),
        "Телефон": cell(d.phone || c.clientPhone ? `8 ${key.slice(0, 3)} ${key.slice(3, 6)} ${key.slice(6, 8)} ${key.slice(8)}` : ""),
        "Этап": cell(title),
        "Чья очередь": cell(who, who === "МЫ" ? { bold: true, color: "#1F4FD1" } : {}),
        "Декан": cell(dean, { ...(c.dean ? { bold: true, color: "#B54708" } : {}), ...(deanFile ? { link: shareUrl(base, c._id, deanFile) } : {}) }),
        "Каникулы 2027": cell(br.text, br.odd ? { bold: true, color: "#C00000" } : {}),
        "Вуз": cell(uni === NO_UNI ? "" : uni),
        "Город": cell(city),
        "Дата рожд.": cell(de(d.birthDate)),
        "Права": cell(lic),
        "Едет с": cell(mates.join(", ")),
        "Заметка": cell(note),
        "CRM": cell("открыть", { link: `${base}/admin/clients/${c._id}` }),
      },
    });
  }
  // Students of one university stand together: biggest universities first, unknown at the end, by number inside.
  const size = new Map<string, number>();
  for (const r of out) size.set(r.uni, (size.get(r.uni) ?? 0) + 1);
  const rank = (u: string) => (u === NO_UNI ? -1 : size.get(u)!);
  // «После 4 июня»: those with the dean's stamp first, as one block.
  out.sort((a, b) => (part === "late" ? Number(b.stamped) - Number(a.stamped) : 0) || rank(b.uni) - rank(a.uni) || a.uni.localeCompare(b.uni, "ru") || a.n - b.n);
  return out.map(({ key, cells }) => ({ key, cells }));
}

// ---------- «Не ставят печать» tab: our clients whose dean's office won't sign ----------

type DeanRow = { _id: string; number?: number; clientName?: string; clientPhone?: string; data?: Record<string, string>; deanIssue?: { uni?: string; faculty?: string; group?: string; reason?: string; phone?: string; deanName?: string; at?: string; resolvedAt?: string } };

export async function deanSheetRows(): Promise<SheetRow[]> {
  const list = await writeClient().fetch<DeanRow[]>(
    `*[_type == "cabinet" && !(_id in path("drafts.**")) && coalesce(group, "new") != "baybol" && (defined(deanIssue) || readiness == "minus")] | order(coalesce(number, 0) asc){_id, number, clientName, clientPhone, data, deanIssue, readiness}`
  );
  return list
    .map((c) => {
      const d = c.data ?? {};
      const i = c.deanIssue ?? {};
      const key = digits(c.clientPhone || d.phone);
      const name = latinName([d.lastName, d.firstName].filter(Boolean).join(" ") || (c.clientName ?? ""));
      // Marked «−» by the team without the client's report: still open, no details yet.
      const markOnly = !c.deanIssue;
      const done = !markOnly && Boolean(i.resolvedAt);
      const bg = done ? "#D9F2E1" : "#FFD8B0";
      return {
        key,
        cells: {
          "ФИО": { v: name, bold: true, bg },
          "Номер клиента": { v: phone(c.clientPhone || d.phone), bg },
          "Университет": { v: shortUni(i.uni || d.uniName) || (i.uni ?? ""), bg },
          "Факультет / группа": { v: [i.faculty, i.group].filter(Boolean).join(", "), bg },
          // A cell starting with «+» would become a formula (#ERROR!) in Google Sheets.
          "Декан / телефон деканата": { v: [i.deanName, i.phone && `тел. ${i.phone}`].filter(Boolean).join(", "), bg },
          "Почему не ставят": { v: markOnly ? "отметка команды «−» (декан не ставит печать)" : (i.reason ?? ""), bg },
          "Чей клиент": { v: "AlemWay", bold: true, bg },
          "Статус": { v: done ? `✓ решено ${de(i.resolvedAt)}` : markOnly ? "не решено" : `не решено (с ${de(i.at)})`, bg, bold: !done, color: done ? "#0A7A42" : "#B54708" },
        },
      };
    })
    .filter((r) => r.key.length === 10);
}
