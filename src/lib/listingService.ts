/**
 * Opérations serveur sur les annonces (création, modification, changements
 * de statut, suppression définitive). Chaque opération :
 * 1. vérifie les droits avec canManageListing (côté serveur) ;
 * 2. écrit la modification ET l'événement ListingEvent dans la même
 *    transaction : aucune action sans trace dans le journal.
 *
 * Les règles elles-mêmes sont dans des modules purs testés :
 * listingPermissions.ts, listingAdmin.ts, listingEvents.ts, listingInput.ts.
 */
import { randomUUID } from "crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { computeQualityScore, detectSuspicious } from "@/lib/scoring";
import { canManageListing, type ListingAction, type ListingActor } from "@/lib/listingPermissions";
import { buildListingEvent, eventTypeForAction, type ListingEventType } from "@/lib/listingEvents";
import { changedFields, statusUpdateForAction, type StatusAction } from "@/lib/listingAdmin";
import { publicListingWhere, visibilityColumns, isListingPublic, type Visibility } from "@/lib/listingVisibility";
import { LEARNING_WINDOW, learnSite, type ReadingRecord, type SiteTrust } from "@/lib/siteLearning";
import { isStaffRole } from "@/lib/roles";
import { isLikelyDuplicate } from "@/lib/dedupe";
import { removeStoredPhotos } from "@/lib/photoStorage";
import { evaluateFreshness } from "@/lib/listingFreshness";
import { MANUAL_FORM_ID_PREFIX } from "@/lib/ingestionRules";
import { REMOVAL_REPORTS, type RemovalRequest } from "@/lib/memberListings";
import { listingColumnsFromInput, photosChanged, type ListingInput } from "@/lib/listingInput";

export type ServiceResult<T> = { ok: true; value: T } | { ok: false; status: number; error: string };

const fail = (status: number, error: string): { ok: false; status: number; error: string } => ({ ok: false, status, error });

function eventCreate(
  listing: { id: string; title: string },
  type: ListingEventType,
  actor: ListingActor | null,
  reason?: string | null,
  metadata?: Record<string, unknown>
) {
  const data = buildListingEvent({ listing, type, actor, reason, metadata });
  return prisma.listingEvent.create({
    data: { ...data, metadata: data.metadata as Prisma.InputJsonValue }
  });
}

/** Score qualité et détection de fraude, comparés aux annonces actives de la même ville. */
async function computeQuality(data: ListingInput, excludeId?: string) {
  const comparable = await prisma.listing.findMany({
    where: {
      city: data.city,
      numberOfRooms: data.numberOfRooms,
      status: "ACTIVE",
      ...(excludeId ? { id: { not: excludeId } } : {})
    },
    select: { totalRent: true }
  });
  const median = comparable.length
    ? comparable.map((c) => c.totalRent).sort((a, b) => a - b)[Math.floor(comparable.length / 2)] / 100
    : null;

  const scoreBreakdown = computeQualityScore({
    totalRentEuros: data.totalRentEuros,
    surfaceM2: data.surfaceM2 ?? null,
    numberOfRooms: data.numberOfRooms,
    propertyType: data.propertyType,
    dpeRating: data.dpeRating ?? null,
    distanceMetroM: null,
    distanceTramM: null,
    neighborhood: data.neighborhood ?? null,
    furnished: data.furnished ?? null,
    photosCount: data.photos.length,
    descriptionLength: data.description.length,
    marketMedianRentEuros: median
  });

  const suspicion = detectSuspicious({
    totalRentEuros: data.totalRentEuros,
    marketMedianRentEuros: median,
    photosCount: data.photos.length,
    descriptionLength: data.description.length,
    hasPhone: Boolean(data.contactPhone),
    // Sur une plateforme connue, le contact passe par l'annonce d'origine.
    hasEmail: Boolean(data.contactEmail) || data.originalSource !== "OTHER",
    requestsUpfrontPaymentKeywords: /virement|paiement.{0,20}avant.{0,20}visite|western union/i.test(data.description)
  });

  return {
    qualityScore: scoreBreakdown.total,
    scoreBreakdown: scoreBreakdown as unknown as Prisma.InputJsonValue,
    isSuspicious: suspicion.isSuspicious,
    suspiciousReasons: suspicion.reasons
  };
}

export interface CreateOptions {
  visibility: Visibility;
  /** Groupe à prévenir en premier ; l'appartenance est vérifiée par la route. */
  groupId?: string;
  reading?: ReadingRecord | null;
}

/**
 * Création par un membre ou l'équipe : la personne connectée devient
 * propriétaire. Réservée à un groupe, l'annonce entre aussi dans sa sélection.
 */
