/**
 * Pipeline d'ingestion réutilisable — cœur logique déjà existant dans
 * scrapers/run.ts (CLI), maintenant extrait en fonction pour pouvoir être
 * appelé à la fois par le CLI (`npm run ingest`), par le bouton admin
 * "Lancer une synchronisation maintenant", et par le cron automatique.
 * Aucune logique métier n'a changé — seul le point d'entrée est réutilisable.
 *
 * Étapes (inchangées) : récupération par adaptateur → géocodage (déjà fait
 * dans l'adaptateur manuel) → scoring IA → détection de suspicion →
 * upsert en base → déduplication inter-sources.
 * Nouveauté : les annonces d'une source qui ne réapparaissent plus dans un
 * run réussi sont marquées EXPIRED (au lieu de rester ACTIVE indéfiniment).
 * Chaque changement de statut est journalisé, et une décision de l'équipe
 * n'est jamais annulée (règles testées dans src/lib/ingestionRules.ts).
 */

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { editedFields, listingsToExpire, mergeSyncedContent, statusAfterSync, wasDeletedByTeam } from "@/lib/ingestionRules";
import { buildListingEvent, type ListingEventType } from "@/lib/listingEvents";
import { TO_VERIFY_AFTER_DAYS } from "@/lib/listingFreshness";
import { manualAdapter } from "./adapters/manual";
import { jinkaAdapter } from "./adapters/jinka.example";
import { computeQualityScore, detectSuspicious } from "@/lib/scoring";
import { clusterDuplicates, type DedupeCandidate } from "@/lib/dedupe";
import type { RawListing, SourceAdapter } from "./types";

const ADAPTERS: SourceAdapter[] = [manualAdapter, jinkaAdapter];

/** Événement automatique (SYSTEM) de la synchronisation. */
function syncEvent(listing: { id: string; title: string }, type: ListingEventType, from: string, to: string, source: string) {
  const event = buildListingEvent({ listing, type, actor: null, metadata: { from, to, source } });
  return { ...event, metadata: event.metadata as Prisma.InputJsonValue };
}

/**
 * Annonce déjà en base pour cet élément de la source, avec les champs
 * modifiés par une personne. Si l'équipe a corrigé la source elle-même,
 * l'annonce est retrouvée par son identifiant pour ne pas créer de doublon.
 */
async function findExisting(source: RawListing["source"], sourceListingId: string) {
  const rows = await prisma.listing.findMany({
    where: { sourceListingId },
    include: { photos: { orderBy: { position: "asc" } } }
  });
  if (rows.length === 0) return null;
  const events = await prisma.listingEvent.findMany({
    where: { listingId: { in: rows.map((l) => l.id) }, type: "UPDATED", actorKind: { not: "SYSTEM" } },
    select: { listingId: true, metadata: true }
  });
  const withEdits = rows.map((listing) => ({ listing, edited: editedFields(events.filter((e) => e.listingId === listing.id)) }));
  return withEdits.find((r) => r.listing.source === source) ?? withEdits.find((r) => r.edited.has("source")) ?? null;
}

export interface IngestionSummary {
  perSource: Array<{ source: string; configured: boolean; found: number; created: number; expired: number; error?: string }>;
  duplicateClusters: number;
  finishedAt: string;
}

