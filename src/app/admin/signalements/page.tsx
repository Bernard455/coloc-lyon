"use client";

import { useCallback, useEffect, useState } from "react";
import { LISTING_STATUS_LABELS, type ListingVisibilityStatus } from "@/lib/listingPermissions";
import { REPORT_REASON_LABELS, REPORT_STATUS_LABELS, type ReportReason, type ReportStatus } from "@/lib/listingReports";

interface ReportGroupRow {
  listing: { id: string; title: string; city: string; status: ListingVisibilityStatus; sourceUrl: string };
  distinctReporters: number;
  priority: boolean;
  reports: {
    id: string;
    reason: ReportReason;
    comment: string | null;
    status: ReportStatus;
    createdAt: string;
    handledAt: string | null;
    handledBy: string | null;
  }[];
}

/** File des signalements (équipe : admin et modérateurs). */
export default function AdminReportsPage() {
  const [view, setView] = useState<"pending" | "handled">("pending");
  const [groups, setGroups] = useState<ReportGroupRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/reports?view=${view}`);
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? "Erreur de chargement");
      setGroups(body.groups);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur de chargement");
    }
  }, [view]);

  useEffect(() => {
    load();
  }, [load]);

  function changeView(next: "pending" | "handled") {
    if (next === view) return;
    setGroups(null);
    setError(null);
    setView(next);
  }

  async function handle(id: string, status: "RESOLVED" | "DISMISSED") {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/reports/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ status }) });
      if (!res.ok) setError((await res.json().catch(() => null))?.error ?? "Action refusée");
      await load();
    } catch {
      setError("Erreur réseau, réessaie dans un instant.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <a href="/admin/annonces" className="mb-4 inline-block text-sm text-brand-600 hover:underline">← Gestion des annonces</a>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">🚩 Signalements</h1>
        <div className="flex overflow-hidden rounded-full border border-gray-200 text-sm dark:border-gray-700">
          <button onClick={() => changeView("pending")} className={`px-4 py-1.5 ${view === "pending" ? "bg-brand-500 text-white" : ""}`}>À traiter</button>
          <button onClick={() => changeView("handled")} className={`px-4 py-1.5 ${view === "handled" ? "bg-brand-500 text-white" : ""}`}>Traités</button>
        </div>
      </div>
      <p className="mb-4 text-sm text-gray-500 dark:text-gray-400">
        Un signalement ne modifie jamais l'annonce. Ouvre « Gérer » pour la corriger ou la masquer, puis marque le signalement comme traité.
      </p>

      {error && <p role="alert" className="badge-danger mb-4 rounded-xl2 p-3 text-sm">{error}</p>}
      {!groups && !error && <p className="text-gray-500">Chargement…</p>}
      {groups?.length === 0 && <p className="text-gray-500">{view === "pending" ? "Aucun signalement à traiter." : "Aucun signalement traité."}</p>}

      <div className="space-y-4">
        {groups?.map((g) => (
          <section key={g.listing.id} className="card p-4">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-semibold">
                  {g.listing.title} {g.priority && <span className="badge badge-danger ml-1">Prioritaire · {g.distinctReporters} personnes</span>}
                </h2>
                <p className="text-xs text-gray-400">{g.listing.city} · {LISTING_STATUS_LABELS[g.listing.status]}</p>
              </div>
              <div className="flex gap-2">
                <a href={g.listing.sourceUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary px-3 py-1 text-xs">Annonce d'origine</a>
                <a href={`/admin/annonces/${g.listing.id}`} className="btn-secondary px-3 py-1 text-xs">Gérer</a>
              </div>
            </div>
            <ul className="space-y-3">
              {g.reports.map((r) => (
                <li key={r.id} className="flex flex-wrap items-start justify-between gap-2 border-t border-gray-100 pt-3 text-sm dark:border-gray-800">
                  <div className="min-w-0">
                    <p className="font-medium">{REPORT_REASON_LABELS[r.reason]}</p>
                    {r.comment && <p className="whitespace-pre-line break-words text-gray-500">« {r.comment} »</p>}
                    <p className="text-xs text-gray-400">
                      {new Date(r.createdAt).toLocaleString("fr-FR")}
                      {r.handledAt && <> · {REPORT_STATUS_LABELS[r.status]} le {new Date(r.handledAt).toLocaleString("fr-FR")}{r.handledBy && ` par ${r.handledBy}`}</>}
                    </p>
                  </div>
                  {r.status === "PENDING" && (
                    <div className="flex gap-2">
                      <button onClick={() => handle(r.id, "RESOLVED")} disabled={busyId !== null} className="btn-primary px-3 py-1 text-xs disabled:opacity-50">Traité</button>
                      <button onClick={() => handle(r.id, "DISMISSED")} disabled={busyId !== null} className="btn-secondary px-3 py-1 text-xs disabled:opacity-50">Rejeter</button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
