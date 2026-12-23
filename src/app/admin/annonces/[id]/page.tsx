"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ListingForm, type ListingFormInitial } from "@/components/ListingForm";
import { LISTING_STATUS_LABELS, type ListingVisibilityStatus, type PermissionResult } from "@/lib/listingPermissions";
import { STATUS_ACTIONS, STATUS_ACTION_LABELS, type StatusAction } from "@/lib/listingAdmin";
import { FRESHNESS_LABELS, type ListingFreshness } from "@/lib/listingFreshness";
import { EVENT_TYPE_LABELS, type ListingEventType } from "@/lib/listingEvents";

interface ListingEventRow {
  id: string;
  type: ListingEventType;
  actorKind: string;
  actorId: string | null;
  reason: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

type DetailListing = Omit<ListingFormInitial, "photos" | "source"> & {
  id: string;
  status: ListingVisibilityStatus;
  source: string;
  photos: { url: string }[];
  createdBy: { name: string | null; email: string } | null;
  freshness: ListingFreshness;
  lastVerifiedAt: string | null;
  hiddenAt: string | null;
  archivedAt: string | null;
  qualityScore: number | null;
  _count: { favorites: number };
};

interface DetailResponse {
  listing: DetailListing;
  events: ListingEventRow[];
  permissions: Record<StatusAction | "confirmAvailable" | "edit" | "deletePermanently", PermissionResult>;
}

const ACTOR_LABELS: Record<string, string> = {
  SYSTEM: "Système",
  USER: "Utilisateur",
  MODERATOR: "Modérateur",
  ADMIN: "Administrateur"
};

function describeMetadata(meta: Record<string, unknown>): string {
  if (meta.confirmed === true) return "Confirmée toujours disponible";
  if (typeof meta.freshnessFrom === "string" && typeof meta.freshnessTo === "string") {
    const label = (s: string) => FRESHNESS_LABELS[s as ListingFreshness] ?? s;
    return `Fiabilité : ${label(meta.freshnessFrom)} → ${label(meta.freshnessTo)}`;
  }
  if (Array.isArray(meta.fields)) return `Champs : ${(meta.fields as string[]).join(", ")}`;
  if (typeof meta.from === "string" && typeof meta.to === "string") {
    const label = (s: string) => LISTING_STATUS_LABELS[s as ListingVisibilityStatus] ?? s;
    return `${label(meta.from)} → ${label(meta.to)}`;
  }
  return "";
}

/** Fiche d'une annonce pour l'équipe : modification, actions de statut, historique. */
export default function AdminListingDetailPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [data, setData] = useState<DetailResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [formKey, setFormKey] = useState(0);

  const load = useCallback(() => {
    fetch(`/api/admin/listings/${encodeURIComponent(params.id)}`)
      .then(async (r) => {
        if (!r.ok) throw new Error((await r.json().catch(() => null))?.error ?? "Annonce introuvable");
        return r.json() as Promise<DetailResponse>;
      })
      .then((d) => { setData(d); setFormKey((k) => k + 1); })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Erreur de chargement"));
  }, [params.id]);

  useEffect(load, [load]);

  async function save(payload: Record<string, unknown>): Promise<string | null> {
    const res = await fetch(`/api/admin/listings/${encodeURIComponent(params.id)}`, { method: "PATCH", body: JSON.stringify(payload) });
    const body = await res.json().catch(() => null);
    if (!res.ok) return body?.error ?? "Impossible d'enregistrer les modifications.";
    setNotice(body?.changed?.length ? `Modifications enregistrées (${body.changed.length} champ${body.changed.length > 1 ? "s" : ""}).` : "Aucune modification à enregistrer.");
    load();
    return null;
  }

