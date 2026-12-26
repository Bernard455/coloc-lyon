import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentActor, isCurrentUserStaff } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ status: z.enum(["RESOLVED", "DISMISSED"]) });

/** PATCH /api/admin/reports/[id] — marque un signalement « traité » ou « rejeté ». L'annonce n'est pas modifiée. */
export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  if (!(await isCurrentUserStaff())) {
    return NextResponse.json({ error: "Accès réservé à l'équipe" }, { status: 403 });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Action invalide" }, { status: 400 });

  const actor = await getCurrentActor();
  // Condition PENDING : deux modérateurs ne peuvent pas traiter le même signalement.
  const { count } = await prisma.listingReport.updateMany({
    where: { id: params.id, status: "PENDING" },
    data: { status: parsed.data.status, handledById: actor.userId, handledAt: new Date() }
  });
  if (count === 0) return NextResponse.json({ error: "Signalement introuvable ou déjà traité" }, { status: 409 });
  return NextResponse.json({ ok: true });
}
