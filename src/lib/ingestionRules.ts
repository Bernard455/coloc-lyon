/**
 * Règles de la synchronisation (logique pure) : ce qu'elle a le droit de
 * faire au statut d'une annonce. Une décision de l'équipe (masquée,
 * archivée, louée, suspecte, en attente) n'est jamais annulée par une source.
 */
import type { ListingVisibilityStatus } from "@/lib/listingPermissions";

/** Préfixe de sourceListingId des annonces saisies dans le formulaire de l'équipe. */
export const MANUAL_FORM_ID_PREFIX = "manual-form-";

/** Statut après réapparition dans une source : seule une annonce expirée revient en ligne. */
export function statusAfterSync(current: ListingVisibilityStatus): ListingVisibilityStatus {
  return current === "EXPIRED" ? "ACTIVE" : current;
}

export interface ExpiryCandidate {
  id: string;
  sourceListingId: string;
}

/**
 * Annonces absentes d'une source, à faire expirer. Rien n'expire si la
 * source n'a rien renvoyé (panne probable) ; les annonces du formulaire ne
 * viennent d'aucune source ; celles que l'équipe vient de confirmer ou de
 * restaurer sont conservées.
 */
export function listingsToExpire<L extends ExpiryCandidate>(
  active: L[],
  seenIds: readonly string[],
  confirmedByStaff: ReadonlySet<string>
): L[] {
  if (seenIds.length === 0) return [];
  const seen = new Set(seenIds);
  return active.filter(
    (l) => !seen.has(l.sourceListingId) && !l.sourceListingId.startsWith(MANUAL_FORM_ID_PREFIX) && !confirmedByStaff.has(l.id)
  );
}
