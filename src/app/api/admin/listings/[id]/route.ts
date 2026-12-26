import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentActor, isCurrentUserStaff } from "@/lib/adminAuth";
import { canManageListing } from "@/lib/listingPermissions";
import { actionReasonSchema, listingInputSchema } from "@/lib/listingInput";
import { deleteListingPermanently, updateListing } from "@/lib/listingService";

import { newPhotosSchema } from "@/lib/listingPhotos";
import { saveWithPhotos } from "@/lib/photoStorage";

export const dynamic = "force-dynamic";

const forbidden = () => NextResponse.json({ error: "Accès réservé à l'équipe" }, { status: 403 });

/** GET /api/admin/listings/[id] — annonce complète + historique + droits de la personne connectée. */
export async function GET(_req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  if (!(await isCurrentUserStaff())) return forbidden();

  const listing = await prisma.listing.findUnique({
    where: { id: params.id },
    include: {
      photos: { orderBy: { position: "asc" } },
      createdBy: { select: { id: true, name: true, email: true } },
      _count: { select: { favorites: true } }
    }
  });
  if (!listing) return NextResponse.json({ error: "Annonce introuvable" }, { status: 404 });

  const events = await prisma.listingEvent.findMany({
    where: { listingId: listing.id },
    orderBy: { createdAt: "desc" },
    take: 100
  });

  const actor = await getCurrentActor();
  const permissions = Object.fromEntries(
    (["edit", "markUnavailable", "archive", "hide", "restore", "confirmAvailable", "deletePermanently"] as const).map((a) => [
      a,
      canManageListing(actor, a, listing)
    ])
  );

  return NextResponse.json({ listing, events, permissions });
}

/** PATCH /api/admin/listings/[id] — modification complète (même format que la création). */
export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  if (!(await isCurrentUserStaff())) return forbidden();
  const body = await req.json().catch(() => null);
  const parsed = listingInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Données invalides", details: parsed.error.flatten() }, { status: 400 });
  }

  const uploaded = newPhotosSchema.safeParse(body);
  if (!uploaded.success) return NextResponse.json({ error: "Une des photos n'est pas valide." }, { status: 400 });

  const actor = await getCurrentActor();
  const before = await prisma.photo.findMany({ where: { listingId: params.id }, orderBy: { position: "asc" }, select: { url: true } });
  const result = await saveWithPhotos(
    { kept: parsed.data.photos, added: uploaded.data.newPhotos, hashes: uploaded.data.photoHashes, before: before.map((p) => p.url) },
    (photos) => updateListing(params.id, { ...parsed.data, photos }, actor)
  );
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result.value);
}

const deleteSchema = z.object({ reason: actionReasonSchema });

/** DELETE /api/admin/listings/[id] — suppression définitive (admin ; modérateur si déjà archivée). */
export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  if (!(await isCurrentUserStaff())) return forbidden();
  const parsed = deleteSchema.safeParse((await req.json().catch(() => null)) ?? {});
  if (!parsed.success) return NextResponse.json({ error: "Données invalides" }, { status: 400 });

  const result = await deleteListingPermanently(params.id, await getCurrentActor(), parsed.data.reason);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result.value);
}
