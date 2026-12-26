import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUserId } from "@/lib/auth-helpers";
import { getCurrentActor } from "@/lib/adminAuth";
import { listingPageAccess } from "@/lib/listingPermissions";
import { canShareInGroup } from "@/lib/listingVisibility";
import { displayName } from "@/lib/groupView";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ listingId: z.string().min(1).max(100), note: z.string().max(500).optional() });

async function requireMembership(groupId: string, userId: string) {
  return prisma.groupMember.findUnique({ where: { groupId_userId: { groupId, userId } } });
}

/**
 * POST /api/groups/[id]/share — partage une annonce dans le groupe.
 * Idempotent et collaboratif : si CE logement est déjà partagé dans CE
 * groupe (par toi ou par n'importe quel autre membre), ne crée pas de
 * doublon et le signale plutôt que de "dé-partager" silencieusement.
 */
export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });

  const membership = await requireMembership(params.id, userId);
  if (!membership) return NextResponse.json({ error: "Tu n'es pas membre de ce groupe" }, { status: 403 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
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

  const existing = await prisma.favorite.findFirst({
    where: { groupId: params.id, listingId },
    include: { user: { select: { name: true, email: true } } }
  });

  if (existing) {
    return NextResponse.json({
      shared: false,
      alreadyShared: true,
      sharedBy: displayName(existing.user)
    });
  }

  await prisma.favorite.create({ data: { userId, listingId, groupId: params.id, note } });
  return NextResponse.json({ shared: true, alreadyShared: false });
}

/**
 * DELETE /api/groups/[id]/share — retire une annonce du groupe. N'importe
 * quel membre peut retirer un favori partagé, pas seulement celui qui
 * l'a ajouté (esprit collaboratif du groupe).
 */
export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });

  const membership = await requireMembership(params.id, userId);
  if (!membership) return NextResponse.json({ error: "Tu n'es pas membre de ce groupe" }, { status: 403 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Demande invalide" }, { status: 400 });
  const { listingId } = parsed.data;

  await prisma.favorite.deleteMany({ where: { groupId: params.id, listingId } });
  return NextResponse.json({ removed: true });
}
