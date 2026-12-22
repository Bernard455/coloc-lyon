/** Règles d'ajout de logements par les membres. Logique pure. */
import { isStaffRole } from "@/lib/roles";
import type { ListingActor, PermissionResult } from "@/lib/listingPermissions";

/** Limite anti-abus par personne et par 24 heures ; l'équipe n'est pas limitée. */
export const MAX_LISTINGS_PER_DAY = 10;

export function addListingDecision(actor: ListingActor, addedLast24h: number): PermissionResult {
  if (!actor.userId) return { allowed: false, reason: "Connecte-toi pour ajouter un logement" };
  if (isStaffRole(actor.role) || addedLast24h < MAX_LISTINGS_PER_DAY) return { allowed: true };
  return { allowed: false, reason: `Tu as déjà ajouté ${MAX_LISTINGS_PER_DAY} logements en 24 heures. Reviens demain, et merci !` };
}

/** Actions proposées à l'auteur dans « Mes annonces » (les autres restent à l'équipe). */
export const OWNER_ACTIONS = ["markUnavailable", "archive"] as const;
export type OwnerAction = (typeof OWNER_ACTIONS)[number];
