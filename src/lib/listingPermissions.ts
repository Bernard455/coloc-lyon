/**
 * Logique pure des droits sur une annonce (sans dépendance serveur) —
 * testable seule. Applique la matrice du cahier des charges « gestion des
 * annonces » (HANDOFF §3). Les routes API doivent TOUJOURS appeler
 * canManageListing côté serveur avant d'agir.
 *
 * « Propriétaire » = Listing.createdById === userId de la personne connectée.
 */
import type { AppRole } from "@/lib/roles";
import { isAdminRole, isStaffRole } from "@/lib/roles";
import { isListingPublic } from "@/lib/listingVisibility";

/**
 * Statuts de visibilité. HIDDEN et ARCHIVED seront ajoutés à l'enum Prisma
 * ListingStatus par la migration de la phase 1 ; ils sont déclarés ici dès
 * maintenant pour que la logique soit prête et testée.
 */
export type ListingVisibilityStatus =
  | "ACTIVE"
  | "HIDDEN"
  | "ARCHIVED"
  | "EXPIRED"
  | "RENTED"
  | "SUSPICIOUS"
  | "PENDING_REVIEW";

export const LISTING_STATUSES: ListingVisibilityStatus[] = [
  "ACTIVE",
  "HIDDEN",
  "ARCHIVED",
  "EXPIRED",
  "RENTED",
  "SUSPICIOUS",
  "PENDING_REVIEW"
];

export const LISTING_STATUS_LABELS: Record<ListingVisibilityStatus, string> = {
  ACTIVE: "En ligne",
  HIDDEN: "Masquée",
  ARCHIVED: "Archivée",
  EXPIRED: "Expirée",
  RENTED: "Plus disponible",
  SUSPICIOUS: "Suspecte",
  PENDING_REVIEW: "En attente de vérification"
};

export type ListingAction =
  | "view"
  | "report"
  | "edit"
  | "markUnavailable"
  | "archive"
  | "hide"
  | "restore"
  | "confirmAvailable"
  | "handleReports"
  | "deletePermanently"
  | "viewHistory";

/** Personne qui agit. userId nul = visiteur non connecté. */
export interface ListingActor {
  userId: string | null;
  role: AppRole;
  /** Groupes dont la personne est membre ; absent = aucun. */
  groupIds?: string[];
}

/** Ce dont la vérification a besoin sur l'annonce. */
export interface ListingAccessInfo {
  status: ListingVisibilityStatus;
  createdById: string | null;
  /** Voir listingVisibility.ts : annonce réservée à un groupe tant que publicAt n'est pas passé. */
  publicAt: Date | null;
  exclusiveGroupId: string | null;
}

export interface PermissionResult {
  allowed: boolean;
  /** Motif du refus, en français, affichable. */
  reason?: string;
}

/** Statut obtenu après une action qui change la visibilité. */
export const ACTION_TARGET_STATUS: Partial<Record<ListingAction, ListingVisibilityStatus>> = {
  markUnavailable: "RENTED",
  archive: "ARCHIVED",
  hide: "HIDDEN",
  restore: "ACTIVE"
};

/** Statuts qu'un propriétaire ne peut plus modifier (décision de modération ou archivage). */
const OWNER_LOCKED_STATUSES: ListingVisibilityStatus[] = ["HIDDEN", "ARCHIVED", "SUSPICIOUS"];

export function parseListingStatus(value: unknown): ListingVisibilityStatus | null {
  return typeof value === "string" && (LISTING_STATUSES as string[]).includes(value)
    ? (value as ListingVisibilityStatus)
    : null;
}

export function isListingOwner(actor: ListingActor, listing: ListingAccessInfo): boolean {
  return actor.userId !== null && listing.createdById !== null && actor.userId === listing.createdById;
}

/** Annonce publique, ou réservée à un groupe dont la personne est membre. */
function isInAudience(actor: ListingActor, listing: ListingAccessInfo, now: Date): boolean {
  return isListingPublic(listing, now) || (listing.exclusiveGroupId !== null && (actor.groupIds ?? []).includes(listing.exclusiveGroupId));
}

/** Une annonce ACTIVE est visible par son public (tout le monde ou un groupe) ; staff et propriétaire voient le reste. */
export function canViewListing(actor: ListingActor, listing: ListingAccessInfo, now = new Date()): boolean {
  if (isStaffRole(actor.role) || isListingOwner(actor, listing)) return true;
  return listing.status === "ACTIVE" && isInAudience(actor, listing, now);
}

/**
 * Statuts « indisponibilité confirmée » : la page reste consultable par
 * tous (avec un bandeau, non indexée) pour qu'un groupe qui l'avait en
 * favori ou dans son comparateur comprenne ce qui s'est passé. Les autres
 * statuts non ACTIVE (masquée, archivée, suspecte, en attente) donnent une
 * page introuvable aux visiteurs.
 */
export const PUBLIC_UNAVAILABLE_STATUSES: ListingVisibilityStatus[] = ["RENTED", "EXPIRED"];