export async function runIngestion(): Promise<IngestionSummary> {
  // Tableau vide = pas de restriction géographique à l'ingestion ; le
  // filtrage par ville se fait côté recherche (API /api/listings), pas ici.
  const cities: string[] = [];
  console.log(`[ingest] Démarrage — toutes villes (filtrage à la recherche)`);

  const summary: IngestionSummary = { perSource: [], duplicateClusters: 0, finishedAt: "" };

  for (const adapter of ADAPTERS) {
    const log = await prisma.ingestionLog.create({
      data: { source: adapter.source, status: "running" }
    });

    if (!adapter.isConfigured()) {
      console.log(`[ingest] ${adapter.source} — non configuré, ignoré`);
      await prisma.ingestionLog.update({
        where: { id: log.id },
        data: { status: "success", finishedAt: new Date(), errors: ["Source non configurée"] }
      });
      summary.perSource.push({ source: adapter.source, configured: false, found: 0, created: 0, expired: 0 });
      continue;
    }

    try {
      const raw = await adapter.fetchListings({ cities });
      console.log(`[ingest] ${adapter.source} — ${raw.length} annonces récupérées`);

      const deletions = await prisma.listingEvent.findMany({
        where: { type: "DELETED", actorKind: { not: "SYSTEM" } },
        select: { metadata: true }
      });

      const seenIds: string[] = [];
      let created = 0;

      for (const item of raw) {
        seenIds.push(item.sourceListingId);

        const found = await findExisting(item.source, item.sourceListingId);
        const existing = found?.listing ?? null;
        // Supprimée définitivement par l'équipe : ne pas la recréer.
        if (!existing && wasDeletedByTeam(item, deletions)) continue;
        const incoming = {
          title: item.title,
          description: item.description,
          totalRent: Math.round(item.totalRentEuros * 100),
          photos: item.photos
        };
        const content = found
          ? mergeSyncedContent({ ...found.listing, photos: found.listing.photos.map((p) => p.url) }, incoming, found.edited)
          : incoming;
        // Le score porte sur ce qui sera affiché : la synchronisation ne met à
        // jour que « content », le reste vient de l'annonce déjà en base.
        const facts = existing ?? item;

        // Médiane du marché local pour ce nb de chambres (utilisée par le scoring)
        const comparable = await prisma.listing.findMany({
          where: { city: facts.city, numberOfRooms: facts.numberOfRooms, status: "ACTIVE" },
          select: { totalRent: true }
        });
        const median = comparable.length
          ? comparable.map((c) => c.totalRent).sort((a, b) => a - b)[Math.floor(comparable.length / 2)] / 100
          : null;

        const scoreBreakdown = computeQualityScore({
          totalRentEuros: content.totalRent / 100,
          surfaceM2: facts.surfaceM2 ?? null,
          numberOfRooms: facts.numberOfRooms,
          propertyType: facts.propertyType,
          dpeRating: facts.dpeRating ?? null,
          distanceMetroM: null,
          distanceTramM: null,
          neighborhood: facts.neighborhood ?? null,
          furnished: facts.furnished ?? null,
          photosCount: content.photos.length,
          descriptionLength: content.description.length,
          marketMedianRentEuros: median
        });

        const suspicion = detectSuspicious({
          totalRentEuros: content.totalRent / 100,
          marketMedianRentEuros: median,
          photosCount: content.photos.length,
          descriptionLength: content.description.length,
          hasPhone: Boolean(facts.contactPhone),
          hasEmail: Boolean(facts.contactEmail),
          requestsUpfrontPaymentKeywords: /virement|paiement.{0,20}avant.{0,20}visite|western union/i.test(content.description)
        });

        const nextStatus = existing ? statusAfterSync(existing.status) : "ACTIVE";
        const cameBack = existing !== null && nextStatus !== existing.status;
        const verifiedAt = adapter.confirmsAvailability ? new Date() : undefined;

        const upsert = prisma.listing.upsert({
          where: existing
            ? { id: existing.id }
            : { source_sourceListingId: { source: item.source, sourceListingId: item.sourceListingId } },
          create: {
            title: item.title,
            description: item.description,
            propertyType: item.propertyType,
            totalRent: Math.round(item.totalRentEuros * 100),
            chargesIncluded: item.chargesIncluded,
            surfaceM2: item.surfaceM2,
            numberOfRooms: item.numberOfRooms,
            numberOfBathrooms: item.numberOfBathrooms,
            floor: item.floor,
            furnished: item.furnished,
            dpeRating: item.dpeRating,
            address: item.address,
            postalCode: item.postalCode,
            city: item.city,
            neighborhood: item.neighborhood,
            latitude: item.latitude,
            longitude: item.longitude,
            mainPhotoUrl: item.photos[0],
            photos: { create: item.photos.map((url, position) => ({ url, position })) },
            contactName: item.contactName,
            contactPhone: item.contactPhone,
            contactEmail: item.contactEmail,
            contactWhatsapp: item.contactWhatsapp,
            contactFormUrl: item.contactFormUrl,
            agencyName: item.agencyName,
            openingHours: item.openingHours,
            source: item.source,
            sourceUrl: item.sourceUrl,
            sourceListingId: item.sourceListingId,
            externalPublishedAt: item.publishedAt ? new Date(item.publishedAt) : undefined,
            qualityScore: scoreBreakdown.total,
            scoreBreakdown: scoreBreakdown as any,
            isSuspicious: suspicion.isSuspicious,
            suspiciousReasons: suspicion.reasons,
            status: "ACTIVE",
            lastVerifiedAt: verifiedAt,
            fourthRoomStatus: item.numberOfRooms >= 4 ? "COMPATIBLE" : "UNKNOWN"
          },
          update: {
            // Champs modifiés par l'équipe conservés (voir mergeSyncedContent).
            title: content.title,
            description: content.description,
            totalRent: content.totalRent,
            mainPhotoUrl: content.photos[0] ?? null,
            photos: { deleteMany: {}, create: content.photos.map((url, position) => ({ url, position })) },
            qualityScore: scoreBreakdown.total,
            scoreBreakdown: scoreBreakdown as any,
            isSuspicious: suspicion.isSuspicious,
            suspiciousReasons: suspicion.reasons,
            // Statut écrit seulement pour une annonce expirée qui réapparaît.
            ...(cameBack ? { status: nextStatus } : {}),
            lastVerifiedAt: verifiedAt,
            // Source à jour : l'annonce douteuse est réexaminée au prochain passage.
            ...((verifiedAt && existing?.freshness !== "OK") || cameBack ? { nextCheckAt: null } : {}),
            updatedAt: new Date()
          }
        });
        if (existing && cameBack) {
          await prisma.$transaction([
            upsert,
            prisma.listingEvent.create({ data: syncEvent(existing, "RESTORED", existing.status, nextStatus, adapter.source) })
          ]);
        } else {
          await upsert;
        }
        created++;
      }

      // Annonces de cette source plus vues dans ce run → expirées (retirées
      // du site) plutôt que laissées actives indéfiniment. Ne s'applique
      // qu'aux sources dont le run a réussi, pour ne jamais vider la base
      // à cause d'une panne temporaire d'une source.
      const activeFromSource = await prisma.listing.findMany({
        where: { source: adapter.source, status: "ACTIVE" },
        select: { id: true, title: true, sourceListingId: true }
      });
      const staffConfirmations = await prisma.listingEvent.findMany({
        where: {
          listingId: { in: activeFromSource.map((l) => l.id) },
          type: { in: ["RESTORED", "STATUS_CHANGED"] },
          actorKind: { in: ["ADMIN", "MODERATOR"] },
          createdAt: { gte: new Date(Date.now() - TO_VERIFY_AFTER_DAYS * 24 * 60 * 60 * 1000) }
        },
        select: { listingId: true }
      });
      const toExpire = listingsToExpire(activeFromSource, seenIds, new Set(staffConfirmations.map((e) => e.listingId)));
      if (toExpire.length > 0) {
        await prisma.$transaction([
          prisma.listing.updateMany({
            where: { id: { in: toExpire.map((l) => l.id) }, status: "ACTIVE" },
            data: { status: "EXPIRED" }
          }),
          prisma.listingEvent.createMany({
            data: toExpire.map((l) => syncEvent(l, "STATUS_CHANGED", "ACTIVE", "EXPIRED", adapter.source))
          })
        ]);
      }

      await prisma.ingestionLog.update({
        where: { id: log.id },
        data: { status: "success", finishedAt: new Date(), listingsFound: raw.length, listingsNew: created }
      });

      summary.perSource.push({
        source: adapter.source,
        configured: true,
        found: raw.length,
        created,
        expired: toExpire.length
      });
    } catch (err) {
      console.error(`[ingest] ${adapter.source} — erreur`, err);
      await prisma.ingestionLog.update({
        where: { id: log.id },
        data: { status: "failed", finishedAt: new Date(), errors: [String(err)] }
      });
      summary.perSource.push({
        source: adapter.source,
        configured: true,
        found: 0,
        created: 0,
        expired: 0,
        error: String(err)
      });
    }
  }

  // Déduplication inter-sources (inchangé)
  const active = await prisma.listing.findMany({
    where: { status: "ACTIVE" },
    select: { id: true, latitude: true, longitude: true, totalRent: true, surfaceM2: true, numberOfRooms: true, title: true, description: true }
  });
  const candidates: DedupeCandidate[] = active.map((l) => ({
    id: l.id,
    latitude: l.latitude,
    longitude: l.longitude,
    totalRentEuros: l.totalRent / 100,
    surfaceM2: l.surfaceM2,
    numberOfRooms: l.numberOfRooms,
    title: l.title,
    description: l.description
  }));
  const clusters = clusterDuplicates(candidates).filter((c) => c.length > 1);
  console.log(`[ingest] ${clusters.length} clusters de doublons détectés`);

  for (const clusterIds of clusters) {
    const cluster = await prisma.dedupeCluster.create({ data: {} });
    await prisma.listing.updateMany({ where: { id: { in: clusterIds } }, data: { dedupeClusterId: cluster.id } });
  }

  summary.duplicateClusters = clusters.length;
  summary.finishedAt = new Date().toISOString();

  console.log("[ingest] Terminé.");
  return summary;
}
