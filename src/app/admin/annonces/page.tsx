"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AdminListingLinks } from "@/components/AdminListingLinks";
import { ADMIN_FIELD, AdminPage } from "@/components/AdminPage";
import { LISTING_STATUSES, LISTING_STATUS_LABELS, type ListingVisibilityStatus } from "@/lib/listingPermissions";
import { visibilityNotice } from "@/lib/listingVisibility";
import { LISTING_SOURCES, SOURCE_LABELS } from "@/lib/listingInput";
import { FRESHNESS_LABELS, type ListingFreshness } from "@/lib/listingFreshness";

interface AdminListingRow {
  id: string;
  title: string;
  city: string;
  status: ListingVisibilityStatus;
  freshness: ListingFreshness;
  source: keyof typeof SOURCE_LABELS;
  sourceUrl: string;
  totalRentEuros: number;
  isSuspicious: boolean;
  createdById: string | null;
  publicAt: string | null;
  updatedAt: string;
  _count: { favorites: number };
}

interface ListResponse {
  listings: AdminListingRow[];
  total: number;
  page: number;
  pageSize: number;
  countsByStatus: Partial<Record<ListingVisibilityStatus, number>>;
}

const STATUS_BADGE: Record<ListingVisibilityStatus, string> = {
  ACTIVE: "badge-success",
  HIDDEN: "badge-warning",
  ARCHIVED: "badge-warning",
  EXPIRED: "badge-warning",
  RENTED: "badge-warning",
  SUSPICIOUS: "badge-danger",
  PENDING_REVIEW: "badge-warning"
};

/** Tableau de bord des annonces (équipe : admin et modérateurs). */
export default function AdminListingsPage() {
  const [status, setStatus] = useState("");
  const [source, setSource] = useState("");
  const [freshness, setFreshness] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (source) params.set("source", source);
    if (freshness) params.set("freshness", freshness);
    if (q.trim()) params.set("q", q.trim());
    params.set("page", String(page));
    fetch(`/api/admin/listings?${params.toString()}`)
      .then(async (r) => {
        if (!r.ok) throw new Error((await r.json().catch(() => null))?.error ?? "Erreur de chargement");
        return r.json() as Promise<ListResponse>;
      })
      .then(setData)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Erreur de chargement"))
      .finally(() => setLoading(false));
  }, [status, source, freshness, q, page]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

