import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentActor } from "@/lib/adminAuth";
import { listingToDTO } from "@/lib/listingDTO";
import { listingPageAccess } from "@/lib/listingPermissions";
import { nearbyTransit } from "@/lib/transitAreas";

// Lit la base et la session à chaque appel.
export const dynamic = "force-dynamic";

/**
 * GET /api/listings/[id] — détail d'une annonce au format ListingDTO
 * (utilisé par le comparateur), avec son statut.
 * - annonce masquée / archivée / suspecte / en attente : 404 pour un
 *   visiteur (équipe et propriétaire exceptés) ;
 * - annonce réservée à un groupe : 404 hors du groupe ;
 * - annonce louée ou expirée : renvoyée avec `available: false`.
 */
export async function GET(_req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const listing = await prisma.listing.findUnique({
    where: { id: params.id },
    include: {
      photos: { orderBy: { position: "asc" } },
      _count: { select: { favorites: true } }
    }
  });

  if (!listing) {
    return NextResponse.json({ error: "Annonce introuvable" }, { status: 404 });
  }

  const actor = await getCurrentActor();
  const access = listingPageAccess(actor, listing);
  if (access === "notFound") {
    return NextResponse.json({ error: "Annonce introuvable" }, { status: 404 });
  }

  return NextResponse.json({
    listing: listingToDTO(listing),
    transit: nearbyTransit(listing),
    status: listing.status,
    available: listing.status === "ACTIVE"
  });
}
