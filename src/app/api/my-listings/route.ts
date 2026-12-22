import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUserId } from "@/lib/auth-helpers";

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
      _count: { select: { favorites: true } }
    }
  });
  return NextResponse.json({
    listings: listings.map(({ totalRent, _count, ...l }) => ({ ...l, totalRentEuros: totalRent / 100, favorites: _count.favorites }))
  });
}
