import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, STAFF_DEVICE_COOKIE, isStaffDevice, verifySession } from "@/lib/admin/session";
import { currentCabinet } from "@/lib/cabinet/server";
import { AppStart } from "@/components/pwa/AppStart";

export const dynamic = "force-dynamic";

/**
 * Start screen of the app (and of the site installed on a phone). Clients see only their entrance;
 * «Я клиент» / «Я сотрудник» appears on a staff device (opened the staff link or logged in to the admin once).
 * Whoever is already logged in goes straight to their place.
 */
export default async function AppStartPage() {
  const jar = await cookies();
  const admin = await verifySession(jar.get(ADMIN_COOKIE)?.value).catch(() => null);
  if (admin) redirect("/admin/chats");
  const cab = await currentCabinet().catch(() => null);
  if (cab) redirect("/ru/cabinet");
  return <AppStart staff={isStaffDevice(jar.get(STAFF_DEVICE_COOKIE)?.value)} />;
}
