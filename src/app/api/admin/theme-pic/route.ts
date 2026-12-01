import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { adminError } from "@/lib/admin-auth";
import { adminUserId, canPickTheme, currentAdmin, themeOf } from "@/lib/admin/session";
import { writeClient } from "@/lib/cabinet/server";
import { readFile, saveFile } from "@/lib/cabinet/storage";
import { readUpload } from "@/lib/cabinet/uploads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** At most this many own pictures per person. */
const MAX_THEME_PICS = 12;

async function picker() {
  const me = await currentAdmin();
  return me && canPickTheme({ ...me, theme: themeOf(me) }) ? me : null;
}

/** Adds one of the person's own pictures for their admin design (JPG/PNG, private storage). */
export async function POST(req: NextRequest) {
  const me = await picker();
  if (!me) return adminError("Нет доступа", 403);
  if ((me.pics?.length ?? 0) >= MAX_THEME_PICS) return adminError(`Можно до ${MAX_THEME_PICS} картинок: удалите какую-нибудь.`);
  const up = await readUpload(req);
  if (!up.ok) return adminError(up.error === "too_large" ? "Картинка слишком большая." : "Подойдёт только картинка (JPG или PNG).", up.status);
  if (!up.type.startsWith("image/")) return adminError("Подойдёт только картинка (JPG или PNG).");
  const key = randomUUID().slice(0, 12);
  const path = await saveFile(`admin-theme/${me.login}/${key}.${up.ext}`, up.buf, up.type);
  await writeClient()
    .patch(adminUserId(me.login))
    .setIfMissing({ pics: [] })
    .append("pics", [{ _key: key, path }])
    .commit({ visibility: "sync" });
  return NextResponse.json({ ok: true });
}

/** Shows one of the person's own pictures (only to that person). */
export async function GET(req: NextRequest) {
  const me = await currentAdmin();
  const key = req.nextUrl.searchParams.get("k") ?? "";
  const pic = me?.pics?.find((p) => p._key === key);
  if (!pic) return new NextResponse("Not found", { status: 404 });
  const file = await readFile(pic.path);
  if (!file) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(file.body as BodyInit, {
    headers: { "Content-Type": file.contentType, "Cache-Control": "private, max-age=604800, immutable" },
  });
}
