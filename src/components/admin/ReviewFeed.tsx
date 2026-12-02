"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { finishReviewAction } from "@/app/admin/actions";
import { DocMarkButtons } from "./ReviewMarks";

export type FeedDoc = {
  kind: string;
  title: string;
  url: string;
  contentType: string;
  uploadedAt: string;
  mark?: { ok: boolean; note?: string; by?: string };
  old: boolean;
};
export type FeedClient = {
  id: string;
  number?: number;
  name: string;
  uni: string;
  holidays: string;
  dean: boolean;
  missing: string[];
  docs: FeedDoc[];
};

/**
 * All clients of a tab on one long page. Every file is turned into light JPEG pictures once (PDF pages via pdf.js)
 * and kept in the browser's Cache Storage, so the next visit opens at once and scrolling never has to draw a PDF.
 */
const CACHE = "aw-review-pages-v1";
const WIDTH = 1400;
const MAX_PAGES = 6;

const keyOf = (d: FeedDoc) => `/__review/${encodeURIComponent(d.url)}/${encodeURIComponent(d.uploadedAt)}`;

async function toJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  const b = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.8));
  if (!b) throw new Error("render failed");
  return b;
}

async function renderPdf(data: ArrayBuffer): Promise<Blob[]> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const task = pdfjs.getDocument({ data: new Uint8Array(data) });
  const doc = await task.promise;
  const out: Blob[] = [];
  for (let i = 1; i <= Math.min(doc.numPages, MAX_PAGES); i++) {
    const page = await doc.getPage(i);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: WIDTH / base.width });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    out.push(await toJpeg(canvas));
  }
  void task.destroy();
  return out;
}

async function shrinkImage(blob: Blob): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(blob);
    const scale = Math.min(1, WIDTH / bmp.width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")?.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    return await toJpeg(canvas);
  } catch {
    return blob; // e.g. HEIC the browser can't draw: show as is
  }
}

/** Pictures of one file: from the cache, or downloaded and drawn once. */
async function pagesOf(d: FeedDoc, cache: Cache | null): Promise<Blob[]> {
  const key = keyOf(d);
  const head = await cache?.match(`${key}/n`);
  if (head) {
    const n = Number(await head.text());
    const parts = await Promise.all(Array.from({ length: n }, (_, i) => cache!.match(`${key}/${i}`)));
    if (parts.every(Boolean)) return Promise.all(parts.map((r) => r!.blob()));
  }
  const res = await fetch(d.url, { credentials: "same-origin" });
  if (!res.ok) throw new Error(String(res.status));
  const isPdf = d.contentType === "application/pdf" || /pdf/i.test(res.headers.get("content-type") ?? "");
  const pages = isPdf ? await renderPdf(await res.arrayBuffer()) : [await shrinkImage(await res.blob())];
  if (cache) {
    await Promise.all(pages.map((b, i) => cache.put(`${key}/${i}`, new Response(b, { headers: { "content-type": b.type } }))));
    await cache.put(`${key}/n`, new Response(String(pages.length)));
  }
  return pages;
}

