import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentActor, isCurrentUserStaff } from "@/lib/adminAuth";
import { STATUS_ACTIONS, type StatusAction } from "@/lib/listingAdmin";
import { actionReasonSchema } from "@/lib/listingInput";
import { applyStatusAction, confirmListingAvailable } from "@/lib/listingService";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  action: z.union([z.enum(STATUS_ACTIONS as [StatusAction, ...StatusAction[]]), z.literal("confirmAvailable")]),
  reason: actionReasonSchema
});

/**
 * POST /api/admin/listings/[id]/action — { action: "hide" | "restore" |
 * "archive" | "markUnavailable" | "confirmAvailable", reason? }. Droits vérifiés par la matrice
 * (canManageListing), événement journalisé dans la même transaction.
 */
export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  if (!(await isCurrentUserStaff())) {
    return NextResponse.json({ error: "Accès réservé à l'équipe" }, { status: 403 });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Action invalide" }, { status: 400 });

  const { action, reason } = parsed.data;
  const actor = await getCurrentActor();
  const result =
    action === "confirmAvailable"
      ? await confirmListingAvailable(params.id, actor, reason)
      : await applyStatusAction(params.id, action, actor, reason);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result.value);
}
