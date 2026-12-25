import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getCurrentActor, isCurrentUserStaff } from "@/lib/adminAuth";
import { ADMIN_PAGE_SIZE, parseAdminListingQuery } from "@/lib/listingAdmin";
import { LISTING_SOURCES, listingInputSchema } from "@/lib/listingInput";
import { createListing } from "@/lib/listingService";
import { newPhotosSchema } from "@/lib/listingPhotos";
import { saveWithPhotos } from "@/lib/photoStorage";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/listings — tableau de bord de l'équipe : toutes les
 * annonces, quel que soit leur statut. Filtres : status, source, freshness, q (titre,
 * ville, adresse, quartier), page.
 */
export async function GET(req: NextRequest) {
  if (!(await isCurrentUserStaff())) {
    return NextResponse.json({ error: "Accès réservé à l'équipe" }, { status: 403 });
  }

  const query = parseAdminListingQuery(req.nextUrl.searchParams, LISTING_SOURCES);
  const where: Prisma.ListingWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    // La fiabilité ne concerne que les annonces en ligne.
    ...(query.freshness ? { freshness: query.freshness, AND: { status: "ACTIVE" } } : {}),
    ...(query.source ? { source: query.source as Prisma.ListingWhereInput["source"] } : {}),
    ...(query.q
      ? {
          OR: [
            { title: { contains: query.q, mode: "insensitive" } },
            { city: { contains: query.q, mode: "insensitive" } },
            { address: { contains: query.q, mode: "insensitive" } },
            { neighborhood: { contains: query.q, mode: "insensitive" } }
          ]
        }
      : {})
  };

  const [total, listings, countsByStatus] = await Promise.all([
    prisma.listing.count({ where }),
    prisma.listing.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (query.page - 1) * ADMIN_PAGE_SIZE,
      take: ADMIN_PAGE_SIZE,
      select: {
        id: true,
        title: true,
        city: true,
        status: true,
        freshness: true,
        source: true,
        totalRent: true,
        qualityScore: true,
        isSuspicious: true,
        createdById: true,
        publicAt: true,
        updatedAt: true,
        _count: { select: { favorites: true } }
      }
    }),
    prisma.listing.groupBy({ by: ["status"], _count: { _all: true } })
  ]);

  return NextResponse.json({
    listings: listings.map((l) => ({ ...l, totalRentEuros: l.totalRent / 100 })),
    total,
    page: query.page,
    pageSize: ADMIN_PAGE_SIZE,
    countsByStatus: Object.fromEntries(countsByStatus.map((c) => [c.status, c._count._all]))
  });
}

/**
 * POST /api/admin/listings — création manuelle (formulaire
 * `/admin/ajouter-annonce`). La personne connectée devient propriétaire de
 * l'annonce et l'événement CREATED est journalisé.
 */
export async function POST(req: NextRequest) {
  if (!(await isCurrentUserStaff())) {
    return NextResponse.json({ error: "Accès réservé à l'équipe" }, { status: 403 });
  }
  const body = await req.json().catch(() => null);
  const parsed = listingInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Données invalides", details: parsed.error.flatten() }, { status: 400 });
  }

  const uploaded = newPhotosSchema.safeParse(body);
  if (!uploaded.success) return NextResponse.json({ error: "Une des photos n'est pas valide." }, { status: 400 });

  const actor = await getCurrentActor();
  const saved = await saveWithPhotos({ kept: parsed.data.photos, added: uploaded.data.newPhotos }, async (photos) => ({
    ok: true,
    value: await createListing({ ...parsed.data, photos }, actor)
  }));
  if (!saved.ok) return NextResponse.json({ error: saved.error }, { status: saved.status });
  return NextResponse.json({ listing: saved.value }, { status: 201 });
}
