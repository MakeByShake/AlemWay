import Link from "next/link";
import clsx from "clsx";
import { requireAdminUser } from "@/lib/admin/session";
import { REVIEW_DOCS, REVIEW_REASONS, REVIEW_TABS, markFresh, reviewClients, tabOf, type ReviewClient, type ReviewTab } from "@/lib/admin/review";
import { NO_UNI, uniShort } from "@/lib/admin/universities";
import { latinName } from "@/lib/translit";
import { DocMarkButtons, FinishReview } from "@/components/admin/ReviewMarks";

export const dynamic = "force-dynamic";

const de = (iso?: string) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10).split("-").reverse().join(".") : "");
const nameOf = (c: ReviewClient) => latinName(c.clientName || [c.f?.last, c.f?.first].filter(Boolean).join(" ")) || "Без имени";
const fileUrl = (id: string, kind: string) => `/api/admin/cabinet/file?id=${encodeURIComponent(id)}&kind=${kind}&view=1`;

/** Small summary of one client in the list: ✓ / ✗ / missing per document. */
function Dots({ c }: { c: ReviewClient }) {
  return (
    <span className="flex gap-1" aria-hidden>
      {REVIEW_DOCS.map((d) => {
        const has = Boolean(c.files?.[d.kind]?.path);
        const m = has ? markFresh(c, d.kind) : undefined;
        return (
          <span
            key={d.kind}
            title={d.title}
            className={clsx(
              "h-2 w-2 rounded-full",
              !has ? (d.required ? "bg-red-500/70 ring-1 ring-red-500" : "bg-line") : m ? (m.ok ? "bg-emerald-500" : "bg-red-500") : "border border-muted/60"
            )}
          />
        );
      })}
    </span>
  );
}

