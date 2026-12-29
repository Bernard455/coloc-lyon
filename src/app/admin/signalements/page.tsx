"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AdminListingLinks } from "@/components/AdminListingLinks";
import { AdminPage, ViewSwitch } from "@/components/AdminPage";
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
  const router = useRouter();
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
      router.refresh(); // compteurs du menu
    } catch {
      setError("Erreur réseau, réessaie dans un instant.");
    } finally {
      setBusyId(null);
    }
  }

return (
    <AdminPage
      title="Signalements"
      intro="Regarde d'abord l'annonce. « Traité » : le signalement était juste et tu as fait le nécessaire avec « Gérer ». « Rejeter » : il n'était pas justifié, l'annonce reste comme elle est. Ces deux boutons ne modifient jamais l'annonce."
      action={<ViewSwitch label="Signalements affichés" value={view} onChange={changeView} options={[{ value: "pending", label: "À traiter" }, { value: "handled", label: "Traités" }]} />}
    >
      {error && <p role="alert" className="badge-danger mb-4 rounded-2xl p-4 font-semibold">{error}</p>}
      {!groups && !error && <p className="text-ink-muted">Chargement…</p>}
      {groups?.length === 0 && <p className="text-lg text-ink-muted">{view === "pending" ? "Aucun signalement à traiter." : "Aucun signalement traité."}</p>}

      <div className="space-y-6">
        {groups?.map((g) => (
          <section key={g.listing.id} className="rounded-xl2 border border-brand-200 p-5">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                {g.priority && <span className="badge badge-danger mb-2 text-sm">Prioritaire, {g.distinctReporters} personnes</span>}
                <h2 className="break-words text-lg font-bold">{g.listing.title}</h2>
                <p className="text-ink-muted">{g.listing.city}, {LISTING_STATUS_LABELS[g.listing.status].toLowerCase()}</p>
                <AdminListingLinks listing={g.listing} />
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href={`/admin/annonces/${g.listing.id}`} className="btn-outline">Gérer</Link>
              </div>
            </div>
            <ul>
              {g.reports.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-brand-200 py-4 last:pb-0">
                  <div className="min-w-0">
                    <p className="font-semibold">{REPORT_REASON_LABELS[r.reason]}</p>
                    {r.comment && <p className="max-w-[66ch] whitespace-pre-line break-words">«&nbsp;{r.comment}&nbsp;»</p>}
                    <p className="text-sm text-ink-muted">
                      {new Date(r.createdAt).toLocaleString("fr-FR")}
                      {r.handledAt && <>. {REPORT_STATUS_LABELS[r.status]} le {new Date(r.handledAt).toLocaleString("fr-FR")}{r.handledBy && ` par ${r.handledBy}`}</>}
                    </p>
                  </div>
                  {r.status === "PENDING" && (
                    <div className="flex gap-2">
                      <button type="button" onClick={() => handle(r.id, "RESOLVED")} disabled={busyId !== null} className="btn-primary disabled:opacity-50">Traité</button>
                      <button type="button" onClick={() => handle(r.id, "DISMISSED")} disabled={busyId !== null} className="btn-outline disabled:opacity-50">Rejeter</button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </AdminPage>
  );
}
