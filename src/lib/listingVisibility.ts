/**
 * Qui voit une annonce, et quand : un membre peut la réserver à son groupe,
 * 24 heures ou sans limite. Publique dès que publicAt est passé ; publicAt
 * nul = réservée au groupe. Logique pure.
 */
import type { Prisma } from "@prisma/client";
import { z } from "zod";

export const GROUP_FIRST_HOURS = 24;

export const VISIBILITIES = ["GROUP_FIRST", "PUBLIC", "GROUP_ONLY"] as const;
export type Visibility = (typeof VISIBILITIES)[number];

export const VISIBILITY_LABELS: Record<Visibility, { label: string; help: string }> = {
  GROUP_FIRST: { label: "Mon groupe d'abord", help: `Ton groupe a ${GROUP_FIRST_HOURS} h d'avance, puis tout le monde la voit.` },
  PUBLIC: { label: "Tout le monde", help: "Visible tout de suite sur Comparo." },
  GROUP_ONLY: { label: "Mon groupe seulement", help: "Elle n'apparaît jamais dans la recherche." }
};

/** Absent = tout le monde ; un choix de groupe sans groupe est refusé. */
export const visibilitySchema = z
  .object({ visibility: z.enum(VISIBILITIES).default("PUBLIC"), groupId: z.string().min(1).max(100).optional() })
  .refine((v) => v.visibility === "PUBLIC" || Boolean(v.groupId), "Choisis un groupe");

export interface VisibilityInfo {
  publicAt: Date | string | null;
  exclusiveGroupId: string | null;
}

export function visibilityColumns(visibility: Visibility, groupId: string | undefined, now: Date): { publicAt: Date | null; exclusiveGroupId: string | null } {
  if (visibility === "PUBLIC") return { publicAt: now, exclusiveGroupId: null };
  if (!groupId) throw new Error("Groupe manquant");
  return {
    publicAt: visibility === "GROUP_ONLY" ? null : new Date(now.getTime() + GROUP_FIRST_HOURS * 60 * 60 * 1000),
    exclusiveGroupId: groupId
  };
}

export function isListingPublic(listing: Pick<VisibilityInfo, "publicAt">, now = new Date()): boolean {
  return listing.publicAt !== null && new Date(listing.publicAt).getTime() <= now.getTime();
}

/** Une annonce réservée ne se partage que dans son groupe. */
export function canShareInGroup(listing: VisibilityInfo, groupId: string, now = new Date()): boolean {
  return isListingPublic(listing, now) || listing.exclusiveGroupId === groupId;
}

/** Filtre de toutes les listes publiques (recherche, plan du site, statistiques). */
export function publicListingWhere(now = new Date()) {
  return { status: "ACTIVE", publicAt: { lte: now } } satisfies Prisma.ListingWhereInput;
}

/** Texte affiché aux personnes qui voient une annonce encore réservée ; null si elle est publique. */
export function visibilityNotice(listing: Pick<VisibilityInfo, "publicAt">, now = new Date()): string | null {
  if (isListingPublic(listing, now)) return null;
  if (listing.publicAt === null) return "Réservé au groupe";
  const date = new Date(listing.publicAt).toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  return `Réservé au groupe jusqu'au ${date}`;
}
