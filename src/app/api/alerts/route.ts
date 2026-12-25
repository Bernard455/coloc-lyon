import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUserId } from "@/lib/auth-helpers";

export const dynamic = "force-dynamic";

const alertSchema = z.object({
  name: z.string().trim().min(1).max(120),
  criteria: z.object({
    maxTotalRentEuros: z.number().min(0).max(1_000_000),
    maxPricePerPersonEuros: z.number().min(0).max(1_000_000),
    numberOfRooms: z.array(z.number().int().min(1).max(20)).max(20),
    cities: z.array(z.string().max(80)).max(100),
    groupSize: z.number().int().min(1).max(8).optional()
  }),
  channels: z.array(z.enum(["email", "browser"])).min(1).max(2)
});

const MAX_ALERTS = 20;

export async function GET() {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ alerts: [] });
  const alerts = await prisma.alert.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });
  return NextResponse.json({ alerts });
}

export async function POST(req: NextRequest) {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });

  const parsed = alertSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Demande invalide" }, { status: 400 });
  const data = parsed.data;
  if ((await prisma.alert.count({ where: { userId } })) >= MAX_ALERTS) {
    return NextResponse.json({ error: `${MAX_ALERTS} alertes au maximum.` }, { status: 429 });
  }

  const alert = await prisma.alert.create({
    data: { userId, name: data.name, criteria: data.criteria, channels: data.channels }
  });
  return NextResponse.json({ alert });
}
