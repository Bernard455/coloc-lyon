import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isCurrentUserStaff } from "@/lib/adminAuth";
import { groupReportsByListing } from "@/lib/listingReports";

export const dynamic = "force-dynamic";

/** GET /api/admin/reports?view=pending|handled — file des signalements, groupés par annonce. */
export async function GET(req: NextRequest) {
  if (!(await isCurrentUserStaff())) {
    return NextResponse.json({ error: "Accès réservé à l'équipe" }, { status: 403 });
  }
  const handled = req.nextUrl.searchParams.get("view") === "handled";
  const reports = await prisma.listingReport.findMany({
    where: { status: handled ? { not: "PENDING" } : "PENDING" },
    include: {
      listing: { select: { id: true, title: true, city: true, status: true, sourceUrl: true } },
      handledBy: { select: { name: true, email: true } }
    },
    orderBy: handled ? { handledAt: "desc" } : { createdAt: "asc" },
    take: 200
  });

  const groups = groupReportsByListing(reports, new Date()).map((g) => ({
    listing: g.reports[0].listing,
    distinctReporters: g.distinctReporters,
    priority: !handled && g.priority,
    // L'empreinte ne sort jamais du serveur.
    reports: g.reports.map((r) => ({
      id: r.id,
      reason: r.reason,
      comment: r.comment,
      status: r.status,
      createdAt: r.createdAt,
      handledAt: r.handledAt,
      handledBy: r.handledBy ? r.handledBy.name ?? r.handledBy.email : null
    }))
  }));
  return NextResponse.json({ groups });
}
