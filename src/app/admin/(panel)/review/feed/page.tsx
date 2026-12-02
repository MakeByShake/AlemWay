import Link from "next/link";
import clsx from "clsx";
import { requireAdminUser } from "@/lib/admin/session";
import { REVIEW_DOCS, REVIEW_REASONS, REVIEW_TABS, markFresh, reviewClients, tabOf, type ReviewClient, type ReviewTab } from "@/lib/admin/review";
import { NO_UNI, uniShort } from "@/lib/admin/universities";
import { latinName } from "@/lib/translit";
import { ReviewFeed, type FeedClient } from "@/components/admin/ReviewFeed";

export const dynamic = "force-dynamic";

const de = (iso?: string) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10).split("-").reverse().join(".") : "");
const fileUrl = (id: string, kind: string) => `/api/admin/cabinet/file?id=${encodeURIComponent(id)}&kind=${kind}&view=1`;

function toFeed(c: ReviewClient): FeedClient {
  const uni = uniShort(c.f?.uni || c.data?.uniName);
  return {
    id: c._id,
    number: c.number,
    name: latinName(c.clientName || [c.f?.last, c.f?.first].filter(Boolean).join(" ")) || "Без имени",
    uni: uni !== NO_UNI ? uni : "вуз не указан",
    holidays: c.f?.von && c.f?.bis ? `${c.f.von} – ${c.f.bis}` : [de(c.data?.breakFrom), de(c.data?.breakTo)].filter(Boolean).join(" – "),
    dean: Boolean(c.dean),
    missing: REVIEW_DOCS.filter((d) => d.required && !c.files?.[d.kind]?.path).map((d) => d.title),
    docs: REVIEW_DOCS.filter((d) => c.files?.[d.kind]?.path).map((d) => {
      const file = c.files![d.kind]!;
      const mark = markFresh(c, d.kind);
      return {
        kind: d.kind,
        title: d.title,
        url: fileUrl(c._id, d.kind),
        contentType: file.contentType ?? "",
        uploadedAt: file.uploadedAt,
        mark: mark && { ok: mark.ok, note: mark.note, by: mark.by },
        old: Boolean(c.review?.docs?.[d.kind] && !mark),
      };
    }),
  };
}

/** «Лента»: every client of a tab with all documents, one long page to scroll through. */
export default async function ReviewFeedPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireAdminUser({ full: true });
  const sp = await searchParams;
  const all = await reviewClients();
  const tab: ReviewTab | "all" = sp.tab === "all" ? "all" : REVIEW_TABS.some((t) => t.id === sp.tab) ? (sp.tab as ReviewTab) : "todo";
  const list = tab === "all" ? all : all.filter((c) => tabOf(c) === tab);
  const count = (t: ReviewTab) => all.filter((c) => tabOf(c) === t).length;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-bold tracking-[-0.02em]">Проверка — лента</h1>
          <p className="mt-1 text-[14px] text-muted">Все клиенты и все их документы подряд — просто листайте. Нажмите на страницу, чтобы увеличить.</p>
        </div>
        <Link prefetch={false} href={`/admin/review${tab !== "all" ? `?tab=${tab}` : ""}`} className="text-[14px] text-brand hover:underline">
          ← по одному клиенту
        </Link>
      </div>

      <div className="mt-5 flex flex-wrap gap-2 border-b border-line">
        {[...REVIEW_TABS.map((t) => ({ id: t.id as ReviewTab | "all", title: t.title, n: count(t.id) })), { id: "all" as const, title: "Все", n: all.length }].map((t) => (
          <Link
            prefetch={false}
            key={t.id}
            href={`/admin/review/feed?tab=${t.id}`}
            className={clsx("-mb-px border-b-2 px-3 py-2 text-[15px] font-semibold", tab === t.id ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink")}
          >
            {t.title} <span className="font-normal">({t.n})</span>
          </Link>
        ))}
      </div>

      <ReviewFeed clients={list.map(toFeed)} reasons={REVIEW_REASONS} />
    </div>
  );
}
