import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentActor } from "@/lib/adminAuth";
import { MAX_PHOTOS_COMPLETED, photoHashes } from "@/lib/listingDuplicates";
import { listingInputSchema } from "@/lib/listingInput";
import { newPhotosSchema } from "@/lib/listingPhotos";
import { completePhotos, countRecentListings, findExistingListing, findListingByLink } from "@/lib/listingService";
import { extractListingUrl } from "@/lib/listingTextParser";
import { addListingDecision } from "@/lib/memberListings";
import { newPhotoIndexes } from "@/lib/photoHash";
import { saveWithPhotos } from "@/lib/photoStorage";

export const dynamic = "force-dynamic";

const linkSchema = z.object({ sourceUrl: z.string().url().max(2000) });

/**
 * POST /api/listings/[id]/photos — un membre qui voulait ajouter le même
 * logement complète l'annonce existante, seulement avec des photos qu'elle n'a
 * pas. Le serveur revérifie qu'il s'agit bien du même logement (lien, ou
 * formulaire complet ressemblant).
 */
export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const actor = await getCurrentActor();
  if (!actor.userId) return NextResponse.json({ error: "Connecte-toi pour ajouter des photos" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const uploaded = newPhotosSchema.safeParse(body);
  const link = linkSchema.safeParse(body);
  if (!uploaded.success || !link.success || uploaded.data.newPhotos.length === 0 || uploaded.data.photoHashes.length === 0) {
    return NextResponse.json({ error: "Une des photos n'est pas valide." }, { status: 400 });
  }
  const { newPhotos, photoHashes: hashes } = uploaded.data;

  const full = listingInputSchema.safeParse(body);
  const existing = full.success
    ? await findExistingListing(full.data, hashes, actor)
    : await findListingByLink(extractListingUrl(link.data.sourceUrl) ?? link.data.sourceUrl, actor);
  if (existing?.id !== params.id) return NextResponse.json({ error: "Annonce introuvable" }, { status: 404 });

  const decision = addListingDecision(actor, await countRecentListings(actor.userId));
  if (!decision.allowed) return NextResponse.json({ error: decision.reason }, { status: 429 });

  // Relues ici : quelqu'un a pu en ajouter entre-temps.
  const before = (await prisma.photo.findMany({ where: { listingId: existing.id }, orderBy: { position: "asc" }, select: { url: true } })).map((p) => p.url);
  const indexes = newPhotoIndexes(photoHashes(before), hashes, MAX_PHOTOS_COMPLETED - before.length);
  if (indexes.length === 0) return NextResponse.json({ added: 0 });

  const result = await saveWithPhotos(
    { kept: before, added: indexes.map((i) => newPhotos[i]), hashes: indexes.map((i) => hashes[i]), before, max: MAX_PHOTOS_COMPLETED },
    (photos) => completePhotos(existing, before, photos, actor)
  );
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result.value);
}
