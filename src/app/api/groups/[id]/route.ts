import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUserId } from "@/lib/auth-helpers";
import { getCurrentActor } from "@/lib/adminAuth";
import { favoriteListingView } from "@/lib/listingPermissions";
import { hideEmail } from "@/lib/groupView";

export const dynamic = "force-dynamic";

/** GET /api/groups/[id] — détails d'un groupe : membres + favoris partagés. Vérifie l'appartenance. */
export async function GET(_req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });

  const membership = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId: params.id, userId } }
  });
  if (!membership) return NextResponse.json({ error: "Tu n'es pas membre de ce groupe" }, { status: 403 });

  const group = await prisma.group.findUnique({
    where: { id: params.id },
    include: {
      members: { include: { user: { select: { id: true, name: true, email: true, image: true } } } },
      favorites: {
        include: {
          listing: { include: { photos: { orderBy: { position: "asc" } } } },
          user: { select: { id: true, name: true, email: true } }
        },
        orderBy: { createdAt: "desc" }
      }
    }
  });

  if (!group) return NextResponse.json({ error: "Groupe introuvable" }, { status: 404 });

  // Annonce masquée / archivée : contenu retiré ; louée / expirée : marquée « plus disponible ».
  const actor = await getCurrentActor();
  return NextResponse.json({
    group: {
      ...group,
      // Les membres ne voient pas l'adresse email complète des autres.
      members: group.members.map((m) => ({ ...m, user: hideEmail(m.user) })),
      favorites: group.favorites.map((f) => ({ ...f, user: hideEmail(f.user), ...favoriteListingView(actor, f.listing) }))
    }
  });
}
