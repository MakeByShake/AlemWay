/** Which files a client may change at each stage (shared by the cabinet form and the chat). */
import { SERVICE_FILES, serviceOf, type UploadKind } from "./fields";
import type { Cabinet } from "./server";

type Rules = Pick<Cabinet, "service" | "status" | "files"> & { review?: Cabinet["review"] };

/**
 * Files the team marked ✗ in «Проверка» and the client has not replaced since: the client sees why and uploads a new one
 * (at any stage until the trip). A new upload makes the mark old, so the file goes back to «проверить».
 */
export function fixesToDo(cab: Rules): { kind: UploadKind; note: string }[] {
  if (serviceOf(cab.service) !== "ferienjob" || cab.status === "done") return [];
  return SERVICE_FILES.ferienjob.client.flatMap((kind) => {
    const m = cab.review?.docs?.[kind];
    const f = cab.files?.[kind];
    if (!m || m.ok || (f?.uploadedAt && m.at < f.uploadedAt)) return [];
    return [{ kind, note: m.note ?? "" }];
  });
}

/** Why the client can't upload, replace or delete this file now; null = allowed. */
export function lockReason(cab: Rules, kind: UploadKind, deleting = false): string | null {
  const service = serviceOf(cab.service);
  const status = cab.status ?? "waiting_data";
  // The team asked to redo this file: a new one is welcome whatever the stage.
  if (!deleting && fixesToDo(cab).some((x) => x.kind === kind)) return null;
  if (service === "keta") return status !== "waiting_data" ? "locked" : null;
  if (kind === "signed" || kind === "signed2") {
    // Signed scans (2 copies): after the declaration exists, and can be replaced until ZAV arrives.
    if (!cab.files?.declaration?.path) return "no_declaration";
    // Deleting only before the client sends them to us.
    if (deleting) return status !== "declaration_ready" ? "locked" : null;
    return status !== "declaration_ready" && status !== "signed_uploaded" ? "locked" : null;
  }
  // Driving licence: often comes a month later — can be added until the trip.
  if (kind === "license") return status === "done" ? "locked" : null;
  return status !== "waiting_data" && status !== "declaration_ready" ? "locked" : null;
}

/** Documents the client may upload right now, in the order of the cabinet form. */
export const openUploadKinds = (cab: Rules): UploadKind[] => SERVICE_FILES[serviceOf(cab.service)].client.filter((k) => !lockReason(cab, k));
