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
import { canManageListing, canViewListing, type ListingAction, type ListingActor } from "@/lib/listingPermissions";
import { buildListingEvent, eventTypeForAction, type ListingEventType } from "@/lib/listingEvents";
import { changedFields, statusUpdateForAction, type StatusAction } from "@/lib/listingAdmin";
import { visibilityColumns, isListingPublic, type Visibility } from "@/lib/listingVisibility";
import { LEARNING_WINDOW, learnSite, type ReadingRecord, type SiteTrust } from "@/lib/siteLearning";
import { duplicateReason, photoHashes, settleDuplicates, type DuplicateCandidate, type DuplicateReason } from "@/lib/listingDuplicates";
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
  /** « C'est un autre logement » malgré la ressemblance : l'équipe vérifie avant la mise en ligne. */
  contested?: boolean;
}

/**
 * Création par un membre ou l'équipe : la personne connectée devient
 * propriétaire. Réservée à un groupe, l'annonce entre aussi dans sa sélection.
 * Un seul logement = une seule annonce publique : voir settleDuplicates.
 */
export async function createListing(data: ListingInput, actor: ListingActor, options: CreateOptions = { visibility: "PUBLIC" }): Promise<ServiceResult<CreatedListing>> {
  const now = new Date();
  const quality = await computeQuality(data);
  const twins = await findTwins(candidateFromInput(data));
  const sameLink = twins.filter((t) => t.reason === "link");
  const lookalike = twins.find((t) => t.reason !== "link");
  // Contestée : publique seulement après l'accord de l'équipe, donc sans avance pour le groupe.
  const audience = options.contested ? visibilityColumns("PUBLIC", undefined, now) : visibilityColumns(options.visibility, options.groupId, now);
  const plan = settleDuplicates(audience.publicAt, sameLink, now);
  // En attente de vérification, elle n'écarte aucune autre annonce.
  if (options.contested) plan.demote = [];
  if (plan.taken) return fail(409, ALREADY_ONLINE);
  const id = await prisma.$transaction(async (tx) => {
    const listing = await tx.listing.create({
      data: {
        ...listingColumnsFromInput(data),
        ...quality,
        ...audience,
        publicAt: plan.publicAt,
        ...(options.contested ? { status: "PENDING_REVIEW" as const } : {}),
        createdById: actor.userId,
        photos: { create: data.photos.map((url, position) => ({ url, position })) },
        sourceListingId: `${MANUAL_FORM_ID_PREFIX}${randomUUID()}`,
        externalPublishedAt: new Date()
      }
    });
    const event = buildListingEvent({ listing, type: "CREATED", actor, metadata: { visibility: options.visibility, ...(plan.publicAt ? {} : { duplicate: true }), ...(options.reading ? { reading: options.reading } : {}) } });
    await tx.listingEvent.create({ data: { ...event, metadata: event.metadata as Prisma.InputJsonValue } });
    if (audience.exclusiveGroupId && actor.userId) {
      await tx.favorite.create({ data: { userId: actor.userId, listingId: listing.id, groupId: audience.exclusiveGroupId } });
    }
    await demoteTwins(tx, sameLink, plan.demote, listing.id);
    if (lookalike) await reportLookalike(tx, listing.id, lookalike);
    return listing.id;
  });
  const created = await prisma.listing.findUniqueOrThrow({ where: { id } });
  return { ok: true, value: created };
}

const ALREADY_ONLINE = "Ce logement est déjà sur le site. Une seule annonce par logement.";

type CreatedListing = Prisma.ListingGetPayload<object>;

const TWIN_SELECT = {
  id: true, title: true, description: true, latitude: true, longitude: true, totalRent: true, surfaceM2: true, numberOfRooms: true,
  sourceUrl: true, city: true, status: true, publicAt: true, exclusiveGroupId: true, createdById: true,
  photos: { orderBy: { position: "asc" }, select: { url: true } }
} satisfies Prisma.ListingSelect;

type TwinRow = Prisma.ListingGetPayload<{ select: typeof TWIN_SELECT }>;
type Twin = TwinRow & { reason: DuplicateReason };

/** hashes : empreintes des photos pas encore envoyées. */
function candidateFromInput(data: ListingInput, hashes: string[] = []): DuplicateCandidate & { city: string } {
  return { ...data, id: "", surfaceM2: data.surfaceM2 ?? null, photoHashes: [...photoHashes(data.photos), ...hashes] };
}

function candidateFromRow(row: TwinRow): DuplicateCandidate & { city: string } {
  return { ...row, totalRentEuros: row.totalRent / 100, photoHashes: photoHashes(row.photos.map((p) => p.url)) };
}

/** Annonces en ligne (publiques ou réservées) du même logement, les plus anciennes d'abord. */
async function findTwins(candidate: DuplicateCandidate & { city: string }): Promise<Twin[]> {
  const rows = await prisma.listing.findMany({
    where: {
      status: "ACTIVE",
      id: { not: candidate.id },
      OR: [{ sourceUrl: candidate.sourceUrl }, { city: { equals: candidate.city, mode: "insensitive" } }]
    },
    select: TWIN_SELECT,
    orderBy: { createdAt: "asc" }
  });
  return rows.flatMap((row) => {
    const reason = duplicateReason(candidate, candidateFromRow(row));
    return reason ? [{ ...row, reason }] : [];
  });
}

