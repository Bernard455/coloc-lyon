import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUserId } from "@/lib/auth-helpers";
import { geocodeAddress } from "@/lib/geocoding";
import { isAllowed, tooManyRequests } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  address: z.string().trim().min(3).max(200),
  postalCode: z.string().max(10).optional(),
  city: z.string().max(80).optional()
});

/**
 * GET /api/geocode?address=...&postalCode=...&city=...
 * Réservé aux membres : interroge des services gratuits qu'un robot pourrait
 * saturer en notre nom. Utilisé par le formulaire d'ajout pour convertir une adresse en
 * latitude/longitude sans que l'utilisateur ait à les saisir à la main.
 */
export async function GET(req: NextRequest) {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "Connecte-toi pour chercher une adresse" }, { status: 401 });

  const parsed = querySchema.safeParse({
    address: req.nextUrl.searchParams.get("address") ?? "",
    postalCode: req.nextUrl.searchParams.get("postalCode") ?? undefined,
    city: req.nextUrl.searchParams.get("city") ?? undefined
  });

  if (!parsed.success) {
    return NextResponse.json({ error: "Adresse manquante ou trop courte" }, { status: 400 });
  }

  if (!isAllowed("geocode", userId)) return tooManyRequests("Trop de recherches d'adresse. Réessaie dans quelques minutes.");

  const result = await geocodeAddress(parsed.data);

  if (!result) {
    return NextResponse.json(
      { error: "Adresse introuvable — vérifie l'orthographe ou saisis les coordonnées manuellement" },
      { status: 404 }
    );
  }

  return NextResponse.json(result);
}
