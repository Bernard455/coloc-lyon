import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentActor } from "@/lib/adminAuth";
import { listingInputSchema } from "@/lib/listingInput";
import { canManageListing, isListingOwner } from "@/lib/listingPermissions";
import { publishListing, requestRemoval, updateListing } from "@/lib/listingService";
import { canChangeSourceUrl, REMOVAL_REQUESTS } from "@/lib/memberListings";

import { cleanTitle, titleProblem } from "@/lib/listingTitle";
import { newPhotosSchema } from "@/lib/listingPhotos";
import { saveWithPhotos } from "@/lib/photoStorage";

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
export async function GET(_req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const own = await loadOwn(params.id);
  if (!own) return notFound();
  return NextResponse.json({ listing: own.listing, edit: canManageListing(own.actor, "edit", own.listing) });
}

/** PATCH — modification par l'auteur (droits revérifiés par updateListing, journalisée). */
export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const own = await loadOwn(params.id);
  if (!own) return notFound();
  const body = await req.json().catch(() => null);
  const parsed = listingInputSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Certaines informations sont invalides" }, { status: 400 });

  if (!canChangeSourceUrl(own.actor, own.listing.sourceUrl, parsed.data.sourceUrl)) {
    return NextResponse.json({ error: "Le lien d'origine ne peut plus être changé. Demande à l'équipe s'il est faux." }, { status: 403 });
  }

  if (parsed.data.title !== own.listing.title) {
    const problem = titleProblem(parsed.data.title);
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
    parsed.data.title = cleanTitle(parsed.data.title);
  }

  const uploaded = newPhotosSchema.safeParse(body);
  if (!uploaded.success) return NextResponse.json({ error: "Une des photos n'est pas valide." }, { status: 400 });
  // Droit vérifié avant tout envoi de photo ; seules les photos déjà présentes peuvent être gardées.
  const right = canManageListing(own.actor, "edit", own.listing);
  if (!right.allowed) return NextResponse.json({ error: right.reason }, { status: 403 });
  const before = own.listing.photos.map((p) => p.url);
  const result = await saveWithPhotos(
    { kept: before.filter((url) => parsed.data.photos.includes(url)), added: uploaded.data.newPhotos, hashes: uploaded.data.photoHashes, before },
    (photos) => updateListing(params.id, { ...parsed.data, photos }, own.actor)
  );
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result.value);
}

const requestSchema = z.object({ request: z.enum([...REMOVAL_REQUESTS, "PUBLISH"]) });

/** POST — { request } : rendre publique, ou demande à l'équipe (« plus disponible » ou retrait), l'annonce restant en ligne. */
export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const own = await loadOwn(params.id);
  if (!own) return notFound();
  const parsed = requestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Demande invalide" }, { status: 400 });

  const { request } = parsed.data;
  const result = request === "PUBLISH" ? await publishListing(params.id, own.actor) : await requestRemoval(own.listing, request, own.actor);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result.value);
}