/** Un autre membre a rendu le logement public avant : ces annonces restent dans leur groupe. */
async function demoteTwins(tx: Prisma.TransactionClient, twins: Twin[], ids: string[], duplicateOf: string) {
  for (const twin of twins.filter((t) => ids.includes(t.id))) {
    await tx.listing.update({ where: { id: twin.id }, data: { publicAt: null } });
    const event = buildListingEvent({ listing: twin, type: "UPDATED", actor: null, metadata: { fields: ["publicAt"], duplicateOf } });
    await tx.listingEvent.create({ data: { ...event, metadata: event.metadata as Prisma.InputJsonValue } });
  }
}

/** Ressemblance sans certitude : l'équipe tranche dans la file des signalements. */
async function reportLookalike(tx: Prisma.TransactionClient, listingId: string, twin: Twin) {
  const comment = `Peut-être le même logement que « ${twin.title} » (/listing/${twin.id}).`.slice(0, 500);
  await tx.listingReport.create({ data: { listingId, reason: "DUPLICATE", comment, reporterHash: null } });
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

export interface ExistingListing {
  id: string;
  title: string;
  reason: DuplicateReason;
  photos: string[];
}

function toExisting(twins: Twin[], actor: ListingActor): ExistingListing | null {
  const visible = twins.filter((t) => canViewListing(actor, t));
  const rank = (t: Twin) => (t.reason === "link" ? 0 : 2) + (isListingPublic(t) ? 0 : 1);
  const best = visible.sort((a, b) => rank(a) - rank(b))[0];
  return best ? { id: best.id, title: best.title, reason: best.reason, photos: best.photos.map((p) => p.url) } : null;
}

/**
 * Annonce du même logement que la personne a le droit de voir. Une annonce
 * réservée à un autre groupe n'est pas montrée ; settleDuplicates s'en occupe.
 */
export async function findExistingListing(data: ListingInput, hashes: string[], actor: ListingActor): Promise<ExistingListing | null> {
  return toExisting(await findTwins(candidateFromInput(data, hashes)), actor);
}

/** Même question avec le lien seul, avant de remplir le formulaire. */
export async function findListingByLink(sourceUrl: string, actor: ListingActor): Promise<ExistingListing | null> {
  const rows = await prisma.listing.findMany({ where: { sourceUrl, status: "ACTIVE" }, select: TWIN_SELECT, orderBy: { createdAt: "asc" } });
  return toExisting(rows.map((r) => ({ ...r, reason: "link" as const })), actor);
}

/** Photos nouvelles d'un autre membre, ajoutées à la suite de l'annonce existante. */
export async function completePhotos(listing: { id: string; title: string }, before: string[], photos: string[], actor: ListingActor): Promise<ServiceResult<{ added: number }>> {
  const added = photos.slice(before.length);
  await prisma.$transaction([
    prisma.listing.update({
      where: { id: listing.id },
      data: {
        ...(before.length === 0 ? { mainPhotoUrl: added[0] } : {}),
        photos: { create: added.map((url, i) => ({ url, position: before.length + i })) }
      }
    }),
    eventCreate(listing, "UPDATED", actor, null, { fields: ["photos"], completed: true })
  ]);
  return { ok: true, value: { added: added.length } };
}

/** Annonces ajoutées ou complétées par cette personne depuis 24 heures. */
export async function countRecentListings(userId: string, now = new Date()): Promise<number> {
  const since = { gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) };
  const [created, completed] = await Promise.all([
    prisma.listing.count({ where: { createdById: userId, createdAt: since } }),
    prisma.listingEvent.count({ where: { actorId: userId, type: "UPDATED", createdAt: since, metadata: { path: ["completed"], equals: true } } })
  ]);
  return created + completed;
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
export async function publishListing(id: string, actor: ListingActor): Promise<ServiceResult<{ published: true }>> {
  const listing = await prisma.listing.findUnique({ where: { id }, select: TWIN_SELECT });
  if (!listing) return fail(404, "Annonce introuvable");
  if (listing.status !== "ACTIVE") return fail(409, "Cette annonce n'est plus en ligne");
  if (isListingPublic(listing)) return fail(409, "Cette annonce est déjà visible par tout le monde");

  const now = new Date();
  const twins = await findTwins(candidateFromRow(listing));
  const sameLink = twins.filter((t) => t.reason === "link");
  const lookalike = twins.find((t) => t.reason !== "link");
  const plan = settleDuplicates(now, sameLink, now);
  if (plan.taken) return fail(409, "Un autre membre a déjà publié ce logement. Ton annonce reste dans ton groupe.");
  await prisma.$transaction(async (tx) => {
    await tx.listing.update({ where: { id }, data: visibilityColumns("PUBLIC", undefined, now) });
    const event = buildListingEvent({ listing, type: "UPDATED", actor, metadata: { fields: ["publicAt"] } });
    await tx.listingEvent.create({ data: { ...event, metadata: event.metadata as Prisma.InputJsonValue } });
    await demoteTwins(tx, sameLink, plan.demote, id);
    if (lookalike) await reportLookalike(tx, id, lookalike);
  });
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
