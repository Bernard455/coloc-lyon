import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUserId } from "@/lib/auth-helpers";
import { REMOVAL_REPORTS } from "@/lib/memberListings";

export const dynamic = "force-dynamic";

/** GET /api/my-listings — annonces ajoutées par la personne connectée, tous statuts. */
export async function GET() {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });

  const listings = await prisma.listing.findMany({
    where: { createdById: userId },
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      id: true,
      title: true,
      city: true,
      status: true,
      totalRent: true,
      numberOfRooms: true,
      createdAt: true,
      publicAt: true,
      reports: { where: { status: "PENDING", comment: { in: Object.values(REMOVAL_REPORTS).map((r) => r.comment) } }, select: { id: true }, take: 1 },
      _count: { select: { favorites: true } }
    }
  });
  return NextResponse.json({
    listings: listings.map(({ totalRent, _count, reports, ...l }) => ({ ...l, removalRequested: reports.length > 0, totalRentEuros: totalRent / 100, favorites: _count.favorites }))
  });
}
