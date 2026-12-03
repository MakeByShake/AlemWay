import { NextResponse, type NextRequest } from "next/server";
import { STAFF_DEVICE_COOKIE, isStaffDevice } from "@/lib/admin/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Staff link of the app: opened once on a phone (in the app or the browser), it shows «Я клиент / Я сотрудник»
 * on the start screen of that device. A wrong key just opens the usual client entrance.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const res = NextResponse.redirect(new URL("/app", req.url));
  if (isStaffDevice(key)) {
    const local = ["localhost", "127.0.0.1"].includes(req.nextUrl.hostname);
    res.cookies.set(STAFF_DEVICE_COOKIE, key, { httpOnly: true, secure: !local, sameSite: "lax", path: "/", maxAge: 365 * 86_400 });
  }
  return res;
}
