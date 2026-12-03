import { NextResponse, type NextRequest } from "next/server";
import { isSameOrigin } from "@/lib/http";
import { currentCabinet } from "@/lib/cabinet/server";
import { moveToStamp, stampGaps, stampWaitsForDocs } from "@/lib/cabinet/stamp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Client sends the declaration with the dean's signature and stamp → the team takes over.
 * Without the passport or certificate it is kept as sent, and stage 3 comes when the last of them is uploaded.
 */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  const cab = await currentCabinet();
  if (!cab) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  // One file with both pages of the stamped declaration.
  if (!cab.files?.signed?.path) return NextResponse.json({ ok: false, error: "no_file" }, { status: 400 });
  if (cab.status !== "declaration_ready") return NextResponse.json({ ok: true, already: true });

  const missing = stampGaps(cab);
  if (missing.length) {
    if (!cab.signedSentAt) await stampWaitsForDocs(cab, missing);
    return NextResponse.json({ ok: true, waiting: missing });
  }
  await moveToStamp(cab);
  return NextResponse.json({ ok: true });
}
