import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getCurrentActor } from "@/lib/adminAuth";
import { buildListingEvent } from "@/lib/listingEvents";
import { canManageListing } from "@/lib/listingPermissions";
import { checkReportLimits, isHoneypotFilled, reportInputSchema, SAME_LISTING_WINDOW_MS } from "@/lib/listingReports";
import { refreshListing } from "@/lib/freshnessService";
import { clientIp, reporterFingerprint } from "@/lib/reporterFingerprint";

export const dynamic = "force-dynamic";

/**
 * POST /api/listings/[id]/report — signalement public (visiteurs compris).
 * Ne change jamais le statut de l'annonce : il alimente la file
 * /admin/signalements.
 */
export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const parsed = reportInputSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Signalement invalide" }, { status: 400 });
  // Robot : même réponse qu'un succès, mais rien n'est enregistré.
  if (isHoneypotFilled(parsed.data)) return NextResponse.json({ ok: true }, { status: 201 });

  const listing = await prisma.listing.findUnique({
    where: { id: params.id },
    select: { id: true, title: true, status: true, createdById: true, publicAt: true, exclusiveGroupId: true }
  });
  if (!listing) return NextResponse.json({ error: "Annonce introuvable" }, { status: 404 });

  const actor = await getCurrentActor();
  const right = canManageListing(actor, "report", listing);
  if (!right.allowed) {
    return NextResponse.json({ error: right.reason }, { status: right.reason === "Annonce introuvable" ? 404 : 403 });
  }

  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) return NextResponse.json({ error: "Signalement indisponible pour le moment" }, { status: 503 });

  const now = new Date();
  const reporterHash = reporterFingerprint(clientIp(req.headers), secret);
  const past = await prisma.listingReport.findMany({
    where: { reporterHash, createdAt: { gte: new Date(now.getTime() - SAME_LISTING_WINDOW_MS) } },
    select: { listingId: true, reporterHash: true, createdAt: true }
  });
  const limit = checkReportLimits(past, listing.id, now);
  if (limit !== "OK") {
    const error =
      limit === "ALREADY_REPORTED"
        ? "Cette annonce a déjà été signalée depuis ta connexion dans les dernières 24 heures."
        : "Trop de signalements en peu de temps. Réessaie dans une heure.";
    return NextResponse.json({ error }, { status: 429 });
  }

  // L'historique ne garde ni l'identité de la personne ni son commentaire.
  const event = buildListingEvent({
    listing,
    type: "REPORTED",
    actor: { userId: null, role: actor.role },
    metadata: { reportReason: parsed.data.reason }
  });
  await prisma.$transaction([
    prisma.listingReport.create({
      data: { listingId: listing.id, reason: parsed.data.reason, comment: parsed.data.comment || null, reporterHash }
    }),
    prisma.listingEvent.create({ data: { ...event, metadata: event.metadata as Prisma.InputJsonValue } })
  ]);
  // Seuil de signalements atteint → « à vérifier ». Le signalement est déjà
  // enregistré : un échec ici ne doit pas le faire paraître refusé.
  try {
    await refreshListing(listing.id, now);
  } catch (err) {
    console.error("[fiabilite] Réexamen après signalement impossible", err);
  }
  return NextResponse.json({ ok: true }, { status: 201 });
}