  async function runAction(action: StatusAction | "confirmAvailable") {
    setBusy(true);
    setError(null);
    setNotice(null);
    const res = await fetch(`/api/admin/listings/${encodeURIComponent(params.id)}/action`, {
      method: "POST",
      body: JSON.stringify({ action, reason: reason.trim() || undefined })
    });
    const body = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok) {
      setError(body?.error ?? "Action refusée");
      return;
    }
    setReason("");
    setNotice(action === "confirmAvailable" ? "Annonce confirmée : toujours disponible." : `Action effectuée : ${STATUS_ACTION_LABELS[action]}.`);
    load();
  }

  async function deleteForever() {
    if (!data) return;
    const ok = window.confirm(
      `Supprimer DÉFINITIVEMENT « ${data.listing.title} » ?\n\nLes photos, favoris et comparaisons liés seront supprimés. Seule la trace dans l'historique est conservée. Cette action est irréversible.`
    );
    if (!ok) return;
    setBusy(true);
    const res = await fetch(`/api/admin/listings/${encodeURIComponent(params.id)}`, {
      method: "DELETE",
      body: JSON.stringify({ reason: reason.trim() || undefined })
    });
    const body = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok) {
      setError(body?.error ?? "Suppression refusée");
      return;
    }
    router.push("/admin/annonces");
  }

  if (error && !data) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-8">
        <a href="/admin/annonces" className="mb-4 inline-block text-sm text-brand-600 hover:underline">← Toutes les annonces</a>
        <p className="text-red-600">{error}</p>
      </main>
    );
  }
  if (!data) return <main className="mx-auto max-w-3xl px-4 py-8 text-gray-500">Chargement…</main>;

  const { listing, events, permissions } = data;
  const initial: ListingFormInitial = { ...listing, photos: listing.photos.map((p) => p.url) };

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <a href="/admin/annonces" className="mb-4 inline-block text-sm text-brand-600 hover:underline">← Toutes les annonces</a>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{listing.title}</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            <span className={`badge ${listing.status === "ACTIVE" ? "badge-success" : listing.status === "SUSPICIOUS" ? "badge-danger" : "badge-warning"}`}>
              {LISTING_STATUS_LABELS[listing.status]}
            </span>{" "}
            · Propriétaire : {listing.createdBy ? listing.createdBy.name ?? listing.createdBy.email : "aucun (équipe seulement)"}
            {" "}· {listing._count.favorites} favori{listing._count.favorites > 1 ? "s" : ""}
            {listing.qualityScore !== null && <> · Score {listing.qualityScore}/100</>}
          </p>
          {listing.status === "ACTIVE" && (
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Fiabilité : <span className={`badge ${listing.freshness === "OK" ? "badge-success" : "badge-warning"}`}>{FRESHNESS_LABELS[listing.freshness]}</span>{" "}
              · {listing.lastVerifiedAt ? `Confirmée le ${new Date(listing.lastVerifiedAt).toLocaleDateString("fr-FR")}` : "Jamais confirmée"}
            </p>
          )}
        </div>
        <a href={`/listing/${listing.id}`} className="btn-secondary text-sm">Voir la page publique</a>
      </div>

      {notice && <p role="status" className="badge-success mb-4 rounded-xl2 p-3 text-sm">{notice}</p>}
      {error && <p role="alert" className="badge-danger mb-4 rounded-xl2 p-3 text-sm">{error}</p>}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_320px]">
        <section>
          <h2 className="mb-3 font-semibold">Modifier l'annonce</h2>
          {permissions.edit.allowed ? (
            <ListingForm key={formKey} initial={initial} allowPhotoLinks submitLabel="Enregistrer les modifications" onSubmit={save} />
          ) : (
            <p className="text-sm text-gray-500">{permissions.edit.reason}</p>
          )}
        </section>

        <aside className="order-first space-y-6 lg:order-none">
          <div className="card space-y-3 p-4">
            <h2 className="font-semibold">Actions</h2>
            <label className="block text-sm font-medium">
              Motif (facultatif, conservé dans l'historique)
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={500}
                rows={2}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
              />
            </label>
            {permissions.confirmAvailable.allowed && (
              <button onClick={() => runAction("confirmAvailable")} disabled={busy} className="btn-primary w-full text-sm disabled:opacity-50">
                ✅ Toujours disponible
              </button>
            )}
            {STATUS_ACTIONS.map((action) => {
              const right = permissions[action];
              return (
                <button
                  key={action}
                  onClick={() => runAction(action)}
                  disabled={busy || !right.allowed}
                  title={right.allowed ? undefined : right.reason}
                  className="btn-secondary w-full text-sm disabled:opacity-50"
                >
                  {STATUS_ACTION_LABELS[action]}
                </button>
              );
            })}
            <button
              onClick={deleteForever}
              disabled={busy || !permissions.deletePermanently.allowed}
              title={permissions.deletePermanently.allowed ? undefined : permissions.deletePermanently.reason}
              className="btn-secondary w-full text-sm text-red-600 disabled:opacity-50"
            >
              🗑️ Supprimer définitivement
            </button>
            {!permissions.deletePermanently.allowed && (
              <p className="text-xs text-gray-400">{permissions.deletePermanently.reason}</p>
            )}
          </div>

          <div className="card p-4">
            <h2 className="mb-3 font-semibold">Historique</h2>
            {events.length === 0 ? (
              <p className="text-sm text-gray-500">Aucun événement enregistré (annonce antérieure au journal).</p>
            ) : (
              <ol className="space-y-3 text-sm">
                {events.map((e) => (
                  <li key={e.id} className="border-l-2 border-brand-500 pl-3">
                    <p className="font-medium">{EVENT_TYPE_LABELS[e.type] ?? e.type}</p>
                    <p className="text-xs text-gray-400">
                      {new Date(e.createdAt).toLocaleString("fr-FR")} · {ACTOR_LABELS[e.actorKind] ?? e.actorKind}
                    </p>
                    {describeMetadata(e.metadata) && <p className="text-xs text-gray-500">{describeMetadata(e.metadata)}</p>}
                    {e.reason && <p className="text-xs italic text-gray-500">« {e.reason} »</p>}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}
