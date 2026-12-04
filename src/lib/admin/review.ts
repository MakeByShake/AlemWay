import "server-only";
import { writeClient, type StoredFile } from "@/lib/cabinet/server";
import type { FileKind } from "@/lib/cabinet/fields";

/**
 * «Проверка документов»: the team looks at all files of a client on one screen and marks each one by hand.
 * Marks live on the cabinet (`review`); a file uploaded again after its mark needs a new look.
 */

/** In the order they are checked. Required ones show a red «нет» when missing. */
export const REVIEW_DOCS: { kind: FileKind; title: string; required: boolean }[] = [
  { kind: "signed", title: "Декларация с подписью и печатью", required: true },
  { kind: "declaration", title: "Наша декларация (без печати)", required: true },
  { kind: "passport", title: "Загранпаспорт", required: true },
  { kind: "enrollment", title: "Справка с места учёбы", required: true },
  { kind: "contract", title: "Договор с клиентом", required: false },
  { kind: "calendar", title: "Академический календарь", required: false },
  { kind: "license", title: "Водительские права", required: false },
];

export const REVIEW_REASONS = ["Фото, а не скан", "В скане посторонние предметы (палец, фон и т.п.)", "Нет печати", "Нет подписи", "Не все страницы", "Плохо читается", "Не тот документ", "Данные не совпадают", "Срок истекает"];

export type DocMark = { ok: boolean; note?: string; at: string; by: string };
export type Review = { docs?: Partial<Record<FileKind, DocMark>>; doneAt?: string; doneBy?: string; result?: "ok" | "problems" };

export type ReviewClient = {
  _id: string;
  number?: number;
  clientName?: string;
  clientPhone?: string;
  status?: string;
  dean?: boolean;
  files?: Partial<Record<FileKind, StoredFile>>;
  review?: Review;
  f?: { uni?: string; von?: string; bis?: string; first?: string; last?: string; birth?: string; fach?: string };
  data?: { uniName?: string; breakFrom?: string; breakTo?: string };
};

export type ReviewTab = "todo" | "problems" | "done" | "nostamp";
export const REVIEW_TABS: { id: ReviewTab; title: string }[] = [
  { id: "todo", title: "С печатью — проверить" },
  { id: "problems", title: "Есть проблемы" },
  { id: "done", title: "Проверены ✓" },
  { id: "nostamp", title: "Печати ещё нет" },
];

const STAMPED = ["signed_uploaded", "sent_partner", "zav_received", "visa_applying", "visa_received", "done"];

/** The mark still counts: given after the file was uploaded. */
export const markFresh = (c: ReviewClient, kind: FileKind) => {
  const m = c.review?.docs?.[kind];
  const f = c.files?.[kind];
  return m && (!f?.uploadedAt || m.at >= f.uploadedAt) ? m : undefined;
};

export function tabOf(c: ReviewClient): ReviewTab {
  if (!STAMPED.includes(c.status ?? "")) return "nostamp";
  // A file changed after the check was finished → back to «проверить».
  const changed = REVIEW_DOCS.some((d) => c.files?.[d.kind]?.path && !markFresh(c, d.kind));
  if (!c.review?.doneAt || changed) return "todo";
  // Counted from today's marks, not the result saved at «Проверено»: once a redone file is marked ✓ and
  // nothing is ✗ or missing, the client moves to «Проверены» by itself.
  const bad = REVIEW_DOCS.some((d) => (c.files?.[d.kind]?.path ? markFresh(c, d.kind)?.ok === false : d.required));
  return bad ? "problems" : "done";
}

export async function reviewClients(): Promise<ReviewClient[]> {
  return writeClient().fetch<ReviewClient[]>(
    `*[_type == "cabinet" && !(_id in path("drafts.**")) && coalesce(group, "new") != "baybol" && coalesce(service, "ferienjob") == "ferienjob"
      && (status in $st || (status == "declaration_ready" && defined(files.declaration.path)))] | order(coalesce(number, 0) asc){
      _id, number, clientName, clientPhone, status, files, review, data{uniName, breakFrom, breakTo},
      "dean": defined(deanIssue) && !defined(deanIssue.resolvedAt),
      "f": aiCheck.fields{"uni": txtfDritteName, "von": dateStudiumFerienVon, "bis": dateStudiumFerienBis, "first": txtfPersonVorname, "last": txtfPersonNachname, "birth": datePersonGebDatum, "fach": txtfStudiumFach}
    }`,
    { st: STAMPED }
  );
}
