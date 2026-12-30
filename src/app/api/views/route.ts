import { NextRequest, NextResponse } from "next/server";
import { isCurrentUserStaff } from "@/lib/adminAuth";
import { prisma } from "@/lib/db";
import { publicListingWhere } from "@/lib/listingVisibility";
import { dayColumn, isBot, parisDay, viewSchema } from "@/lib/pageViews";
import { isAllowed } from "@/lib/rateLimit";
import { clientIp } from "@/lib/reporterFingerprint";

export const dynamic = "force-dynamic";

const done = () => new NextResponse(null, { status: 204 });

/**
 * POST /api/views — ajoute 1 au total du jour. N'enregistre rien sur la personne :
 * l'adresse IP sert seulement, en mémoire, à limiter les abus. L'équipe, les
 * robots et les autres sites reçoivent la même réponse, sans être comptés.
 */
export async function POST(req: NextRequest) {
  const parsed = viewSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Page inconnue" }, { status: 400 });

  const site = req.headers.get("sec-fetch-site");
  if ((site && site !== "same-origin") || isBot(req.headers.get("user-agent"))) return done();
  if (!isAllowed("views", clientIp(req.headers)) || (await isCurrentUserStaff())) return done();

  const { page, listingId, source } = parsed.data;
  try {
    // Une annonce réservée à un groupe compte comme une page, sans dire laquelle.
    const listing = listingId ? await prisma.listing.findFirst({ where: { id: listingId, ...publicListingWhere() }, select: { id: true } }) : null;
    const day = dayColumn(parisDay(new Date()));
    const totals = [{ kind: "page", key: page as string }];
    if (listing) totals.push({ kind: "listing", key: listing.id });
    if (source) totals.push({ kind: "source", key: source });
    await prisma.$transaction(
      totals.map((t) =>
        prisma.dailyViewCount.upsert({ where: { day_kind_key: { day, ...t } }, create: { day, ...t, count: 1 }, update: { count: { increment: 1 } } })
      )
    );
  } catch (error) {
    // Un comptage raté ne doit jamais gêner la visite.
    console.error("Comptage de visite impossible", error);
  }
  return done();
}
