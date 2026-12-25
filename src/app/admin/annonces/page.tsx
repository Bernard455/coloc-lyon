"use client";

import { useCallback, useEffect, useState } from "react";
import { LISTING_STATUSES, LISTING_STATUS_LABELS, type ListingVisibilityStatus } from "@/lib/listingPermissions";
import { visibilityNotice } from "@/lib/listingVisibility";
import { LISTING_SOURCES } from "@/lib/listingInput";
import { FRESHNESS_LABELS, type ListingFreshness } from "@/lib/listingFreshness";

interface AdminListingRow {
  id: string;
  title: string;
  city: string;
  status: ListingVisibilityStatus;
  freshness: ListingFreshness;
  source: string;
  totalRentEuros: number;
  qualityScore: number | null;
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

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <a href="/" className="mb-4 inline-block text-sm text-brand-600 hover:underline">← Retour à l'accueil</a>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">🗂️ Gestion des annonces</h1>
        <a href="/admin/ajouter-annonce" className="btn-primary text-sm">➕ Ajouter une annonce</a>
      </div>

      {data && (
        <div className="mb-4 flex flex-wrap gap-2 text-xs">
          {LISTING_STATUSES.map((s) => (
            <button
              key={s}
              onClick={() => { setStatus(status === s ? "" : s); setPage(1); }}
              className={`badge ${STATUS_BADGE[s]} ${status === s ? "ring-2 ring-brand-500" : ""}`}
            >
              {LISTING_STATUS_LABELS[s]} : {data.countsByStatus[s] ?? 0}
            </button>
          ))}
        </div>
      )}

      <div className="card mb-4 grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm font-medium">
          Recherche
          <input
            value={q}
            onChange={(e) => { setQ(e.target.value); setPage(1); }}
            placeholder="Titre, ville, adresse, quartier"
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
          />
        </label>
        <label className="text-sm font-medium">
          Statut
          <select
            value={status}
            onChange={(e) => { setStatus(e.target.value); setPage(1); }}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
          >
            <option value="">Tous</option>
            {LISTING_STATUSES.map((s) => <option key={s} value={s}>{LISTING_STATUS_LABELS[s]}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium">
          Source
          <select
            value={source}
            onChange={(e) => { setSource(e.target.value); setPage(1); }}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
          >
            <option value="">Toutes</option>
            {LISTING_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium">
          Fiabilité (en ligne)
          <select
            value={freshness}
            onChange={(e) => { setFreshness(e.target.value); setPage(1); }}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
          >
            <option value="">Toutes</option>
            {Object.entries(FRESHNESS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </div>

      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
      {loading && !data && <p className="text-gray-500">Chargement…</p>}
      {data && data.listings.length === 0 && <p className="text-gray-500">Aucune annonce ne correspond à ces filtres.</p>}

      {data && data.listings.length > 0 && (
        <div className="overflow-x-auto rounded-xl2 border border-gray-100 dark:border-gray-800">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-left text-gray-400 dark:border-gray-800">
                <th className="p-3">Annonce</th>
                <th className="p-3">Statut</th>
                <th className="p-3">Loyer</th>
                <th className="p-3">Score</th>
                <th className="p-3">Favoris</th>
                <th className="p-3">Source</th>
                <th className="p-3">Modifiée</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {data.listings.map((l) => (
                <tr key={l.id} className="border-b border-gray-50 dark:border-gray-900">
                  <td className="p-3">
                    <a href={`/admin/annonces/${l.id}`} className="font-medium text-brand-600 hover:underline">{l.title}</a>
                    <p className="text-xs text-gray-400">{l.city}{l.createdById ? "" : " · sans propriétaire"}{visibilityNotice(l) ? ` · ${visibilityNotice(l)}` : ""}</p>
                  </td>
                  <td className="p-3">
                    <span className={`badge ${STATUS_BADGE[l.status]}`}>{LISTING_STATUS_LABELS[l.status]}</span>
                    {l.status === "ACTIVE" && l.freshness !== "OK" && <span className="badge badge-warning ml-1">{FRESHNESS_LABELS[l.freshness]}</span>}
                    {l.isSuspicious && <span className="badge badge-danger ml-1">⚠️</span>}
                  </td>
                  <td className="p-3">{l.totalRentEuros} €</td>
                  <td className="p-3">{l.qualityScore ?? "—"}</td>
                  <td className="p-3">{l._count.favorites}</td>
                  <td className="p-3 text-xs">{l.source}</td>
                  <td className="p-3 text-xs text-gray-400">{new Date(l.updatedAt).toLocaleDateString("fr-FR")}</td>
                  <td className="p-3">
                    <a href={`/admin/annonces/${l.id}`} className="btn-secondary px-3 py-1 text-xs">Gérer</a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && totalPages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <button onClick={() => setPage(page - 1)} disabled={page <= 1} className="btn-secondary px-3 py-1 disabled:opacity-50">← Précédente</button>
          <span>Page {page} / {totalPages} · {data.total} annonce{data.total > 1 ? "s" : ""}</span>
          <button onClick={() => setPage(page + 1)} disabled={page >= totalPages} className="btn-secondary px-3 py-1 disabled:opacity-50">Suivante →</button>
        </div>
      )}
    </main>
  );
}