export function ReviewFeed({ clients, reasons }: { clients: FeedClient[]; reasons: string[] }) {
  const all = useMemo(() => clients.flatMap((c) => c.docs), [clients]);
  const [pics, setPics] = useState<Record<string, string[] | "error">>({});
  const [done, setDone] = useState(0);
  const [show, setShow] = useState(false);
  const [zoom, setZoom] = useState<string | null>(null);
  const started = useRef(new Set<string>());
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  // New files (first visit, or after a mark refreshed the list) are added; work already started keeps going.
  useEffect(() => {
    const todo = all.filter((d) => !started.current.has(keyOf(d)));
    todo.forEach((d) => started.current.add(keyOf(d)));
    (async () => {
      const cache = "caches" in window ? await caches.open(CACHE).catch(() => null) : null;
      let i = 0;
      const worker = async () => {
        while (alive.current && i < todo.length) {
          const d = todo[i++];
          let value: string[] | "error";
          try {
            value = (await pagesOf(d, cache)).map((b) => URL.createObjectURL(b));
          } catch {
            value = "error";
          }
          setPics((p) => ({ ...p, [keyOf(d)]: value }));
          setDone((n) => n + 1);
        }
      };
      await Promise.all(Array.from({ length: 6 }, worker));
    })();
  }, [all]);

  const total = all.length;
  const ready = show || done >= total;

  return (
    <div>
      {!ready && (
        <div className="card mt-5 p-6">
          <p className="text-[17px] font-bold">
            Загружаю документы: {Math.min(done, total)} из {total}
          </p>
          <div className="mt-3 h-3 overflow-hidden rounded-full bg-surface">
            <div className="h-full bg-brand transition-[width]" style={{ width: `${total ? (Math.min(done, total) / total) * 100 : 100}%` }} />
          </div>
          <p className="mt-2 text-[13px] text-muted">Первый раз может занять пару минут. Потом всё сохранится в браузере и откроется сразу.</p>
          <button type="button" onClick={() => setShow(true)} className="btn-ghost mt-3 min-h-10 px-4 text-[14px]">
            Показать сейчас, не дожидаясь
          </button>
        </div>
      )}

      {ready && (
        <div className="mt-5 space-y-6">
          {clients.length === 0 && <p className="text-muted">Здесь пока никого.</p>}
          {clients.map((c) => (
            <section key={c.id} className="card p-4 [contain-intrinsic-size:auto_720px] [content-visibility:auto] sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-[20px] font-bold">
                    №{c.number} {c.name}
                  </h2>
                  <p className="text-[14px] text-muted">
                    {c.uni} · каникулы <b className="text-ink">{c.holidays || "—"}</b>
                  </p>
                  {c.dean && <p className="text-[14px] font-semibold text-orange-700">❗ Деканат не ставит печать</p>}
                  {c.missing.length > 0 && <p className="mt-1 text-[14px] font-semibold text-red-700">Нет: {c.missing.join(", ")}</p>}
                </div>
                <FeedFinish id={c.id} marked={c.docs.filter((d) => d.mark).length} total={c.docs.length} />
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {c.docs.map((d) => {
                  const p = pics[keyOf(d)];
                  return (
                    <div key={d.kind} className={clsx("flex flex-col rounded-xl border-2 p-2", d.mark?.ok === true ? "border-emerald-500" : d.mark?.ok === false ? "border-red-500" : "border-line")}>
                      <div className="flex items-start justify-between gap-2 px-1">
                        <p className="text-[14px] font-bold leading-tight">{d.title}</p>
                        <a href={d.url} target="_blank" rel="noopener noreferrer" className="shrink-0 text-[12px] text-brand hover:underline">
                          файл
                        </a>
                      </div>
                      {d.old && <p className="px-1 text-[12px] font-semibold text-orange-700">Загрузили заново — посмотрите</p>}
                      {d.mark?.ok === false && d.mark.note && <p className="px-1 text-[13px] font-semibold text-red-700">✗ {d.mark.note}</p>}
                      <div className="mt-2 max-h-[520px] flex-1 space-y-2 overflow-y-auto rounded-lg bg-surface">
                        {!p && <div className="grid h-60 place-items-center text-[13px] text-muted">загружается…</div>}
                        {p === "error" && <div className="grid h-60 place-items-center text-[13px] text-red-700">не открылся — нажмите «файл»</div>}
                        {Array.isArray(p) &&
                          p.map((src, i) => (
                            <button key={src} type="button" onClick={() => setZoom(src)} className="block w-full cursor-zoom-in">
                              {/* eslint-disable-next-line @next/next/no-img-element -- local picture of a private file */}
                              <img src={src} alt={`${d.title}, стр. ${i + 1}`} decoding="async" loading="lazy" className="w-full bg-white" />
                            </button>
                          ))}
                      </div>
                      <div className="mt-2">
                        <DocMarkButtons id={c.id} kind={d.kind} mark={d.mark} reasons={reasons} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {zoom && (
        <button type="button" onClick={() => setZoom(null)} className="fixed inset-0 z-50 cursor-zoom-out overflow-auto bg-black/85 p-4" aria-label="Закрыть">
          {/* eslint-disable-next-line @next/next/no-img-element -- local picture of a private file */}
          <img src={zoom} alt="" className="mx-auto max-w-[1400px] bg-white" style={{ width: "100%" }} />
        </button>
      )}
    </div>
  );
}

function FeedFinish({ id, marked, total }: { id: string; marked: number; total: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await finishReviewAction(id);
          router.refresh();
        })
      }
      className="btn-primary min-h-10 px-4 text-[14px]"
    >
      {pending ? "Сохраняю…" : `Проверено (${marked}/${total})`}
    </button>
  );
}
