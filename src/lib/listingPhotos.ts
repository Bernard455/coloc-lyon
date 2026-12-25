/**
 * Règles des photos d'annonce : une au minimum, peu et légères pour rester
 * dans l'offre gratuite de Vercel Blob (1 Go). Logique pure ; l'envoi et la
 * suppression sont dans photoStorage.ts.
 */
import { z } from "zod";
import { HASH_PATTERN } from "@/lib/photoHash";

export const MIN_PHOTOS = 1;
export const MAX_PHOTOS = 5;
/** Poids maximal d'une photo après réduction dans le navigateur. */
export const MAX_PHOTO_BYTES = 400 * 1024;
/** Plus grand côté, en pixels, après réduction. */
export const MAX_PHOTO_SIDE = 1280;

const MAX_BASE64_LENGTH = Math.ceil(MAX_PHOTO_BYTES / 3) * 4;

/** Photos ajoutées dans le formulaire : images JPEG en base64. */
export const newPhotosSchema = z.object({
  newPhotos: z.array(z.string().min(1).max(MAX_BASE64_LENGTH).regex(/^[A-Za-z0-9+/]+={0,2}$/)).max(MAX_PHOTOS).default([]),
  /** Empreinte de chaque nouvelle photo, dans le même ordre ; sert à repérer les doublons. */
  photoHashes: z.array(z.string().regex(HASH_PATTERN)).max(MAX_PHOTOS).default([])
}).refine((p) => p.photoHashes.length === 0 || p.photoHashes.length === p.newPhotos.length, "Empreintes incomplètes");

/** Contenu JPEG, ou null : on vérifie le début du fichier, pas le nom ni le type annoncé. */
export function decodeJpeg(base64: string): Buffer | null {
  const bytes = Buffer.from(base64, "base64");
  const isJpeg = bytes.length > 4 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  return isJpeg && bytes.length <= MAX_PHOTO_BYTES ? bytes : null;
}

/**
 * Message d'erreur si le nombre de photos ne va pas, sinon null. Une ancienne
 * annonce sans photo (before = 0) reste modifiable.
 */
export function photoCountError(total: number, before: number | null = null, max = MAX_PHOTOS): string | null {
  if (total < MIN_PHOTOS && before !== 0) return "Ajoute au moins une photo du logement.";
  // Une annonce déjà plus fournie (synchronisation) n'est pas bloquée.
  if (total > Math.max(max, before ?? 0)) return `${max} photos au maximum.`;
  return null;
}

/**
 * Vrai si l'image vient de notre stockage : seules nos photos, déjà contrôlées,
 * passent par l'optimiseur du serveur (voir next.config.js). Les autres sont
 * affichées telles quelles par le navigateur.
 */
export function isOptimizable(url: string, host = process.env.PHOTO_HOST): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && parsed.hostname === host && parsed.pathname.startsWith("/annonces/");
  } catch {
    return false;
  }
}

/** Dossier de cet environnement : le site local ne touche jamais aux photos de la production. */
export function photoFolder(vercelEnv: string | undefined): string {
  return `annonces/${vercelEnv ?? "local"}/`;
}

/** Vrai si la photo est chez nous, dans le dossier de cet environnement (donc supprimable). */
export function isStoredPhoto(url: string, vercelEnv: string | undefined): boolean {
  try {
    const { protocol, hostname, pathname } = new URL(url);
    return (
      protocol === "https:" &&
      hostname.endsWith(".public.blob.vercel-storage.com") &&
      pathname.startsWith(`/${photoFolder(vercelEnv)}`)
    );
  } catch {
    return false;
  }
}
