import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentActor } from "@/lib/adminAuth";
import { listingInputSchema } from "@/lib/listingInput";
import { canManageListing, isListingOwner } from "@/lib/listingPermissions";
import { requestRemoval, updateListing } from "@/lib/listingService";
import { canChangeSourceUrl, REMOVAL_REQUESTS } from "@/lib/memberListings";

export const dynamic = "force-dynamic";

const notFound = () => NextResponse.json({ error: "Annonce introuvable" }, { status: 404 });

/** Annonce de la personne connectée, ou null (l'annonce d'un autre est « introuvable »). */
async function loadOwn(id: string) {
  const actor = await getCurrentActor();
  if (!actor.userId) return null;
  const listing = await prisma.listing.findUnique({
    where: { id },
    include: { photos: { orderBy: { position: "asc" } } }
  });
  return listing && isListingOwner(actor, listing) ? { actor, listing } : null;
}

/** GET — données du formulaire de modification. */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const own = await loadOwn(params.id);
  if (!own) return notFound();
  return NextResponse.json({ listing: own.listing, edit: canManageListing(own.actor, "edit", own.listing) });
}

/** PATCH — modification par l'auteur (droits revérifiés par updateListing, journalisée). */
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const own = await loadOwn(params.id);
  if (!own) return notFound();
  const parsed = listingInputSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Certaines informations sont invalides" }, { status: 400 });

  if (!canChangeSourceUrl(own.actor, own.listing.sourceUrl, parsed.data.sourceUrl)) {
    return NextResponse.json({ error: "Le lien d'origine ne peut plus être changé. Demande à l'équipe s'il est faux." }, { status: 403 });
  }

  const result = await updateListing(params.id, parsed.data, own.actor);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result.value);
}

const requestSchema = z.object({ request: z.enum(REMOVAL_REQUESTS) });

/** POST — { request } : demande à l'équipe (« plus disponible » ou retrait). L'annonce reste en ligne. */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const own = await loadOwn(params.id);
  if (!own) return notFound();
  const parsed = requestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Demande invalide" }, { status: 400 });

  const result = await requestRemoval(own.listing, parsed.data.request, own.actor);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result.value);
}
