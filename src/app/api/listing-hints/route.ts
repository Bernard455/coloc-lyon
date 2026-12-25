import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentActor } from "@/lib/adminAuth";
import { findListingByLink, loadSiteTrust } from "@/lib/listingService";
import { extractListingUrl } from "@/lib/listingTextParser";
import { siteOf } from "@/lib/siteLearning";

export const dynamic = "force-dynamic";

const urlSchema = z.string().url().max(2000).regex(/^https?:\/\//i);

/**
 * GET /api/listing-hints?url=… — avant de remplir le formulaire : ce que les
 * annonces déjà publiées ont appris sur ce site, et l'annonce existante si ce
 * lien est déjà sur Comparo.
 */
export async function GET(req: NextRequest) {
  const actor = await getCurrentActor();
  if (!actor.userId) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  const parsed = urlSchema.safeParse(req.nextUrl.searchParams.get("url"));
  const url = parsed.success ? extractListingUrl(parsed.data) : null;
  const site = url ? siteOf(url) : null;
  if (!url || !site) return NextResponse.json({ error: "Lien invalide" }, { status: 400 });
  const [trust, existing] = await Promise.all([loadSiteTrust(site), findListingByLink(url, actor)]);
  return NextResponse.json({ trust, existing });
}
