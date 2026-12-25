/** Envoi et suppression des photos d'annonce dans Vercel Blob (serveur uniquement). */
import { del, put } from "@vercel/blob";
import { decodeJpeg, isStoredPhoto, photoCountError, photoFolder } from "@/lib/listingPhotos";
import { photoFileName } from "@/lib/photoHash";
import type { ServiceResult } from "@/lib/listingService";

const YEAR_SECONDS = 365 * 24 * 60 * 60;

function isConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

/** Supprime nos photos ; un échec est seulement noté, il ne doit pas bloquer l'annonce. */
export async function removeStoredPhotos(urls: string[]): Promise<void> {
  const ours = urls.filter((url) => isStoredPhoto(url, process.env.VERCEL_ENV));
  if (ours.length === 0 || !isConfigured()) return;
  try {
    await del(ours);
  } catch (err) {
    console.error("[photos] Suppression impossible", err);
  }
}

/**
 * Envoie les nouvelles photos puis enregistre l'annonce avec `save`. Si
 * l'enregistrement échoue, les photos envoyées sont supprimées : rien
 * d'inutile ne reste dans le stockage.
 */
export async function saveWithPhotos<T>(
  options: { kept: string[]; added: string[]; hashes?: string[]; before?: string[]; max?: number },
  save: (photos: string[]) => Promise<ServiceResult<T>>
): Promise<ServiceResult<T>> {
  const { kept, added, hashes = [], before, max } = options;
  const countError = photoCountError(kept.length + added.length, before ? before.length : null, max);
  if (countError) return { ok: false, status: 400, error: countError };

  const images = added.map(decodeJpeg);
  if (images.some((image) => image === null)) return { ok: false, status: 400, error: "Une des photos n'est pas valide." };
  if (images.length > 0 && !isConfigured()) {
    return { ok: false, status: 503, error: "L'envoi de photos n'est pas encore configuré sur ce site." };
  }

  const uploads = await Promise.allSettled(
    images.map((image, i) =>
      put(`${photoFolder(process.env.VERCEL_ENV)}${photoFileName(hashes[i])}`, image as Buffer, {
        access: "public",
        addRandomSuffix: true,
        contentType: "image/jpeg",
        cacheControlMaxAge: YEAR_SECONDS
      })
    )
  );
  const urls = uploads.flatMap((u) => (u.status === "fulfilled" ? [u.value.url] : []));
  const failed = uploads.find((u) => u.status === "rejected");
  if (failed) {
    console.error("[photos] Envoi impossible", (failed as PromiseRejectedResult).reason);
    await removeStoredPhotos(urls);
    return { ok: false, status: 502, error: "Les photos n'ont pas pu être envoyées, réessaie dans un instant." };
  }

  try {
    const result = await save([...kept, ...urls]);
    if (!result.ok) await removeStoredPhotos(urls);
    else if (before) await removeStoredPhotos(before.filter((url) => !kept.includes(url)));
    return result;
  } catch (err) {
    await removeStoredPhotos(urls);
    throw err;
  }
}
