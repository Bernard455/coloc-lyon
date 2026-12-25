/**
 * Un logement = une seule annonce publique. La première qui devient publique
 * reste ; les suivantes ne paraissent pas, mais leurs photos nouvelles
 * peuvent la compléter. Logique pure.
 */
import { isLikelyDuplicate, type DedupeCandidate } from "@/lib/dedupe";
import { hashFromUrl, isSamePhoto } from "@/lib/photoHash";
import { isListingPublic } from "@/lib/listingVisibility";

/** link = même lien, certain ; photo et similar = très probable, à confirmer. */
export type DuplicateReason = "link" | "photo" | "similar";

export interface DuplicateCandidate extends DedupeCandidate {
  sourceUrl: string;
  photoHashes: string[];
}

/** Photos au maximum sur une annonce complétée par d'autres membres. */
export const MAX_PHOTOS_COMPLETED = 10;

export function photoHashes(urls: string[]): string[] {
  return urls.map(hashFromUrl).filter((h): h is string => h !== null);
}

/** Les deux annonces sont supposées dans la même ville. */
export function duplicateReason(a: DuplicateCandidate, b: DuplicateCandidate): DuplicateReason | null {
  if (a.sourceUrl === b.sourceUrl) return "link";
  // Une agence réutilise parfois la même photo d'immeuble : il faut un autre point commun.
  const closeRent = Math.abs(a.totalRentEuros - b.totalRentEuros) <= 0.08 * Math.max(a.totalRentEuros, b.totalRentEuros);
  const samePhoto = a.photoHashes.some((x) => b.photoHashes.some((y) => isSamePhoto(x, y)));
  if (samePhoto && (closeRent || a.numberOfRooms === b.numberOfRooms)) return "photo";
  return isLikelyDuplicate(a, b) ? "similar" : null;
}

export interface ReservedTwin {
  id: string;
  publicAt: Date | null;
}

/**
 * Même logement ajouté par plusieurs personnes : la date de publication la
 * plus proche gagne, les autres annonces restent dans leur groupe
 * (publicAt nul). « taken » : une annonce publique existe déjà.
 */
export function settleDuplicates(publicAt: Date, twins: ReservedTwin[], now: Date): { taken: boolean; publicAt: Date | null; demote: string[] } {
  if (twins.some((t) => isListingPublic(t, now))) return { taken: true, publicAt: null, demote: [] };
  const planned = twins.filter((t): t is { id: string; publicAt: Date } => t.publicAt !== null);
  if (planned.some((t) => t.publicAt.getTime() <= publicAt.getTime())) return { taken: false, publicAt: null, demote: [] };
  return { taken: false, publicAt, demote: planned.map((t) => t.id) };
}