export async function createListing(data: ListingInput, actor: ListingActor, options: CreateOptions = { visibility: "PUBLIC" }) {
  const quality = await computeQuality(data);
  const audience = visibilityColumns(options.visibility, options.groupId, new Date());
  const id = await prisma.$transaction(async (tx) => {
    const listing = await tx.listing.create({
      data: {
        ...listingColumnsFromInput(data),
        ...quality,
        ...audience,
        createdById: actor.userId,
        photos: { create: data.photos.map((url, position) => ({ url, position })) },
        sourceListingId: `${MANUAL_FORM_ID_PREFIX}${randomUUID()}`,
        externalPublishedAt: new Date()
      }
    });
    const event = buildListingEvent({ listing, type: "CREATED", actor, metadata: { visibility: options.visibility, ...(options.reading ? { reading: options.reading } : {}) } });
    await tx.listingEvent.create({ data: { ...event, metadata: event.metadata as Prisma.InputJsonValue } });
    if (audience.exclusiveGroupId && actor.userId) {
      await tx.favorite.create({ data: { userId: actor.userId, listingId: listing.id, groupId: audience.exclusiveGroupId } });
    }
    return listing.id;
  });
  return prisma.listing.findUniqueOrThrow({ where: { id } });
}

/** Remplissage appris pour un site, à partir de ses dernières annonces publiées. */
export async function loadSiteTrust(site: string): Promise<SiteTrust> {
  const events = await prisma.listingEvent.findMany({
    where: { type: "CREATED", metadata: { path: ["reading", "site"], equals: site } },
    orderBy: { createdAt: "desc" },
    take: LEARNING_WINDOW,
    select: { metadata: true }
  });
  return learnSite(events.map((e) => (e.metadata as { reading?: unknown } | null)?.reading));
}

/**
 * Annonce déjà en ligne pour le même lien, ou qui décrit très probablement le
 * même logement. Une annonce réservée à un groupe dont la personne n'est pas
 * membre n'est pas signalée : ce serait révéler son existence.
 */
export async function findExistingListing(data: ListingInput, actor: ListingActor): Promise<{ id: string; title: string; sameLink: boolean } | null> {
  const visible: Prisma.ListingWhereInput = isStaffRole(actor.role)
    ? { status: "ACTIVE" }
    : { status: "ACTIVE", OR: [publicListingWhere(), { createdById: actor.userId ?? "" }, { exclusiveGroupId: { in: actor.groupIds ?? [] } }] };
  const sameLink = await prisma.listing.findFirst({
    where: { sourceUrl: data.sourceUrl, ...visible },
    select: { id: true, title: true }
  });
  if (sameLink) return { ...sameLink, sameLink: true };

  const nearby = await prisma.listing.findMany({
    where: { city: { equals: data.city, mode: "insensitive" }, numberOfRooms: data.numberOfRooms, ...visible },
    select: { id: true, title: true, description: true, latitude: true, longitude: true, totalRent: true, surfaceM2: true, numberOfRooms: true }
  });
  const candidate = { ...data, id: "", surfaceM2: data.surfaceM2 ?? null };
  const twin = nearby.find((l) => isLikelyDuplicate(candidate, { ...l, totalRentEuros: l.totalRent / 100 }));
  return twin ? { id: twin.id, title: twin.title, sameLink: false } : null;
}

/** Annonces ajoutées par cette personne depuis 24 heures. */
export async function countRecentListings(userId: string, now = new Date()): Promise<number> {
  return prisma.listing.count({ where: { createdById: userId, createdAt: { gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) } } });
}

/** Demande de l'auteur (« plus disponible » ou retrait) : signalement pour l'équipe, statut inchangé. */
export async function requestRemoval(
  listing: { id: string; title: string; status: string },
  request: RemovalRequest,
  actor: ListingActor
): Promise<ServiceResult<{ requested: true }>> {
  if (listing.status !== "ACTIVE") return fail(409, "Cette annonce n'est plus en ligne");
  const comments = Object.values(REMOVAL_REPORTS).map((r) => r.comment);
  const pending = await prisma.listingReport.findFirst({
    where: { listingId: listing.id, status: "PENDING", comment: { in: comments } },
    select: { id: true }
  });
  if (pending) return fail(409, "Ta demande est déjà envoyée, l'équipe va vérifier");

  const { reason, comment } = REMOVAL_REPORTS[request];
  await prisma.$transaction([
    prisma.listingReport.create({ data: { listingId: listing.id, reason, comment, reporterHash: null } }),
    eventCreate(listing, "REPORTED", actor, null, { reportReason: reason, byAuthor: true })
  ]);
  return { ok: true, value: { requested: true } };
}

/** L'auteur ouvre à tout le monde une annonce réservée à son groupe. Pas de retour en arrière. */
export async function publishListing(
  listing: { id: string; title: string; status: string; publicAt: Date | null },
  actor: ListingActor
): Promise<ServiceResult<{ published: true }>> {
  if (listing.status !== "ACTIVE") return fail(409, "Cette annonce n'est plus en ligne");
  if (isListingPublic(listing)) return fail(409, "Cette annonce est déjà visible par tout le monde");
  await prisma.$transaction([
    prisma.listing.update({ where: { id: listing.id }, data: visibilityColumns("PUBLIC", undefined, new Date()) }),
    eventCreate(listing, "UPDATED", actor, null, { fields: ["publicAt"] })
  ]);
  return { ok: true, value: { published: true } };
}

