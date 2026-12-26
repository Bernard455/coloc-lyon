import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUserId } from "@/lib/auth-helpers";
import { getCurrentActor } from "@/lib/adminAuth";
import { listingPageAccess } from "@/lib/listingPermissions";
import { canShareInGroup } from "@/lib/listingVisibility";

export const dynamic = "force-dynamic";

const shareSchema = z.object({ listingId: z.string().min(1).max(100), note: z.string().max(500).optional() });
const unshareSchema = z.object({ listingId: z.string() });

async function requireMembership(groupId: string, userId: string) {
  return prisma.groupMember.findUnique({ where: { groupId_userId: { groupId, userId } } });
}

/**
 * POST /api/groups/[id]/favorites — partage un logement dans le groupe.
 * Idempotent au niveau du GROUPE (pas de l'utilisateur) : si ce logement a
 * déjà été partagé par n'importe quel membre, on ne crée pas de doublon et
 * on renvoie alreadyShared: true plutôt que de "toggler" quoi que ce soit.
 */
export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });

  const membership = await requireMembership(params.id, userId);
  if (!membership) return NextResponse.json({ error: "Tu n'es pas membre de ce groupe" }, { status: 403 });

  const parsed = shareSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Demande invalide" }, { status: 400 });
  const { listingId, note } = parsed.data;
  const listing = await prisma.listing.findUnique({
    where: { id: listingId },
    select: { status: true, createdById: true, publicAt: true, exclusiveGroupId: true }
  });
  if (!listing || listingPageAccess(await getCurrentActor(), listing) === "notFound") {
    return NextResponse.json({ error: "Annonce introuvable" }, { status: 404 });
  }
  if (!canShareInGroup(listing, params.id)) {
    return NextResponse.json({ error: "Ce logement est réservé à un autre groupe pour le moment." }, { status: 403 });
  }

  const existing = await prisma.favorite.findFirst({ where: { groupId: params.id, listingId } });
  if (existing) {
    return NextResponse.json({ alreadyShared: true, addedBy: existing.userId });
  }

  await prisma.favorite.create({ data: { userId, listingId, groupId: params.id, note } });
  return NextResponse.json({ alreadyShared: false, shared: true });
}

/**
 * DELETE /api/groups/[id]/favorites — retire un logement du groupe.
 * N'importe quel membre peut retirer, pas seulement celui qui l'a ajouté
 * (c'est une ressource du groupe, pas une possession individuelle).
 */
export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });

  const membership = await requireMembership(params.id, userId);
  if (!membership) return NextResponse.json({ error: "Tu n'es pas membre de ce groupe" }, { status: 403 });

  const parsed = unshareSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Demande invalide" }, { status: 400 });
  const { listingId } = parsed.data;

  await prisma.favorite.deleteMany({ where: { groupId: params.id, listingId } });
  return NextResponse.json({ removed: true });
}
