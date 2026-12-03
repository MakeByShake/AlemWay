import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import type { SanityClient } from "next-sanity";
import { getWriteClient } from "@/sanity/client";
import { siteUrl } from "@/lib/i18n-content";
import type { CabinetData, CabinetStatus, FileKind, ServiceId } from "./fields";
import type { Payment, PlanItem } from "./payments";
import type { AiCheck } from "@/lib/ai/declaration";

export const CABINET_COOKIE = "aw_cabinet";
export { CABINET_SUPPORT_WHATSAPP } from "./fields";
export const CABINET_COOKIE_MAX_AGE = 60 * 60 * 24 * 180; // 180 days

export type DeanIssue = {
  uni: string;
  faculty: string;
  group: string;
  reason: string;
  phone?: string;
  /** Name of the dean / the person at the dean's office. */
  deanName?: string;
  at: string;
  /** Team member who typed it in (when the client sent it in WhatsApp); empty = the client wrote it in the cabinet. */
  addedBy?: string;
  resolvedAt?: string;
  resolvedBy?: string;
};

/** Extra contact of a client: mother, father, a second number… */
export type ExtraContact = { _key: string; label: string; phone: string };

export type StoredFile = { path: string; name: string; contentType: string; size: number; uploadedAt: string };

export type Cabinet = {
  _id: string;
  number?: number;
  /** baybol — sold by our team but works under Baybol: kept apart (no number, not in our finance/sheets). */
  group?: "old" | "new" | "baybol";
  _rev?: string;
  status?: CabinetStatus;
  clientName?: string;
  clientPhone?: string;
  data?: CabinetData;
  files?: Partial<Record<FileKind, StoredFile>>;
  declarationDate?: string;
  submittedAt?: string;
  signedAt?: string;
  service?: ServiceId;
  ketaValidUntil?: string;
  zavReceivedAt?: string;
  /** Attached employer (`employers.<uuid>`); employerName is its name shown to the client. */
  employer?: string;
  employerName?: string;
  workCity?: string;
  workPosition?: string;
  workFrom?: string;
  workTo?: string;
  clientMessage?: string;
  manager?: string;
  managerName?: string;
  /** Who sold the client (often «Отдел продаж»); they see the client too. */
  /** Friends who travel together share the same group id. */
  party?: string;
  seller?: string;
  sellerName?: string;
  price?: number;
  payments?: Payment[];
  /** Discount off the price, ₸, and why. */
  discount?: number;
  discountNote?: string;
  /** Payment plan: parts with due dates (prepayment, rest, debt…). */
  plan?: PlanItem[];
  aiCheck?: AiCheck;
  /** Team's document check («Проверка» in the admin): ✓ / ✗ with a reason per file. */
  review?: { docs?: Partial<Record<FileKind, { ok: boolean; note?: string; at: string; by?: string }>>; doneAt?: string; doneBy?: string; result?: "ok" | "problems" };
  /** Questionnaire fields the team corrected in the admin: they win over the documents in the declaration. */
  teamEdited?: string[];
  /** Old client moved to the new form (06/2026): the questionnaire was reset and must be filled in again. */
  /** Client says the dean's office won't sign and stamp the declaration. */
  deanIssue?: DeanIssue;
  /** Date (YYYY-MM-DD) by which the client must hand in the documents and the signed declaration; ends at 23:59 Almaty. */
  deadline?: string;
  /** Team allowed a Russian/Kazakh enrollment certificate for the declaration (the English one comes later). */
  enrollmentAnyLang?: boolean;
  /** Team allowed the declaration without any certificate (the client types the study data in the questionnaire). */
  noEnrollment?: boolean;
  /** Client sent the stamped declaration while the passport or certificate was missing: stage 3 comes once they are uploaded. */
  signedSentAt?: string;
  /** More phone numbers besides the main one (parents, a second number). */
  contacts?: ExtraContact[];
  reform?: boolean;
  reformAt?: string;
  /** Files set aside when the questionnaire was reset (kept, not deleted). */
  archivedFiles?: (StoredFile & { kind: string; archivedAt: string })[];
};

