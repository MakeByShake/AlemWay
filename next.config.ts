import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const isDev = process.env.NODE_ENV === "development";

// CSP for the public site. 'unsafe-inline' is needed for scripts because pages are static (ISR),
// so per-request nonces are not possible. Hosts: Sanity (content/images), Yandex Metrika, Vercel Analytics.
const siteCsp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://mc.yandex.ru https://va.vercel-scripts.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data: https://cdn.sanity.io https://mc.yandex.ru",
  "font-src 'self'",
  "connect-src 'self' https://*.sanity.io https://mc.yandex.ru https://*.vercel-insights.com",
  "frame-src 'self' https://mc.yandex.ru",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
].join("; ");

const commonHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The blank ZAV declaration is read from disk when a declaration is generated.
  outputFileTracingIncludes: { "/api/**": ["./src/assets/**"], "/admin/**": ["./src/assets/**"] },
  async headers() {
    return [
      { source: "/:path*", headers: commonHeaders },
      // Public site gets a strict CSP. The admin (/studio) is a large Sanity app with its own needs,
      // so it only gets the anti-framing rule plus the common headers above.
      { source: "/((?!studio|api/admin/cabinet/file|api/admin/cabinet/receipt|api/admin/chat/file).*)", headers: [{ key: "Content-Security-Policy", value: siteCsp }] },
      { source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "Cache-Control", value: "no-store" }] },
      // «Проверка документов» shows client files inside the admin page: framing allowed, but only by our own site.
      {
        source: "/api/admin/cabinet/file",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
        ],
      },
      { source: "/pitch/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      {
        source: "/studio/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
  // The admin lives at /studio (no language prefix). Typing /ru/studio or /kk/studio still opens it.
  async redirects() {
    // Old addresses (www, *.vercel.app production URL) → main domain alemway.kz.
    const toMain = ["www.alemway.kz", "alem-way.vercel.app"].map((host) => ({
      source: "/:path*",
      has: [{ type: "host" as const, value: host }],
      destination: "https://alemway.kz/:path*",
      permanent: true,
    }));
    return [
      ...toMain,
      { source: "/:locale(ru|kk|de)/studio/:path*", destination: "/studio/:path*", permanent: false },
      // Pizza Pitch deck (static files in public/pitch).
      { source: "/pitch", destination: "/pitch/index.html", permanent: false },
    ];
  },
  // Classic ISR model: pages are static and refreshed by the Sanity webhook.
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "cdn.sanity.io" }],
  },
};

export default withNextIntl(nextConfig);
