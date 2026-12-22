/**
 * Fiabilité des annonces, côté serveur : examen quotidien par lots et
 * réexamen après un signalement. Les règles sont dans listingFreshness.ts.
 * Seule la fiabilité change, jamais le statut, et chaque changement est
 * journalisé dans la même transaction.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { buildListingEvent } from "@/lib/listingEvents";
import { evaluateFreshness, FRESHNESS_BATCH_SIZE } from "@/lib/listingFreshness";
import { ALERT_WINDOW_MS, isPriorityReport } from "@/lib/listingReports";

const select = {
  id: true,
  title: true,
  createdAt: true,
  updatedAt: true,
  lastVerifiedAt: true,
  freshness: true
} satisfies Prisma.ListingSelect;

type Row = Prisma.ListingGetPayload<{ select: typeof select }>;

/** Annonces traitées en parallèle, pour ménager les connexions à la base. */
const PARALLEL = 5;

async function refresh(rows: Row[], now: Date): Promise<number> {
  if (rows.length === 0) return 0;
  const reports = await prisma.listingReport.findMany({
    where: {
      listingId: { in: rows.map((l) => l.id) },
      status: "PENDING",
      createdAt: { gte: new Date(now.getTime() - ALERT_WINDOW_MS) }
    },
    select: { listingId: true, reporterHash: true, createdAt: true }
  });

  async function refreshOne(l: Row): Promise<boolean> {
    const priorityReports = isPriorityReport(reports.filter((r) => r.listingId === l.id), now);
    const { freshness, nextCheckAt } = evaluateFreshness({ ...l, priorityReports }, now);
    return prisma.$transaction(async (tx) => {
      // Conditions : si l'équipe a agi entre-temps, sa décision est conservée.
      const { count } = await tx.listing.updateMany({
        where: { id: l.id, status: "ACTIVE", updatedAt: l.updatedAt, freshness: l.freshness },
        // updatedAt conservé : un examen automatique n'est pas une modification.
        data: { freshness, nextCheckAt, updatedAt: l.updatedAt }
      });
      if (count === 0 || freshness === l.freshness) return false;
      const event = buildListingEvent({
        listing: l,
        type: "STATUS_CHANGED",
        actor: null,
        metadata: { freshnessFrom: l.freshness, freshnessTo: freshness }
      });
      await tx.listingEvent.create({ data: { ...event, metadata: event.metadata as Prisma.InputJsonValue } });
      return true;
    });
  }

  let changed = 0;
  for (let i = 0; i < rows.length; i += PARALLEL) {
    const results = await Promise.all(rows.slice(i, i + PARALLEL).map(refreshOne));
    changed += results.filter(Boolean).length;
  }
  return changed;
}

/** Examine un lot d'annonces en ligne arrivées à échéance (nextCheckAt sert de file d'attente). */
export async function refreshDueListings(now: Date): Promise<{ examined: number; changed: number }> {
  const rows = await prisma.listing.findMany({
    where: { status: "ACTIVE", OR: [{ nextCheckAt: null }, { nextCheckAt: { lte: now } }] },
    orderBy: { nextCheckAt: { sort: "asc", nulls: "first" } },
    take: FRESHNESS_BATCH_SIZE,
    select
  });
  return { examined: rows.length, changed: await refresh(rows, now) };
}

/** Réexamine une seule annonce, si elle est en ligne. */
export async function refreshListing(id: string, now: Date): Promise<void> {
  const row = await prisma.listing.findFirst({ where: { id, status: "ACTIVE" }, select });
  if (row) await refresh([row], now);
}
