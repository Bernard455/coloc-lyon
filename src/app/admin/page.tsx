import type { Metadata } from "next";
import Link from "next/link";
import { AdminPage } from "@/components/AdminPage";
import { AdminTodoList } from "@/components/AdminTodoList";
import { isCurrentUserStaff } from "@/lib/adminAuth";
import { prisma } from "@/lib/db";
import { publicListingWhere } from "@/lib/listingVisibility";
import { loadAdminTodo } from "@/lib/loadAdminTodo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "À traiter", robots: { index: false } };

const DAY_MS = 24 * 60 * 60 * 1000;

/** Accueil de l'équipe : ce qui attend une décision, puis quelques chiffres. */
export default async function AdminHomePage() {
  // Le layout affiche le refus, mais ne protège pas les données de cette page : Next les prépare séparément.
  if (!(await isCurrentUserStaff())) return null;

  const online = publicListingWhere();
  const [{ items }, onlineCount, recent, offline, favorites] = await Promise.all([
    loadAdminTodo(),
    prisma.listing.count({ where: online }),
    prisma.listing.count({ where: { createdAt: { gte: new Date(Date.now() - DAY_MS) } } }),
    prisma.listing.count({ where: { status: { not: "ACTIVE" } } }),
    prisma.favorite.count()
  ]);
  const stats = [
    { label: "en ligne pour tous", value: onlineCount },
    { label: "ajoutées en 24 h", value: recent },
    { label: "retirées ou en attente", value: offline },
    { label: "favoris", value: favorites }
  ];

  return (
    <AdminPage title={items.length === 0 ? "Rien à traiter" : `${items.length} chose${items.length > 1 ? "s" : ""} à traiter`}>
      {items.length === 0 && <p className="mb-2 text-lg text-ink-muted">Tout est à jour. Les nouveaux signalements et messages arriveront ici.</p>}
      <AdminTodoList items={items} />

      <section className="mt-10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <h2 className="title-display text-2xl">Annonces en ce moment</h2>
          <Link href="/admin/ajouter-annonce" className="btn-accent min-h-[48px] rounded-full px-5 py-2 text-base">Ajouter une annonce</Link>
        </div>
        <dl className="grid grid-cols-2 gap-5 rounded-xl2 bg-brand-50 p-6 lg:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="flex flex-col-reverse justify-end">
              <dt>{s.label}</dt>
              <dd className="font-display text-4xl font-bold leading-tight text-brand-500">{s.value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </AdminPage>
  );
}
