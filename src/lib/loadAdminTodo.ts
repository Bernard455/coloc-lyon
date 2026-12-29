import { cache } from "react";
import { prisma } from "@/lib/db";
import { buildTodo } from "@/lib/adminTodo";
import { groupReportsByListing } from "@/lib/listingReports";

const LISTING = { id: true, title: true, city: true, status: true, sourceUrl: true } as const;

/**
 * Lit la file « À traiter ». Côté serveur, à n'appeler qu'après avoir vérifié
 * que la personne est de l'équipe. `cache` : une seule lecture par affichage,
 * partagée entre le menu et la page.
 */
export const loadAdminTodo = cache(async () => {
  const [reports, reviews, messages, stale] = await Promise.all([
    prisma.listingReport.findMany({
      where: { status: "PENDING" },
      select: { id: true, listingId: true, reason: true, comment: true, reporterHash: true, createdAt: true, listing: { select: LISTING } },
      orderBy: { createdAt: "asc" },
      take: 200
    }),
    prisma.listing.findMany({ where: { status: { in: ["SUSPICIOUS", "PENDING_REVIEW"] } }, select: LISTING, orderBy: { updatedAt: "asc" }, take: 50 }),
    prisma.contactMessage.findMany({ where: { read: false, archived: false }, orderBy: { createdAt: "asc" }, take: 50 }),
    prisma.listing.findMany({
      where: { status: "ACTIVE", freshness: { not: "OK" } },
      select: { ...LISTING, freshness: true },
      orderBy: { updatedAt: "asc" },
      take: 50
    })
  ]);

  const reportGroups = groupReportsByListing(reports, new Date()).map((g) => ({
    listing: g.reports[0].listing,
    priority: g.priority,
    distinctReporters: g.distinctReporters,
    // L'empreinte ne sort jamais du serveur.
    reports: g.reports.map(({ id, reason, comment }) => ({ id, reason, comment }))
  }));
  const items = buildTodo({ reportGroups, reviews, messages, stale });
  return { items, counts: { todo: items.length, reports: reportGroups.length, messages: messages.length } };
});
