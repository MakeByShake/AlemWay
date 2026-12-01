"use client";

import { useState } from "react";
import clsx from "clsx";
import { DocMarkButtons } from "./ReviewMarks";

export type ReviewDoc = {
  kind: string;
  title: string;
  url: string;
  isImage: boolean;
  uploaded: string;
  mark?: { ok: boolean; note?: string; by?: string };
  /** Was marked, but the file was uploaded again after that. */
  old: boolean;
};

/** Documents as tabs: only one file is open at a time (many PDFs at once made the page slow). */
export function ReviewDocs({ id, docs, reasons }: { id: string; docs: ReviewDoc[]; reasons: string[] }) {
  const firstTodo = docs.find((d) => !d.mark)?.kind ?? docs[0]?.kind;
  const [active, setActive] = useState(firstTodo);
  const d = docs.find((x) => x.kind === active) ?? docs[0];
  if (!d) return null;
  // After ✓ go on to the next document that has no mark yet.
  const nextTodo = () => {
    const i = docs.findIndex((x) => x.kind === d.kind);
    const after = [...docs.slice(i + 1), ...docs.slice(0, i)].find((x) => !x.mark);
    if (after) setActive(after.kind);
  };
  return (
    <div className="mt-4">
      <div className="flex flex-wrap gap-2">
        {docs.map((x) => (
          <button
            key={x.kind}
            type="button"
            onClick={() => setActive(x.kind)}
            className={clsx(
              "rounded-lg border-2 px-3 py-2 text-[14px] font-semibold",
              x.kind === d.kind ? "border-brand bg-brand-soft text-ink" : "border-line bg-white text-muted hover:text-ink",
              x.mark?.ok === true && "!border-emerald-500",
              x.mark?.ok === false && "!border-red-500"
            )}
          >
            <span className={clsx(x.mark?.ok === true && "text-emerald-600", x.mark?.ok === false && "text-red-600")}>
              {x.mark ? (x.mark.ok ? "✓" : "✗") : x.old ? "!" : "○"}
            </span>{" "}
            {x.title}
          </button>
        ))}
      </div>

      <div className={clsx("card mt-3 overflow-hidden", d.mark?.ok === true && "!border-emerald-500", d.mark?.ok === false && "!border-red-500")}>
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line p-4">
          <div>
            <h3 className="text-[17px] font-bold">{d.title}</h3>
            <p className="text-[13px] text-muted">
              загружен {d.uploaded} ·{" "}
              <a href={d.url} target="_blank" rel="noopener noreferrer" className="text-brand hover:underline">
                открыть отдельно
              </a>
            </p>
            {d.old && <p className="mt-1 text-[13px] font-semibold text-orange-700">Файл загрузили заново после проверки — посмотрите ещё раз</p>}
            {d.mark?.ok === false && d.mark.note && <p className="mt-1 text-[14px] font-semibold text-red-700">✗ {d.mark.note}</p>}
          </div>
          <DocMarkButtons key={d.kind} id={id} kind={d.kind} mark={d.mark} reasons={reasons} onOk={nextTodo} />
        </div>
        {d.isImage ? (
          // eslint-disable-next-line @next/next/no-img-element -- a private file behind the admin login
          <img key={d.url} src={d.url} alt={d.title} className="mx-auto max-h-[85vh] w-auto bg-surface" />
        ) : (
          <iframe key={d.url} src={d.url} title={d.title} className="h-[85vh] w-full bg-surface" />
        )}
      </div>
    </div>
  );
}
