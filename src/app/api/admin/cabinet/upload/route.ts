import { NextResponse, type NextRequest } from "next/server";
import { adminAccess, adminError, canSeeCabinet } from "@/lib/admin-auth";
import { logActivity } from "@/lib/admin/activity";
import { FILE_LABELS, MANAGER_UPLOAD_KINDS, SERVICE_FILES, serviceOf, type CabinetStatus, type ManagerUploadKind, missingStampDocs } from "@/lib/cabinet/fields";
import { cabinetAdminUrl, managerLine, displayName, getCabinet, patchCabinet } from "@/lib/cabinet/server";
import { readUpload, storeCabinetFile } from "@/lib/cabinet/uploads";
import { missingAnketaFromDeclaration, readDeclarationFields } from "@/lib/cabinet/declaration";
import { chatEvent, declarationEvent } from "@/lib/chat/server";
import { escapeHtml, sendTelegram } from "@/lib/telegram";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ORDER: CabinetStatus[] = ["waiting_data", "declaration_ready", "signed_uploaded", "sent_partner", "zav_received", "visa_applying", "visa_received", "keta_applying", "keta_applied", "keta_approved", "done"];
/** Moves the status forward to `target`, never backwards. */
const atLeast = (current: CabinetStatus | undefined, target: CabinetStatus) =>
  ORDER.indexOf(current ?? "waiting_data") >= ORDER.indexOf(target) ? current! : target;

const ERRORS: Record<string, string> = {
  too_large: "Файл больше 4 МБ — сожмите его.",
  bad_type: "Подойдёт только PDF, JPG или PNG.",
  no_file: "Файл не выбран.",
  bad_request: "Не удалось прочитать файл.",
};

/**
 * Manager uploads a file into a client's cabinet from the Studio:
 * ZAV (moves the cabinet to «ZAV получен — контракт есть»), or a replacement for any client file.
 */
export async function POST(req: NextRequest) {
  const access = await adminAccess(req);
  if (!access) return adminError("Нет доступа. Войдите в админку заново.", 401);

  const id = (req.nextUrl.searchParams.get("id") ?? "").replace(/^drafts\./, "");
  const kind = req.nextUrl.searchParams.get("kind") as ManagerUploadKind;
  if (!id.startsWith("cabinets.") || !MANAGER_UPLOAD_KINDS.includes(kind)) return adminError("Некорректный запрос");
  const cab = await getCabinet(id);
  if (!cab) return adminError("Кабинет не найден", 404);
  if (!canSeeCabinet(access, cab)) return adminError("Этот клиент закреплён за другим сотрудником", 403);
  // «Отдел продаж» may upload only the contract (receipts go with payments).
  if (!access.full && kind !== "contract") return adminError("Отдел продаж может загружать только договор и чеки", 403);
  if (!SERVICE_FILES[serviceOf(cab.service)].all.includes(kind)) return adminError("Этот файл не относится к услуге кабинета");

  const up = await readUpload(req);
  if (!up.ok) return adminError(ERRORS[up.error] ?? "Ошибка загрузки", up.status);
  const { file, cleanup } = await storeCabinetFile(cab, kind, up);

  const surname = (cab.data?.lastName ?? "client").replace(/[^A-Za-z0-9-]/g, "") || "client";
  if (kind === "zav") file.name = `ZAV-${surname}.${up.ext}`;
  if (kind === "declaration") file.name = `ZAV-Declaration-${surname}.${up.ext}`;
  if (kind === "keta") file.name = `K-ETA-${surname}.${up.ext}`;

  const set: Record<string, unknown> = { [`files.${kind}`]: file };
  if (kind === "zav") Object.assign(set, { status: atLeast(cab.status, "zav_received"), zavReceivedAt: file.uploadedAt });
  if (kind === "declaration") set.status = atLeast(cab.status, "declaration_ready");
  // The stamped declaration moves the client to stage 3 only when the passport and certificate are in too; otherwise it is just stored.
  if (kind === "signed") {
    set.signedAt = file.uploadedAt;
    if (!missingStampDocs(cab.service, (k) => Boolean(cab.files?.[k]?.path), cab.noEnrollment).length) set.status = atLeast(cab.status, "signed_uploaded");
    // Counts as sent: stage 3 comes by itself when the passport / certificate is uploaded (by the client or the team).
    else if (cab.status === "declaration_ready") set.signedSentAt = file.uploadedAt;
  }
  // Approved K-ETA: always moves to «одобрено» (also after a mistaken «отказ»).
  if (kind === "keta") set.status = cab.status === "done" ? "done" : "keta_approved";
  // A declaration uploaded by hand: its field values fill the empty questionnaire fields.
  if (kind === "declaration" && up.type === "application/pdf") Object.assign(set, missingAnketaFromDeclaration(cab, await readDeclarationFields(new Uint8Array(up.buf))));
  // The client already sent the stamped declaration and waited for this document: on to stage 3.
  const unset: string[] = [];
  if ((kind === "passport" || kind === "enrollment") && cab.status === "declaration_ready" && cab.signedSentAt && cab.files?.signed?.path && !missingStampDocs(cab.service, (k) => k === kind || Boolean(cab.files?.[k]?.path), cab.noEnrollment).length) {
    Object.assign(set, { status: "signed_uploaded", signedAt: file.uploadedAt });
    unset.push("signedSentAt");
  }
  await patchCabinet(id, set, unset);
  await cleanup();
  // News for the client's chat.
  if (kind === "zav") await chatEvent(id, "zav", { doc: "zav", action: "download" });
  else if (kind === "keta") await chatEvent(id, "keta", { doc: "keta", action: "download" });
  else if (kind === "declaration") await declarationEvent(cab);
  else if ((kind === "signed" || kind === "passport" || kind === "enrollment") && set.status && set.status !== cab.status) await chatEvent(id, "stage", { arg: set.status as string });
  await logActivity({ login: access.login }, "file_upload", `загрузил(а) файл «${FILE_LABELS[kind]?.ru ?? kind}»`, cab);

  if (kind === "zav") {
    await sendTelegram([
      "<b>🎉 ZAV загружен — контракт есть</b>",
      "",
      `<b>Клиент:</b> ${escapeHtml(displayName(cab))}`,
      managerLine(cab),
      "Клиент увидит ZAV и данные о работе в своём кабинете.",
      "",
      `📋 <a href="${cabinetAdminUrl(id)}">Открыть кабинет в админке</a>`,
    ]);
  }
  if (kind === "keta") {
    await sendTelegram([
      "<b>🇰🇷 K-ETA одобрен</b>",
      "",
      `<b>Клиент:</b> ${escapeHtml(displayName(cab))}`,
      managerLine(cab),
      "Клиент увидит одобрение и сможет скачать его в кабинете.",
      "",
      `📋 <a href="${cabinetAdminUrl(id)}">Открыть кабинет в админке</a>`,
    ]);
  }
  // Stamped declaration stored, but the stage stays: tell the team what is still missing.
  const gaps = kind === "signed" && !set.status ? missingStampDocs(cab.service, (k) => Boolean(cab.files?.[k]?.path), cab.noEnrollment) : [];
  const note = gaps.length
    ? `Файл сохранён, но этап не сдвинут: в кабинете нет — ${gaps.map((k) => (k === "passport" ? "скана паспорта" : "справки")).join(", ")}. Когда их загрузят (клиент или вы), клиент сам перейдёт на 3-й этап.`
    : undefined;
  return NextResponse.json({ ok: true, status: set.status ?? cab.status, note });
}