async function loadForAction(id: string) {
  return prisma.listing.findUnique({
    where: { id },
    include: { photos: { orderBy: { position: "asc" } } }
  });
}

function checkRight(actor: ListingActor, action: ListingAction, listing: { status: string; createdById: string | null; publicAt: Date | null; exclusiveGroupId: string | null }) {
  const right = canManageListing(actor, action, {
    status: listing.status as Parameters<typeof canManageListing>[2]["status"],
    createdById: listing.createdById,
    publicAt: listing.publicAt,
    exclusiveGroupId: listing.exclusiveGroupId
  });
  if (right.allowed) return null;
  return fail(right.reason === "Annonce introuvable" ? 404 : 403, right.reason ?? "Action non autorisée");
}

/** Modification complète d'une annonce (score recalculé, champs modifiés journalisés). */
export async function updateListing(id: string, data: ListingInput, actor: ListingActor): Promise<ServiceResult<{ id: string; changed: string[] }>> {
  const before = await loadForAction(id);
  if (!before) return fail(404, "Annonce introuvable");
  const denied = checkRight(actor, "edit", before);
  if (denied) return denied;

  const columns = listingColumnsFromInput(data);
  const newPhotos = data.photos;
  const oldPhotos = before.photos.map((p) => p.url);
  const changed = changedFields(before as unknown as Record<string, unknown>, columns as unknown as Record<string, unknown>);
  const photosDiffer = photosChanged(oldPhotos, newPhotos);
  if (photosDiffer) changed.push("photos");

  if (changed.length === 0) return { ok: true, value: { id, changed } };

  const quality = await computeQuality(data, id);
  await prisma.$transaction([
    // Photos : remplacées seulement si la liste a changé, et seulement celles de CETTE annonce.
    ...(photosDiffer ? [prisma.photo.deleteMany({ where: { listingId: id } })] : []),
    prisma.listing.update({
      where: { id },
      data: {
        ...columns,
        ...quality,
        ...(photosDiffer ? { photos: { create: newPhotos.map((url, position) => ({ url, position })) } } : {})
      }
    }),
    eventCreate({ id, title: data.title }, "UPDATED", actor, null, { fields: changed })
  ]);
  return { ok: true, value: { id, changed } };
}

/** Masquer, restaurer, archiver ou marquer « plus disponible ». */
export async function applyStatusAction(
  id: string,
  action: StatusAction,
  actor: ListingActor,
  reason?: string | null
): Promise<ServiceResult<{ id: string; status: string }>> {
  const listing = await loadForAction(id);
  if (!listing) return fail(404, "Annonce introuvable");
  const denied = checkRight(actor, action, listing);
  if (denied) return denied;

  const update = statusUpdateForAction(action, new Date());
  const type = eventTypeForAction(action) ?? "STATUS_CHANGED";
  await prisma.$transaction([
    prisma.listing.update({ where: { id }, data: update }),
    eventCreate(listing, type, actor, reason, { from: listing.status, to: update.status })
  ]);
  return { ok: true, value: { id, status: update.status } };
}

/** « Toujours disponible » : l'équipe confirme l'annonce, le compteur d'ancienneté repart de zéro. */
export async function confirmListingAvailable(
  id: string,
  actor: ListingActor,
  reason?: string | null
): Promise<ServiceResult<{ id: string; status: string }>> {
  const listing = await loadForAction(id);
  if (!listing) return fail(404, "Annonce introuvable");
  const denied = checkRight(actor, "confirmAvailable", listing);
  if (denied) return denied;

  const now = new Date();
  const next = evaluateFreshness({ createdAt: listing.createdAt, lastVerifiedAt: now, priorityReports: false }, now);
  await prisma.$transaction([
    prisma.listing.update({ where: { id }, data: { lastVerifiedAt: now, ...next } }),
    eventCreate(listing, "STATUS_CHANGED", actor, reason, {
      confirmed: true,
      freshnessFrom: listing.freshness,
      freshnessTo: next.freshness
    })
  ]);
  return { ok: true, value: { id, status: listing.status } };
}

/**
 * Suppression définitive d'UNE annonce (admin ; modérateur seulement si
 * déjà archivée). L'événement DELETED est conservé dans le journal (pas de
 * clé étrangère). Photos, favoris et éléments de comparateur liés sont
 * supprimés par la base (onDelete: Cascade).
 */
export async function deleteListingPermanently(
  id: string,
  actor: ListingActor,
  reason?: string | null
): Promise<ServiceResult<{ id: string }>> {
  const listing = await loadForAction(id);
  if (!listing) return fail(404, "Annonce introuvable");
  const denied = checkRight(actor, "deletePermanently", listing);
  if (denied) return denied;

  await prisma.$transaction([
    eventCreate(listing, "DELETED", actor, reason, {
      from: listing.status,
      // Identité dans la source : empêche la synchronisation de recréer l'annonce.
      source: listing.source,
      sourceListingId: listing.sourceListingId,
      sourceUrl: listing.sourceUrl
    }),
    prisma.listing.delete({ where: { id } })
  ]);
  await removeStoredPhotos(listing.photos.map((p) => p.url));
  return { ok: true, value: { id } };
}
