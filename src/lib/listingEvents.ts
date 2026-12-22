/**
 * Logique pure du journal d'événements des annonces (sans dépendance
 * serveur). Construit les données d'un futur ListingEvent ; l'écriture en
 * base sera faite par les routes une fois la migration de la phase 1
 * appliquée.
 *
 * Le journal garde un instantané du titre et l'id de l'annonce en simple
 * chaîne (sans clé étrangère) pour survivre à une suppression définitive.
 */
import type { AppRole } from "@/lib/roles";
import type { ListingAction } from "@/lib/listingPermissions";

export type ListingEventType =
  | "CREATED"
  | "UPDATED"
  | "MARKED_UNAVAILABLE"
  | "ARCHIVED"
  | "HIDDEN"
  | "RESTORED"
  | "DELETED"
  | "REPORTED"
  | "STATUS_CHANGED";

export type ActorKind = "SYSTEM" | "USER" | "MODERATOR" | "ADMIN";

/** Durée de conservation du journal (HANDOFF : 12 mois). */
export const EVENT_RETENTION_MONTHS = 12;
/** Longueur maximale d'un motif saisi. */
export const MAX_REASON_LENGTH = 500;
/** Longueur maximale de l'instantané du titre. */
export const MAX_TITLE_SNAPSHOT_LENGTH = 200;

export const EVENT_TYPE_LABELS: Record<ListingEventType, string> = {
  CREATED: "Création",
  UPDATED: "Modification",
  MARKED_UNAVAILABLE: "Marquée indisponible",
  ARCHIVED: "Archivage",
  HIDDEN: "Masquage",
  RESTORED: "Restauration",
  DELETED: "Suppression définitive",
  REPORTED: "Signalement",
  STATUS_CHANGED: "Changement de statut"
};

const ACTION_EVENT: Partial<Record<ListingAction, ListingEventType>> = {
  edit: "UPDATED",
  markUnavailable: "MARKED_UNAVAILABLE",
  archive: "ARCHIVED",
  hide: "HIDDEN",
  restore: "RESTORED",
  confirmAvailable: "STATUS_CHANGED",
  deletePermanently: "DELETED",
  report: "REPORTED"
};

/** Type d'événement à journaliser pour une action, ou null si l'action ne s'enregistre pas (lecture). */
export function eventTypeForAction(action: ListingAction): ListingEventType | null {
  return ACTION_EVENT[action] ?? null;
}

/** Acteur nul = action automatique (cron, règle) → SYSTEM. */
export function actorKindFor(actor: { role: AppRole } | null): ActorKind {
  if (!actor) return "SYSTEM";
  if (actor.role === "ADMIN") return "ADMIN";
  if (actor.role === "MODERATOR") return "MODERATOR";
  return "USER";
}

export interface ListingEventInput {
  listing: { id: string; title: string };
  type: ListingEventType;
  actor: { userId: string | null; role: AppRole } | null;
  reason?: string | null;
  metadata?: Record<string, unknown>;
}

export interface ListingEventData {
  listingId: string;
  listingTitle: string;
  type: ListingEventType;
  actorId: string | null;
  actorKind: ActorKind;
  reason: string | null;
  metadata: Record<string, unknown>;
}

function clean(text: string | null | undefined, max: number): string | null {
  if (typeof text !== "string") return null;
  const trimmed = text.trim();
  if (!trimmed) return null;
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed;
}

/** Données prêtes pour prisma.listingEvent.create({ data }). */
export function buildListingEvent(input: ListingEventInput): ListingEventData {
  return {
    listingId: input.listing.id,
    listingTitle: clean(input.listing.title, MAX_TITLE_SNAPSHOT_LENGTH) ?? "(sans titre)",
    type: input.type,
    actorId: input.actor?.userId ?? null,
    actorKind: actorKindFor(input.actor),
    reason: clean(input.reason, MAX_REASON_LENGTH),
    metadata: input.metadata ?? {}
  };
}

/** Date avant laquelle les événements peuvent être purgés. */
export function eventRetentionCutoff(now: Date, months: number = EVENT_RETENTION_MONTHS): Date {
  const cutoff = new Date(now.getTime());
  cutoff.setMonth(cutoff.getMonth() - months);
  return cutoff;
}

export function isEventExpired(createdAt: Date, now: Date, months: number = EVENT_RETENTION_MONTHS): boolean {
  return createdAt.getTime() < eventRetentionCutoff(now, months).getTime();
}
