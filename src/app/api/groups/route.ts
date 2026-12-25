import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUserId } from "@/lib/auth-helpers";

export const dynamic = "force-dynamic";

const createSchema = z.object({ name: z.string().trim().min(1).max(80) });
const MAX_GROUPS_OWNED = 20;

/** GET /api/groups — liste les groupes dont l'utilisateur connecté est membre. */
export async function GET() {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ groups: [] });

  const memberships = await prisma.groupMember.findMany({
    where: { userId },
    include: {
      group: {
        include: {
          _count: { select: { members: true, favorites: true } }
        }
      }
    },
    orderBy: { joinedAt: "desc" }
  });

  return NextResponse.json({ groups: memberships.map((m) => m.group) });
}

/** POST /api/groups — crée un nouveau groupe, avec l'utilisateur comme propriétaire + premier membre. */
export async function POST(req: NextRequest) {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });

  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Demande invalide" }, { status: 400 });
  const { name } = parsed.data;
  if ((await prisma.group.count({ where: { ownerId: userId } })) >= MAX_GROUPS_OWNED) {
    return NextResponse.json({ error: `Tu as déjà créé ${MAX_GROUPS_OWNED} groupes, c'est le maximum.` }, { status: 429 });
  }

  const group = await prisma.group.create({
    data: {
      name,
      ownerId: userId,
      members: { create: { userId } }
    }
  });

  return NextResponse.json({ group });
}