export type ListingPageAccess = "full" | "unavailable" | "notFound";

/** Accès à la page détail / à l'API détail d'une annonce. */
export function listingPageAccess(actor: ListingActor, listing: ListingAccessInfo, now = new Date()): ListingPageAccess {
  if (canViewListing(actor, listing, now)) return "full";
  if (PUBLIC_UNAVAILABLE_STATUSES.includes(listing.status) && isInAudience(actor, listing, now)) return "unavailable";
  return "notFound";
}

/** Une annonce non ACTIVE ne doit jamais être indexée par les moteurs de recherche. */
export function isListingIndexable(status: ListingVisibilityStatus): boolean {
  return status === "ACTIVE";
}

/** Texte du bandeau d'information affiché sur la page détail, ou null si l'annonce est en ligne. */
export function listingStatusNotice(status: ListingVisibilityStatus): string | null {
  switch (status) {
    case "ACTIVE":
      return null;
    case "RENTED":
      return "Ce logement n'est plus disponible : il a déjà été loué.";
    case "EXPIRED":
      return "Cette annonce a expiré : le logement n'est probablement plus disponible.";
    default:
      return `Annonce « ${LISTING_STATUS_LABELS[status]} » : visible uniquement par l'équipe et son propriétaire.`;
  }
}

const allow: PermissionResult = { allowed: true };
const deny = (reason: string): PermissionResult => ({ allowed: false, reason });

export function canManageListing(
  actor: ListingActor,
  action: ListingAction,
  listing: ListingAccessInfo
): PermissionResult {
  const staff = isStaffRole(actor.role);
  const admin = isAdminRole(actor.role);
  const owner = isListingOwner(actor, listing);

  // Rien n'est possible sur une annonce qu'on n'a pas le droit de voir.
  if (!canViewListing(actor, listing)) return deny("Annonce introuvable");

  switch (action) {
    case "view":
      return allow;

    case "report":
      // Ouvert à tous (y compris visiteurs) ; la limitation de débit est
      // appliquée par la route. Pas de signalement sur une annonce retirée.
      if (listing.status !== "ACTIVE") return deny("Cette annonce n'est plus en ligne");
      return allow;

    case "edit":
      if (staff) return allow;
      if (!owner) return deny("Seul le propriétaire ou l'équipe peut modifier cette annonce");
      if (OWNER_LOCKED_STATUSES.includes(listing.status)) {
        return deny("Cette annonce est verrouillée par la modération");
      }
      return allow;

    case "markUnavailable":
      // L'auteur ne retire pas lui-même : il pourrait cacher un bon logement
      // aux autres. Il envoie une demande (requestRemoval) à l'équipe.
      if (!staff) return deny("L'équipe vérifie avant de retirer une annonce");
      if (listing.status === "RENTED") return deny("L'annonce est déjà marquée indisponible");
      return allow;

    case "archive":
      if (!staff) return deny("L'équipe vérifie avant de retirer une annonce");
      if (listing.status === "ARCHIVED") return deny("L'annonce est déjà archivée");
      return allow;

    case "hide":
      if (!staff) return deny("Action réservée à l'équipe de modération");
      if (listing.status === "HIDDEN") return deny("L'annonce est déjà masquée");
      if (listing.status === "ARCHIVED") return deny("Une annonce archivée ne peut pas être masquée");
      return allow;

    case "restore":
      if (!staff) return deny("Action réservée à l'équipe de modération");
      if (listing.status === "ACTIVE") return deny("L'annonce est déjà en ligne");
      return allow;

    case "confirmAvailable":
      if (!staff) return deny("Action réservée à l'équipe de modération");
      if (listing.status !== "ACTIVE") return deny("Seule une annonce en ligne peut être confirmée");
      return allow;

    case "handleReports":
      return staff ? allow : deny("Action réservée à l'équipe de modération");

    case "deletePermanently":
      if (admin) return allow;
      if (!staff) return deny("Action réservée à l'équipe de modération");
      if (listing.status !== "ARCHIVED") {
        return deny("Un modérateur ne peut supprimer définitivement qu'une annonce déjà archivée");
      }
      return allow;

    case "viewHistory":
      return staff || owner ? allow : deny("Historique réservé au propriétaire et à l'équipe");

    default:
      return deny("Action inconnue");
  }
}

/**
 * Favori (personnel ou de groupe) vu par une personne : l'annonce est
 * renvoyée telle quelle, marquée « plus disponible » (louée / expirée), ou
 * retirée (listing nul) si la personne n'a plus le droit de la voir
 * (masquée, archivée, suspecte, en attente). Le favori reste supprimable
 * grâce à listingId.
 */
export function favoriteListingView<L extends ListingAccessInfo>(
  actor: ListingActor,
  listing: L
): { listing: L | null; listingAvailable: boolean; listingRemoved: boolean } {
  const access = listingPageAccess(actor, listing);
  if (access === "notFound") return { listing: null, listingAvailable: false, listingRemoved: true };
  return { listing, listingAvailable: listing.status === "ACTIVE", listingRemoved: false };
}
