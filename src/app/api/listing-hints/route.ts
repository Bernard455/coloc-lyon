import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUserId } from "@/lib/auth-helpers";
import { loadSiteTrust } from "@/lib/listingService";

export const dynamic = "force-dynamic";

const siteSchema = z.string().max(200).regex(/^[a-z0-9.-]+$/);

/** GET /api/listing-hints?site=pap.fr — ce que les annonces déjà publiées ont appris sur ce site. */
export async function GET(req: NextRequest) {
  if (!(await getCurrentUserId())) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  const site = siteSchema.safeParse(req.nextUrl.searchParams.get("site"));
  if (!site.success) return NextResponse.json({ error: "Site invalide" }, { status: 400 });
  return NextResponse.json(await loadSiteTrust(site.data));
}
