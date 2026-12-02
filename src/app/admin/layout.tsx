import "@fontsource-variable/inter/wght.css";
import "../globals.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { ServiceWorker } from "@/components/pwa/ServiceWorker";
import { currentAdmin, themeOf } from "@/lib/admin/session";

export const metadata: Metadata = {
  title: { default: "Админка — AlemWay", template: "%s — Админка AlemWay" },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#2340ff" };

export default async function AdminRootLayout({ children }: { children: ReactNode }) {
  // The personal design sits on <html> as data-aw-theme. The CSS used `html:has(.theme-…)` before,
  // which made the browser recheck the whole page on every change and slowed the admin down.
  // currentAdmin() is cached per request, so the panel layout reuses this lookup.
  const me = await currentAdmin();
  const theme = me ? themeOf(me) : undefined;
  return (
    <html lang="ru" data-aw-theme={theme && theme !== "default" ? theme : undefined}>
      <body className="min-h-dvh bg-surface antialiased">
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
