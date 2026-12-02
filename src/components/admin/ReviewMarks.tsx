"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { finishReviewAction, markDocAction } from "@/app/admin/actions";

/** Files the client uploads: a ✗ on them is shown in the client's cabinet. */
const CLIENT_KINDS = ["passport", "enrollment", "calendar", "license", "signed"];

type Mark = { ok: boolean; note?: string; by?: string } | undefined;

/** ✓ / ✗ for one document. ✗ asks why (quick reasons or own words). */
export function DocMarkButtons({ id, kind, mark, reasons, onOk }: { id: string; kind: string; mark: Mark; reasons: string[]; onOk?: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState(mark?.ok === false ? (mark.note ?? "") : "");
  const save = (ok: boolean | null, n = "") =>
    start(async () => {
      await markDocAction(id, kind, ok, n);
      setAsking(false);
      router.refresh();
      if (ok === true) onOk?.();
    });
  return (
    <div className={clsx("flex flex-col items-end gap-2", pending && "opacity-60")}>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => (mark?.ok === true ? save(null) : save(true))}
          className={clsx("rounded-lg border px-3 py-1.5 text-[14px] font-semibold", mark?.ok === true ? "border-emerald-500 bg-emerald-500 text-white" : "border-line bg-white hover:border-emerald-500")}
        >
          ✓ Верно
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => (mark?.ok === false && !asking ? save(null) : setAsking((v) => !v))}
          className={clsx("rounded-lg border px-3 py-1.5 text-[14px] font-semibold", mark?.ok === false ? "border-red-500 bg-red-500 text-white" : "border-line bg-white hover:border-red-500")}
        >
          ✗ Проблема
        </button>
      </div>
      {mark && <span className="text-[12px] text-muted">отметил(а) {mark.by}</span>}
      {asking && (
        <div className="w-full max-w-md rounded-xl border border-red-200 bg-red-50 p-3">
          <div className="flex flex-wrap gap-1.5">
            {reasons.map((r) => (
              <button key={r} type="button" onClick={() => setNote((n) => (n.includes(r) ? n : [n.trim(), r].filter(Boolean).join(", ")))} className="rounded-full border border-red-200 bg-white px-2.5 py-1 text-[12.5px] hover:border-red-500">
                {r}
              </button>
            ))}
          </div>
          {CLIENT_KINDS.includes(kind) && <p className="mt-2 text-[12.5px] text-red-700">Клиент увидит эту причину в кабинете и сможет загрузить новый файл.</p>}
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Что не так (можно своими словами)" className="field mt-2 !py-2 text-[14px]" />
          <button type="button" disabled={pending || !note.trim()} onClick={() => save(false, note)} className="btn mt-2 min-h-9 bg-red-600 px-4 text-[14px] text-white hover:bg-red-700">
            Сохранить проблему
          </button>
        </div>
      )}
    </div>
  );
}

/** «Проверено» → saves the result and opens the next client to check. */
export function FinishReview({ id, marked, total, tab }: { id: string; marked: number; total: number; tab: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const next = await finishReviewAction(id);
          router.push(next ? `/admin/review?tab=${tab}&id=${encodeURIComponent(next)}` : `/admin/review?tab=${tab}`);
          router.refresh();
        })
      }
      className="btn-primary min-h-11 px-5"
    >
      {pending ? "Сохраняю…" : `Проверено (${marked}/${total}) → следующий`}
    </button>
  );
}
