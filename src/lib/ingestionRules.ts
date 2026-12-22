/**
 * Règles de la synchronisation (logique pure) : ce qu'elle a le droit de
 * faire au statut et au contenu d'une annonce. Une décision de l'équipe (masquée,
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

/** Contenu que la synchronisation met à jour sur une annonce existante. */
export interface SyncedContent {
  title: string;
  description: string;
  /** En centimes. */
  totalRent: number;
  photos: string[];
}

/** Champs modifiés par une personne, d'après les événements UPDATED de l'annonce. */
export function editedFields(events: readonly { metadata: unknown }[]): Set<string> {
  const fields = new Set<string>();
  for (const { metadata } of events) {
    const list = metadata && typeof metadata === "object" ? (metadata as { fields?: unknown }).fields : null;
    if (Array.isArray(list)) for (const f of list) if (typeof f === "string") fields.add(f);
  }
  return fields;
}

/** Contenu à enregistrer : celui de la source, sauf pour les champs modifiés par une personne. */
export function mergeSyncedContent(current: SyncedContent, incoming: SyncedContent, edited: ReadonlySet<string>): SyncedContent {
  return {
    title: edited.has("title") ? current.title : incoming.title,
    description: edited.has("description") ? current.description : incoming.description,
    totalRent: edited.has("totalRent") ? current.totalRent : incoming.totalRent,
    photos: edited.has("photos") || edited.has("mainPhotoUrl") ? current.photos : incoming.photos
  };
}

export interface SourceIdentity {
  source: string;
  sourceListingId: string;
  sourceUrl: string;
}

/**
 * Vrai si l'équipe a supprimé définitivement cette annonce (métadonnées des
 * événements DELETED) : la synchronisation ne doit pas la recréer. Les
 * suppressions antérieures à cette règle n'ont enregistré que l'adresse.
 */
export function wasDeletedByTeam(item: SourceIdentity, deletions: readonly { metadata: unknown }[]): boolean {
  return deletions.some(({ metadata }) => {
    if (!metadata || typeof metadata !== "object") return false;
    const d = metadata as Partial<Record<keyof SourceIdentity, unknown>>;
    const sameUrl = d.sourceUrl === item.sourceUrl;
    if (d.sourceListingId === undefined) return sameUrl;
    return d.sourceListingId === item.sourceListingId && (d.source === item.source || sameUrl);
  });
}