const PROJECTION = `{_id, number, group, _rev, service, status, clientName, clientPhone, data, files, declarationDate, submittedAt, signedAt, signedSentAt,
  zavReceivedAt, employer, employerName, workCity, workPosition, workFrom, workTo, clientMessage, ketaValidUntil, manager, managerName, seller, sellerName, party, teamEdited, deanIssue, reform, reformAt, archivedFiles, deadline, enrollmentAnyLang, noEnrollment, contacts, price, discount, discountNote, plan, payments, aiCheck, review}`;

export function writeClient(): SanityClient {
  const c = getWriteClient();
  if (!c) throw new Error("Sanity write client is not configured");
  return c;
}

/** Login key for the client link: 32 random bytes, only its SHA-256 hash is stored. */
export function newLoginToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashToken(token), link: `${siteUrl()}/c/${token}` };
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export const isTokenShape = (t: string) => /^[A-Za-z0-9_-]{43}$/.test(t);

export function newCabinetId() {
  // The dot keeps the document out of the public API of the (public) dataset.
  return `cabinets.${randomUUID()}`;
}

export async function findCabinetByToken(token: string): Promise<Cabinet | null> {
  if (!isTokenShape(token)) return null;
  // Earlier links keep working too (extraTokenHashes): a new link never locks the client out.
  return writeClient().fetch<Cabinet | null>(
    `*[_type == "cabinet" && (tokenHash == $h || $h in extraTokenHashes) && !(_id in path("drafts.**"))][0]${PROJECTION}`,
    { h: hashToken(token) }
  );
}

/** A new login link for a cabinet; the previous links (up to 5) stay valid. Returns the fields to save.
 * The link itself is kept too (admin-only document) so the team can always copy it from the card. */
export async function freshLink(id: string) {
  const cur = await writeClient().fetch<{ tokenHash?: string; extraTokenHashes?: string[] } | null>(`*[_id == $id][0]{tokenHash, extraTokenHashes}`, { id });
  const { hash, link } = newLoginToken();
  const keep = [cur?.tokenHash, ...(cur?.extraTokenHashes ?? [])].filter((h): h is string => Boolean(h) && h !== hash).slice(0, 5);
  return { link, set: { tokenHash: hash, extraTokenHashes: keep, loginLink: link, linkCreatedAt: new Date().toISOString() } };
}

/** The cabinet of the current visitor (from the httpOnly cookie), or null. */
export async function currentCabinet(): Promise<Cabinet | null> {
  const token = (await cookies()).get(CABINET_COOKIE)?.value;
  if (!token) return null;
  return findCabinetByToken(token);
}

/** Published cabinet by id, or its draft if the manager has unpublished edits (used for the declaration). */
export async function getCabinet(id: string, preferDraft = false): Promise<Cabinet | null> {
  const c = writeClient();
  if (preferDraft) {
    const draft = await c.fetch<Cabinet | null>(`*[_id == $id][0]${PROJECTION}`, { id: `drafts.${id}` });
    if (draft) return { ...draft, _id: id };
  }
  return c.fetch<Cabinet | null>(`*[_id == $id && _type == "cabinet"][0]${PROJECTION}`, { id });
}

/**
 * Sets fields on the published cabinet and on the manager's draft, if one is open.
 * Otherwise publishing an older draft in the Studio would wipe what the client just sent.
 */
export async function patchCabinet(id: string, set: Record<string, unknown>, unset: string[] = []) {
  const c = writeClient();
  const draftId = `drafts.${id}`;
  const hasDraft = Boolean(await c.fetch(`defined(*[_id == $id][0]._id)`, { id: draftId }));
  const apply = (p: ReturnType<SanityClient["patch"]>) => {
    const q = p.setIfMissing({ data: {}, files: {} }).set(set);
    return unset.length ? q.unset(unset) : q;
  };
  const tx = c.transaction().patch(apply(c.patch(id)));
  if (hasDraft) tx.patch(apply(c.patch(draftId)));
  await tx.commit({ visibility: "sync" });
}

export const cabinetAdminUrl = (id: string) => `${siteUrl()}/admin/clients/${id}`;

/** «Менеджер: …» line for Telegram messages about a client. */
export const managerLine = (cab: Pick<Cabinet, "managerName">) => `<b>Менеджер:</b> ${cab.managerName ? cab.managerName.replace(/[<>&]/g, "") : "не назначен"}`;

export function displayName(cab: Cabinet) {
  const n = [cab.data?.firstName, cab.data?.lastName].filter(Boolean).join(" ");
  return n || cab.clientName || "Без имени";
}