const counts = data?.countsByStatus;
  const all = counts ? Object.values(counts).reduce((sum, n) => sum + n, 0) : 0;

  return (
    <AdminPage title="Annonces" action={<Link href="/admin/ajouter-annonce" className="btn-accent min-h-[48px] rounded-full px-5 py-2 text-base">Ajouter une annonce</Link>}>
      {counts && (
        <div role="group" aria-label="Statut" className="mb-5 flex flex-wrap gap-2">
          {[{ value: "", label: "Toutes", count: all }, ...LISTING_STATUSES.map((s) => ({ value: s as string, label: LISTING_STATUS_LABELS[s], count: counts[s] ?? 0 }))].map((s) => (
            <button
              key={s.value}
              type="button"
              aria-pressed={status === s.value}
              onClick={() => { setStatus(s.value); setPage(1); }}
              className={`chip gap-2 ${status === s.value ? "chip-active" : ""}`}
            >
              {s.label} <span className="font-bold">{s.count}</span>
            </button>
          ))}
        </div>
      )}

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-[2fr_1fr_1fr]">
        <label className="font-semibold">
          Recherche
          <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Titre, ville, adresse, quartier" className={ADMIN_FIELD} />
        </label>
        <label className="font-semibold">
          Site d'origine
          <select value={source} onChange={(e) => { setSource(e.target.value); setPage(1); }} className={ADMIN_FIELD}>
            <option value="">Tous</option>
            {LISTING_SOURCES.map((s) => <option key={s} value={s}>{SOURCE_LABELS[s]}</option>)}
          </select>
        </label>
        <label className="font-semibold">
          Fiabilité (en ligne)
          <select value={freshness} onChange={(e) => { setFreshness(e.target.value); setPage(1); }} className={ADMIN_FIELD}>
            <option value="">Toutes</option>
            {Object.entries(FRESHNESS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </div>

      {error && <p role="alert" className="badge-danger mb-4 rounded-2xl p-4 font-semibold">{error}</p>}
      {loading && !data && <p className="text-ink-muted">Chargement…</p>}
      {data && data.listings.length === 0 && <p className="text-lg text-ink-muted">Aucune annonce ne correspond à ces filtres.</p>}

      {data && data.listings.length > 0 && (
        <table className="w-full border-t border-brand-200 text-left">
          <thead className="hidden lg:table-header-group">
            <tr className="border-b border-brand-200 text-ink-muted">
              {["Annonce", "Statut", "Loyer", "Favoris", "Origine", "Modifiée"].map((h) => <th key={h} scope="col" className="py-3 pr-4 font-semibold">{h}</th>)}
              <th scope="col"><span className="sr-only">Action</span></th>
            </tr>
          </thead>
          <tbody>
            {data.listings.map((l) => {
              const notice = visibilityNotice(l);
              return (
                <tr key={l.id} className="block border-b border-brand-200 py-4 lg:table-row lg:py-0">
                  <td className="block min-w-0 lg:table-cell lg:py-4 lg:pr-4">
                    <Link href={`/admin/annonces/${l.id}`} className="break-words text-lg font-bold underline-offset-4 hover:underline">{l.title}</Link>
                    <p className="text-ink-muted">
                      {l.city}{l.createdById ? "" : ", sans propriétaire"}{notice ? `, ${notice}` : ""}
                    </p>
                    <p className="text-ink-muted lg:hidden">{l.totalRentEuros} € par mois, {l._count.favorites} favori{l._count.favorites > 1 ? "s" : ""}, {SOURCE_LABELS[l.source] ?? l.source}</p>
                    <AdminListingLinks listing={l} />
                  </td>
                  <td className="mt-2 block lg:mt-0 lg:table-cell lg:pr-4">
                    <span className="flex flex-wrap gap-1.5">
                      <span className={`badge text-sm ${STATUS_BADGE[l.status]}`}>{LISTING_STATUS_LABELS[l.status]}</span>
                      {l.status === "ACTIVE" && l.freshness !== "OK" && <span className="badge badge-warning text-sm">{FRESHNESS_LABELS[l.freshness]}</span>}
                      {l.isSuspicious && <span className="badge badge-danger text-sm">Prix ou texte suspect</span>}
                    </span>
                  </td>
                  <td className="hidden whitespace-nowrap pr-4 font-semibold lg:table-cell">{l.totalRentEuros} €</td>
                  <td className="hidden pr-4 lg:table-cell">{l._count.favorites}</td>
                  <td className="hidden pr-4 lg:table-cell">{SOURCE_LABELS[l.source] ?? l.source}</td>
                  <td className="hidden pr-4 text-ink-muted lg:table-cell">{new Date(l.updatedAt).toLocaleDateString("fr-FR")}</td>
                  <td className="mt-3 block lg:mt-0 lg:table-cell lg:text-right">
                    <Link href={`/admin/annonces/${l.id}`} aria-label={`Gérer : ${l.title}`} className="btn-outline">Gérer</Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {data && totalPages > 1 && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
          <button type="button" onClick={() => setPage(page - 1)} disabled={page <= 1} className="btn-outline disabled:opacity-50">Précédente</button>
          <span>Page {page} sur {totalPages}, {data.total} annonce{data.total > 1 ? "s" : ""}</span>
          <button type="button" onClick={() => setPage(page + 1)} disabled={page >= totalPages} className="btn-outline disabled:opacity-50">Suivante</button>
        </div>
      )}
    </AdminPage>
  );
}
