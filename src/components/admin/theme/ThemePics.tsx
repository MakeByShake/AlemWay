"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, ImagePlus, X } from "lucide-react";

/**
 * The person's own pictures in their admin design (uploaded on the «Дизайн» page, private).
 * Every place shows the same picture: it changes every 20 s, counted from the clock, so all of them stay in step.
 */
const EVERY = 20_000;
const src = (k: string) => `/api/admin/theme-pic?k=${encodeURIComponent(k)}`;

function useTurn(n: number) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (n < 2) return;
    const tick = () => setI(Math.floor(Date.now() / EVERY) % n);
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [n]);
  return n ? i % n : 0;
}

function Viewer({ keys, start, onClose }: { keys: string[]; start: number; onClose: () => void }) {
  const [i, setI] = useState(start);
  const go = (d: number) => setI((x) => (x + d + keys.length) % keys.length);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setI((x) => (x + 1) % keys.length);
      if (e.key === "ArrowLeft") setI((x) => (x - 1 + keys.length) % keys.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keys.length, onClose]);
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4" onClick={onClose} role="dialog" aria-modal>
      {/* eslint-disable-next-line @next/next/no-img-element -- private file from our own API */}
      <img src={src(keys[i])} alt="" className="max-h-full max-w-full rounded-xl object-contain shadow-2xl" onClick={(e) => (e.stopPropagation(), go(1))} />
      <button className="absolute top-4 right-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25" aria-label="Закрыть" onClick={onClose}>
        <X className="h-6 w-6" />
      </button>
      {keys.length > 1 && (
        <>
          <button className="absolute left-3 rounded-full bg-white/15 p-2 text-white hover:bg-white/25" aria-label="Назад" onClick={(e) => (e.stopPropagation(), go(-1))}>
            <ChevronLeft className="h-7 w-7" />
          </button>
          <button className="absolute right-3 rounded-full bg-white/15 p-2 text-white hover:bg-white/25" aria-label="Дальше" onClick={(e) => (e.stopPropagation(), go(1))}>
            <ChevronRight className="h-7 w-7" />
          </button>
        </>
      )}
    </div>
  );
}

/**
 * kind="side": a tall picture card in the menu (computer) or a round picture in the top bar (phone); tap opens it big.
 * kind="back": the same picture faded behind the whole admin.
 */
export function ThemePics({ keys, kind }: { keys: string[]; kind: "side" | "mini" | "back" }) {
  const i = useTurn(keys.length);
  const [open, setOpen] = useState(false);
  if (!keys.length) return null;
  const k = keys[i];
  if (kind === "back")
    return (
      <div className="pointer-events-none fixed inset-0 z-0" aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element -- private file from our own API */}
        <img key={k} src={src(k)} alt="" className="aw-pic-fade h-full w-full object-cover opacity-[.13] lg:pl-60" />
      </div>
    );
  return (
    <>
      <button onClick={() => setOpen(true)} className={kind === "side" ? "aw-pic-card block w-full overflow-hidden rounded-2xl" : "aw-pic-mini h-10 w-10 shrink-0 overflow-hidden rounded-full"} aria-label="Открыть картинку">
        {/* eslint-disable-next-line @next/next/no-img-element -- private file from our own API */}
        <img key={k} src={src(k)} alt="" className={kind === "side" ? "aw-pic-fade aspect-[3/4] w-full object-cover" : "aw-pic-fade h-full w-full object-cover"} />
      </button>
      {open && createPortal(<Viewer keys={keys} start={i} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

/** Makes a picture small enough to send (and turns WEBP/GIF/HEIC the browser can read into JPEG). */
async function toJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((r, j) => canvas.toBlob((b) => (b ? r(b) : j(new Error("no blob"))), "image/jpeg", 0.88));
}

/** «Добавить картинки» on the «Дизайн» page. */
export function ThemePicUpload({ left }: { left: number }) {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setError("");
    const list = [...files].slice(0, Math.max(0, left));
    for (const [n, f] of list.entries()) {
      setBusy(`Загружаю ${n + 1} из ${list.length}…`);
      try {
        const fd = new FormData();
        fd.append("file", new File([await toJpeg(f)], "pic.jpg", { type: "image/jpeg" }));
        const res = await fetch("/api/admin/theme-pic", { method: "POST", body: fd });
        if (!res.ok) {
          setError(((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? "Не получилось загрузить.");
          break;
        }
      } catch {
        setError("Эта картинка не открылась, попробуйте другую (JPG или PNG).");
        break;
      }
    }
    setBusy("");
    if (input.current) input.current.value = "";
    router.refresh();
  }
  return (
    <div>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => void upload(e.target.files)} />
      <button type="button" disabled={!!busy || left <= 0} onClick={() => input.current?.click()} className="btn-primary">
        <ImagePlus className="h-5 w-5" /> {busy || "Добавить картинки"}
      </button>
      {error && <p className="mt-2 text-[14px] text-red-600">{error}</p>}
    </div>
  );
}
