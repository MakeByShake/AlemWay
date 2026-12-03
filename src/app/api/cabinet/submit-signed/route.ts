import { NextResponse, type NextRequest } from "next/server";
import { isSameOrigin } from "@/lib/http";
import { missingStampDocs } from "@/lib/cabinet/fields";
import { cabinetAdminUrl, currentCabinet, displayName, managerLine, patchCabinet } from "@/lib/cabinet/server";
import { chatEvent } from "@/lib/chat/server";
import { escapeHtml, sendTelegram } from "@/lib/telegram";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Client sends the declaration with the dean's signature and stamp → the team takes over. */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  const cab = await currentCabinet();
  if (!cab) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  // One file with both pages of the stamped declaration.
  if (!cab.files?.signed?.path) return NextResponse.json({ ok: false, error: "no_file" }, { status: 400 });
  if (cab.status !== "declaration_ready") return NextResponse.json({ ok: true, already: true });
  // All the documents first: passport and certificate (unless «без справки»), so the team never gets a half-ready client.
  const missing = missingStampDocs(cab.service, (k) => Boolean(cab.files?.[k]?.path), cab.noEnrollment);
  if (missing.length) return NextResponse.json({ ok: false, error: "missing_docs", missing }, { status: 400 });

  await patchCabinet(cab._id, { status: "signed_uploaded", signedAt: new Date().toISOString() });
  // The client did it themself: a line in the chat, without a «new message» mark.
  await chatEvent(cab._id, "stage", { arg: "signed_uploaded", silent: true });
  await sendTelegram([
    "<b>✅ Клиент сдал декларацию с печатью</b>",
    "",
    `<b>Клиент:</b> ${escapeHtml(displayName(cab))}`,
    managerLine(cab),
    "Деканат поставил подпись и печать. Следующий этап: проверить и отправить документы партнёру.",
    "",
    `📋 <a href="${cabinetAdminUrl(cab._id)}">Открыть клиента в админке</a>`,
  ]);
  return NextResponse.json({ ok: true });
}
