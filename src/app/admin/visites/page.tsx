import type { Metadata } from "next";
import Link from "next/link";
import { AdminPage } from "@/components/AdminPage";
import { DailyViewsChart } from "@/components/DailyViewsChart";
import { isCurrentUserAdmin } from "@/lib/adminAuth";
import { prisma } from "@/lib/db";
import { addDays, dayColumn, lastDays, monthTotals, parisDay, VIEW_PAGES, VIEW_SOURCES, VIEWS_GOAL_PER_MONTH } from "@/lib/pageViews";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Visites", robots: { index: false } };

const SHOWN_DAYS = 30;
const fr = (n: number) => n.toLocaleString("fr-FR");

function Ranking({ title, rows, empty }: { title: string; rows: { key: string; label: React.ReactNode; count: number }[]; empty: string }) {
  return (
    <section>
      <h2 className="title-display mb-3 text-2xl">{title}</h2>
      {rows.length === 0 ? <p className="text-ink-muted">{empty}</p> : (
        <ul>
          {rows.map((r) => (
            <li key={r.key} className="flex items-center justify-between gap-4 border-t border-brand-200 py-2.5">
              <span className="min-w-0 break-words">{r.label}</span>
              <strong className="tabular-nums">{fr(r.count)}</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Pages vues : des totaux par jour, sans rien savoir sur les visiteurs. */
export default async function VisitesPage() {
  // Le layout affiche le refus, mais ne protège pas les données de cette page.
  if (!(await isCurrentUserAdmin())) return null;

  const today = parisDay(new Date());
  const [perDay, recent] = await Promise.all([
    prisma.dailyViewCount.groupBy({ by: ["day"], where: { kind: "page" }, _sum: { count: true } }),
    prisma.dailyViewCount.groupBy({
      by: ["kind", "key"],
      where: { day: { gte: dayColumn(addDays(today, 1 - SHOWN_DAYS)) } },
      _sum: { count: true },
      orderBy: { _sum: { count: "desc" } }
    })
  ]);
  const totals = perDay.map((d) => ({ day: d.day.toISOString().slice(0, 10), count: d._sum.count ?? 0 }));
  const days = lastDays(totals, today, SHOWN_DAYS);
  const months = monthTotals(totals);
  const thisMonth = months.find((m) => m.month === today.slice(0, 7))?.count ?? 0;

  const ranking = (kind: string, labels: Record<string, string>) =>
    recent.filter((r) => r.kind === kind).map((r) => ({ key: r.key, label: labels[r.key] ?? r.key, count: r._sum.count ?? 0 }));
  const top = recent.filter((r) => r.kind === "listing").slice(0, 10);
  const listings = await prisma.listing.findMany({ where: { id: { in: top.map((r) => r.key) } }, select: { id: true, title: true, city: true } });
  const topListings = top.map((r) => {
    const listing = listings.find((l) => l.id === r.key);
    return {
      key: r.key,
      count: r._sum.count ?? 0,
      label: listing
        ? <Link href={`/admin/annonces/${listing.id}`} className="font-semibold text-brand-600 underline underline-offset-4">{listing.title}, {listing.city}</Link>
        : "Annonce supprimée"
    };
  });

  const stats = [
    { label: "aujourd'hui", value: days[days.length - 1].count },
    { label: "sur 7 jours", value: days.slice(-7).reduce((sum, d) => sum + d.count, 0) },
    { label: "sur 30 jours", value: days.reduce((sum, d) => sum + d.count, 0) },
    { label: "ce mois-ci", value: thisMonth }
  ];

  return (
    <AdminPage title="Visites" intro="Nombre de pages vues, pas de personnes : quelqu'un qui ouvre 10 pages compte pour 10. Les visites de l'équipe connectée ne sont pas comptées, et certains robots peuvent passer.">
      <dl className="grid grid-cols-2 gap-5 rounded-xl2 bg-brand-50 p-6 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col-reverse justify-end">
            <dt>{s.label}</dt>
            <dd className="font-display text-4xl font-bold leading-tight text-brand-500">{fr(s.value)}</dd>
          </div>
        ))}
      </dl>

      <section className="mt-10">
        <h2 className="title-display mb-3 text-2xl">Pages vues par jour, 30 derniers jours</h2>
        <DailyViewsChart days={days} />
      </section>

      <div className="mt-10 grid gap-10 lg:grid-cols-2">
        <Ranking title="Pages, sur 30 jours" rows={ranking("page", VIEW_PAGES)} empty="Aucune visite pour l'instant." />
        <Ranking title="Annonces les plus vues, sur 30 jours" rows={topListings} empty="Aucune annonce vue pour l'instant." />
        <Ranking title="D'où viennent les visites, sur 30 jours" rows={ranking("source", VIEW_SOURCES)} empty="Aucune visite pour l'instant." />
        <section>
          <Ranking
            title="Par mois"
            rows={months.slice(0, 12).map((m) => ({ key: m.month, label: new Date(`${m.month}-01T00:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC", month: "long", year: "numeric" }), count: m.count }))}
            empty="Aucune visite pour l'instant."
          />
          <p className="mt-3 text-ink-muted">Repère pour la publicité : {fr(VIEWS_GOAL_PER_MONTH)} pages vues par mois, 2 ou 3 mois de suite.</p>
        </section>
      </div>
    </AdminPage>
  );
}
