import { NextResponse, type NextRequest } from "next/server";
import { isSameOrigin } from "@/lib/http";
import { FILE_LABELS, SERVICE_FILES, STAMP_STAGES, UPLOAD_KINDS, serviceOf, type UploadKind } from "@/lib/cabinet/fields";
import { currentCabinet, displayName, managerLine, patchCabinet } from "@/lib/cabinet/server";
import { fixesToDo, lockReason } from "@/lib/cabinet/upload-rules";
import { moveToStamp, stampGaps } from "@/lib/cabinet/stamp";
import { escapeHtml, sendTelegram } from "@/lib/telegram";
import { siteUrl } from "@/lib/i18n-content";
import { deleteFile } from "@/lib/cabinet/storage";
import { readUpload, storeCabinetFile } from "@/lib/cabinet/uploads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });

async function clientKind(req: NextRequest) {
  const cab = await currentCabinet();
  if (!cab) return { error: fail("unauthorized", 401) } as const;
  const kind = req.nextUrl.searchParams.get("kind") as UploadKind | null;
  if (!kind || !UPLOAD_KINDS.includes(kind) || !SERVICE_FILES[serviceOf(cab.service)].client.includes(kind)) return { error: fail("bad_kind") } as const;
  return { cab, kind } as const;
}

/** Client uploads: passport and certificate while filling in (and later, to add or replace them), then the signed declaration. */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return fail("forbidden", 403);
  const r = await clientKind(req);
  if ("error" in r) return r.error;
  const { cab, kind } = r;
  const locked = lockReason(cab, kind);
  if (locked) return fail(locked, 409);

  const up = await readUpload(req);
  if (!up.ok) return fail(up.error, up.status);
  const { file, cleanup } = await storeCabinetFile(cab, kind, up);

  // The signed declaration is only stored here; the client then presses «Отправить декларацию с печатью».
  await patchCabinet(cab._id, { [`files.${kind}`]: file });
  await cleanup();

  // The team asked to redo this file in «Проверка»: tell them the new one is in.
  const fix = fixesToDo(cab).find((x) => x.kind === kind);
  if (fix) {
    await sendTelegram([
      "<b>🔁 Клиент заменил документ после проверки</b>",
      "",
      `<b>Клиент:</b> ${escapeHtml(displayName(cab))}`,
      managerLine(cab),
      `<b>Документ:</b> ${escapeHtml(FILE_LABELS[kind].ru)}`,
      fix.note && `<b>Было:</b> ${escapeHtml(fix.note)}`,
      "",
      `🔍 <a href="${siteUrl()}/admin/review?id=${encodeURIComponent(cab._id)}">Проверить ещё раз</a>`,
    ]).catch(() => null);
  } else if (STAMP_STAGES.includes(cab.status ?? "")) {
    // Documents are open to the client after stage 3 too: the team learns that a file came in or changed late.
    await sendTelegram([
      `<b>📎 Клиент ${cab.files?.[kind]?.path ? "заменил" : "добавил"} документ после 3-го этапа</b>`,
      "",
      `<b>Клиент:</b> ${escapeHtml(displayName(cab))}`,
      managerLine(cab),
      `<b>Документ:</b> ${escapeHtml(FILE_LABELS[kind].ru)}`,
      "",
      `🔍 <a href="${siteUrl()}/admin/review?id=${encodeURIComponent(cab._id)}">Проверить</a>`,
    ]).catch(() => null);
  }

  // The stamped declaration was already sent and this was the last missing document: on to stage 3.
  let advanced = false;
  if (cab.status === "declaration_ready" && cab.signedSentAt && (cab.files?.signed?.path || kind === "signed") && !stampGaps(cab, kind).length) {
    await moveToStamp(cab);
    advanced = true;
  }

  return NextResponse.json({ ok: true, advanced, file: { name: file.name, size: file.size, uploadedAt: file.uploadedAt } });
}

/** Client deletes their own file (a wrong photo, an old certificate) while they could replace it anyway. */
export async function DELETE(req: NextRequest) {
  if (!isSameOrigin(req)) return fail("forbidden", 403);
  const r = await clientKind(req);
  if ("error" in r) return r.error;
  const { cab, kind } = r;
  const locked = lockReason(cab, kind, true);
  if (locked) return fail(locked, 409);
  const path = cab.files?.[kind]?.path;
  // No stamped scan any more: the «sent» mark goes too, the client sends the new one again.
  await patchCabinet(cab._id, {}, kind === "signed" ? [`files.${kind}`, "signedSentAt"] : [`files.${kind}`]);
  if (path) await deleteFile(path).catch(() => null);
  return NextResponse.json({ ok: true });
}