export default async function ReviewPage({ searchParams }: { searchParams: Promise<{ tab?: string; id?: string }> }) {
  await requireAdminUser({ full: true });
  const sp = await searchParams;
  const all = await reviewClients();
  const tab: ReviewTab = REVIEW_TABS.some((t) => t.id === sp.tab) ? (sp.tab as ReviewTab) : "todo";
  const list = all.filter((c) => tabOf(c) === tab);
  const count = (t: ReviewTab) => all.filter((c) => tabOf(c) === t).length;
  const c = all.find((x) => x._id === sp.id) ?? list[0];
  const idx = c ? list.findIndex((x) => x._id === c._id) : -1;
  const prev = idx > 0 ? list[idx - 1] : undefined;
  const next = idx >= 0 && idx < list.length - 1 ? list[idx + 1] : undefined;
  const link = (id: string) => `/admin/review?tab=${tab}&id=${encodeURIComponent(id)}`;

  const present = c ? REVIEW_DOCS.filter((d) => c.files?.[d.kind]?.path) : [];
  const marked = c ? present.filter((d) => markFresh(c, d.kind)).length : 0;
  const missing = c ? REVIEW_DOCS.filter((d) => d.required && !c.files?.[d.kind]?.path) : [];
  const uni = c ? uniShort(c.f?.uni || c.data?.uniName) : "";

  return (
    <div>
      <h1 className="text-[28px] font-bold tracking-[-0.02em]">Проверка документов</h1>
      <p className="mt-1 text-[14px] text-muted">Все документы клиента на одном экране. Отметьте каждый ✓ или ✗ и нажмите «Проверено» — откроется следующий.</p>

      <div className="mt-5 flex flex-wrap gap-2 border-b border-line">
        {REVIEW_TABS.map((t) => (
          <Link
            prefetch={false}
            key={t.id}
            href={`/admin/review?tab=${t.id}`}
            className={clsx("-mb-px border-b-2 px-3 py-2 text-[15px] font-semibold", tab === t.id ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink")}
          >
            {t.title} <span className="font-normal">({count(t.id)})</span>
          </Link>
        ))}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="card max-h-[40vh] overflow-y-auto p-2 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)]">
          {list.length === 0 && <p className="p-3 text-[14px] text-muted">Здесь пока никого.</p>}
          {list.map((x) => (
            <Link
              prefetch={false}
              key={x._id}
              href={link(x._id)}
              aria-current={x._id === c?._id ? "true" : undefined}
              className="flex flex-col gap-1 rounded-lg px-3 py-2 text-[14px] hover:bg-surface aria-[current]:bg-brand-soft"
            >
              <span className="truncate">
                <b>№{x.number}</b> {nameOf(x)}
              </span>
              <span className="flex items-center justify-between gap-2 text-[12px] text-muted">
                <span className="truncate">{uniShort(x.f?.uni || x.data?.uniName)}</span>
                <Dots c={x} />
              </span>
            </Link>
          ))}
        </aside>

        {c ? (
          <section className="min-w-0">
            <div className="card flex flex-wrap items-start justify-between gap-4 p-5">
              <div className="min-w-0">
                <h2 className="text-[22px] font-bold">
                  №{c.number} {nameOf(c)}
                </h2>
                <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[14px]">
                  <dt className="text-muted">Вуз</dt>
                  <dd>{c.f?.uni || (uni !== NO_UNI ? uni : "—")}</dd>
                  <dt className="text-muted">Специальность</dt>
                  <dd>{c.f?.fach || "—"}</dd>
                  <dt className="text-muted">Дата рождения</dt>
                  <dd>{c.f?.birth || "—"}</dd>
                  <dt className="text-muted">Каникулы</dt>
                  <dd className="font-semibold">{c.f?.von && c.f?.bis ? `${c.f.von} – ${c.f.bis}` : [de(c.data?.breakFrom), de(c.data?.breakTo)].filter(Boolean).join(" – ") || "—"}</dd>
                </dl>
                {c.dean && <p className="mt-2 text-[14px] font-semibold text-orange-700">❗ Деканат не ставит печать</p>}
                {c.review?.doneAt && (
                  <p className="mt-2 text-[13px] text-muted">
                    Проверено: {c.review.doneBy}, {new Date(c.review.doneAt).toLocaleString("ru-RU", { timeZone: "Asia/Almaty", dateStyle: "short", timeStyle: "short" })}
                  </p>
                )}
              </div>
              <div className="flex flex-col items-end gap-2">
                <FinishReview id={c._id} marked={marked} total={present.length} tab={tab} />
                <div className="flex gap-3 text-[14px]">
                  {prev && (
                    <Link prefetch={false} href={link(prev._id)} className="text-brand hover:underline">
                      ← предыдущий
                    </Link>
                  )}
                  {next && (
                    <Link prefetch={false} href={link(next._id)} className="text-brand hover:underline">
                      следующий →
                    </Link>
                  )}
                  <Link prefetch={false} href={`/admin/clients/${c._id}`} className="text-muted hover:underline">
                    карточка клиента
                  </Link>
                </div>
              </div>
            </div>

            {missing.length > 0 && (
              <div className="mt-4 rounded-xl border border-red-300 bg-red-50 p-4 text-[15px] font-semibold text-red-700">
                Нет документов: {missing.map((d) => d.title).join(", ")}
              </div>
            )}

            <div className="mt-4 space-y-5">
              {REVIEW_DOCS.map((d) => {
                const file = c.files?.[d.kind];
                if (!file?.path) {
                  return d.required ? null : (
                    <p key={d.kind} className="text-[14px] text-muted">
                      {d.title}: нет (необязательно)
                    </p>
                  );
                }
                const mark = markFresh(c, d.kind);
                const old = c.review?.docs?.[d.kind] && !mark;
                const isImage = file.contentType?.startsWith("image/");
                return (
                  <div key={d.kind} className={clsx("card overflow-hidden", mark?.ok === true && "!border-emerald-500", mark?.ok === false && "!border-red-500")}>
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line p-4">
                      <div>
                        <h3 className="text-[17px] font-bold">{d.title}</h3>
                        <p className="text-[13px] text-muted">
                          загружен {new Date(file.uploadedAt).toLocaleDateString("ru-RU", { timeZone: "Asia/Almaty" })} ·{" "}
                          <a href={fileUrl(c._id, d.kind)} target="_blank" rel="noopener noreferrer" className="text-brand hover:underline">
                            открыть отдельно
                          </a>
                        </p>
                        {old && <p className="mt-1 text-[13px] font-semibold text-orange-700">Файл загрузили заново после проверки — посмотрите ещё раз</p>}
                        {mark?.ok === false && mark.note && <p className="mt-1 text-[14px] font-semibold text-red-700">✗ {mark.note}</p>}
                      </div>
                      <DocMarkButtons id={c._id} kind={d.kind} mark={mark} reasons={REVIEW_REASONS} />
                    </div>
                    {isImage ? (
                      // eslint-disable-next-line @next/next/no-img-element -- a private file behind the admin login
                      <img src={fileUrl(c._id, d.kind)} alt={d.title} loading="lazy" className="mx-auto max-h-[85vh] w-auto bg-surface" />
                    ) : (
                      <iframe src={fileUrl(c._id, d.kind)} title={d.title} loading="lazy" className="h-[85vh] w-full bg-surface" />
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ) : (
          <p className="text-muted">Выберите клиента слева.</p>
        )}
      </div>
    </div>
  );
}
