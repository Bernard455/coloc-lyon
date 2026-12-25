import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { CONTACT_DAY_MS, contactDecision, contactSchema } from "@/lib/contactForm";
import { sendContactNotification } from "@/lib/email";
import { isAllowed, tooManyRequests } from "@/lib/rateLimit";
import { clientIp } from "@/lib/reporterFingerprint";

export const dynamic = "force-dynamic";

/**
 * POST /api/contact — enregistre le message (visible dans l'admin) et prévient
 * l'équipe par email. Limité par visiteur, par adresse email et au total.
 */
export async function POST(req: NextRequest) {
  const parsed = contactSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Vérifie les champs : il manque une information ou l'une d'elles est invalide." }, { status: 400 });
  const { website, ...data } = parsed.data;
  // Robot : même réponse qu'un succès, mais rien n'est enregistré.
  if (website?.trim()) return NextResponse.json({ ok: true }, { status: 201 });

  if (!isAllowed("contact", clientIp(req.headers))) return tooManyRequests();

  const createdAt = { gte: new Date(Date.now() - CONTACT_DAY_MS) };
  const [total, sameEmail] = await Promise.all([
    prisma.contactMessage.count({ where: { createdAt } }),
    prisma.contactMessage.count({ where: { createdAt, email: { equals: data.email, mode: "insensitive" } } })
  ]);
  const decision = contactDecision({ total, sameEmail });
  if (decision === "refuse") return tooManyRequests("Trop de messages aujourd'hui. Réessaie demain.");

  await prisma.contactMessage.create({ data });
  if (decision === "accept") await sendContactNotification(data);
  return NextResponse.json({ ok: true }, { status: 201 });
}
