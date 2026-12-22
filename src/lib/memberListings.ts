/** Règles d'ajout de logements par les membres. Logique pure. */
import { extractListingUrl } from "@/lib/listingTextParser";
import type { ReportReason } from "@/lib/listingReports";
import { isStaffRole } from "@/lib/roles";
import type { ListingActor, PermissionResult } from "@/lib/listingPermissions";

/** Limite anti-abus par personne et par 24 heures ; l'équipe n'est pas limitée. */
export const MAX_LISTINGS_PER_DAY = 10;

export function addListingDecision(actor: ListingActor, addedLast24h: number): PermissionResult {
  if (!actor.userId) return { allowed: false, reason: "Connecte-toi pour ajouter un logement" };
  if (isStaffRole(actor.role) || addedLast24h < MAX_LISTINGS_PER_DAY) return { allowed: true };
  return { allowed: false, reason: `Tu as déjà ajouté ${MAX_LISTINGS_PER_DAY} logements en 24 heures. Reviens demain, et merci !` };
}

/**
 * Demandes de l'auteur sur son annonce. Elle reste en ligne : la demande
 * arrive dans la file des signalements et l'équipe décide.
 */
export const REMOVAL_REQUESTS = ["ALREADY_RENTED", "REMOVE"] as const;
export type RemovalRequest = (typeof REMOVAL_REQUESTS)[number];

export const REMOVAL_REPORTS: Record<RemovalRequest, { reason: ReportReason; comment: string }> = {
  ALREADY_RENTED: { reason: "ALREADY_RENTED", comment: "L'auteur de l'annonce indique que le logement n'est plus disponible." },
  REMOVE: { reason: "OTHER", comment: "L'auteur de l'annonce demande son retrait du site." }
};

/** Le lien d'origine ne change plus après publication, sauf par l'équipe. */
export function canChangeSourceUrl(actor: ListingActor, before: string, after: string): boolean {
  const clean = (url: string) => extractListingUrl(url) ?? url;
  return isStaffRole(actor.role) || clean(before) === clean(after);
}
