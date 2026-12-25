import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { z } from "zod";
import { getCurrentUserId } from "@/lib/auth-helpers";
import { getCurrentActor } from "@/lib/adminAuth";
import { favoriteListingView, listingPageAccess } from "@/lib/listingPermissions";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ listingId: z.string().min(1).max(100), note: z.string().max(500).optional() });

/**
 * Favoris strictement personnels (groupId toujours null). Le partage vers
 * un groupe est géré par une route dédiée : /api/groups/[id]/favorites —
 * volontairement séparée pour ne pas mélanger deux logiques différentes
 * ("mon toggle perso" vs "ressource partagée par le groupe entier").
 */
export async function GET() {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ favorites: [] });

  const favorites = await prisma.favorite.findMany({
    where: { userId, groupId: null },
    include: { listing: { include: { photos: true } } },
    orderBy: { createdAt: "desc" }
  });
  // Annonce masquée / archivée : contenu retiré ; louée / expirée : marquée « plus disponible ».
  const actor = await getCurrentActor();
  return NextResponse.json({
    favorites: favorites.map((f) => ({ ...f, ...favoriteListingView(actor, f.listing) }))
  });
}

export async function POST(req: NextRequest) {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Demande invalide" }, { status: 400 });
  const { listingId, note } = parsed.data;

  const existing = await prisma.favorite.findFirst({ where: { userId, listingId, groupId: null } });
  if (existing) {
    await prisma.favorite.delete({ where: { id: existing.id } });
    return NextResponse.json({ favorited: false });
  }

  const listing = await prisma.listing.findUnique({
    where: { id: listingId },
    select: { status: true, createdById: true, publicAt: true, exclusiveGroupId: true }
  });
  if (!listing || listingPageAccess(await getCurrentActor(), listing) === "notFound") {
    return NextResponse.json({ error: "Annonce introuvable" }, { status: 404 });
  }

  await prisma.favorite.create({ data: { userId, listingId, note } });
  return NextResponse.json({ favorited: true });
}
