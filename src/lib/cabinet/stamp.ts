import "server-only";
import { cabinetAdminUrl, displayName, managerLine, patchCabinet, type Cabinet } from "@/lib/cabinet/server";
import { FILE_LABELS, missingStampDocs, type FileKind } from "@/lib/cabinet/fields";
import { chatEvent } from "@/lib/chat/server";
import { escapeHtml, sendTelegram } from "@/lib/telegram";

/**
 * Stage 3 «Печать есть» needs the stamped declaration, the passport and the certificate. The client may send the stamped
 * declaration earlier (`signedSentAt`): then the stage moves by itself once the last missing document is uploaded.
 */

/** What is still missing; `extra` counts a file that is being uploaded right now. */
export const stampGaps = (cab: Cabinet, extra?: FileKind) => missingStampDocs(cab.service, (k) => k === extra || Boolean(cab.files?.[k]?.path), cab.noEnrollment);

/** The client sent the stamped declaration and every document is in: stage 3, a line in the chat, the team in Telegram. */
export async function moveToStamp(cab: Cabinet) {
  await patchCabinet(cab._id, { status: "signed_uploaded", signedAt: new Date().toISOString() }, ["signedSentAt"]);
  // The client did it themself: a line in the chat, without a «new message» mark.
  await chatEvent(cab._id, "stage", { arg: "signed_uploaded", silent: true });
  await sendTelegram([
    "<b>✅ Клиент сдал декларацию с печатью</b>",
    "",
    `<b>Клиент:</b> ${escapeHtml(displayName(cab))}`,
    managerLine(cab),
    "Деканат поставил подпись и печать, паспорт и справка тоже в кабинете. Следующий этап: проверить и отправить документы партнёру.",
    "",
    `📋 <a href="${cabinetAdminUrl(cab._id)}">Открыть клиента в админке</a>`,
  ]);
}

/** Sent the stamped declaration without all documents: stays on stage 2 until they come. */
export async function stampWaitsForDocs(cab: Cabinet, missing: FileKind[]) {
  await patchCabinet(cab._id, { signedSentAt: new Date().toISOString() });
  await sendTelegram([
    "<b>🕓 Клиент сдал декларацию с печатью, но не все документы</b>",
    "",
    `<b>Клиент:</b> ${escapeHtml(displayName(cab))}`,
    managerLine(cab),
    `<b>Нет:</b> ${missing.map((k) => escapeHtml(FILE_LABELS[k].ru)).join(", ")}`,
    "Клиент остаётся на 2-м этапе и перейдёт на 3-й сам, когда загрузит недостающее.",
    "",
    `📋 <a href="${cabinetAdminUrl(cab._id)}">Открыть клиента в админке</a>`,
  ]).catch(() => null);
}
