"use client";

import { use, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ADMIN_FIELD, AdminPage } from "@/components/AdminPage";
import { OriginalListingLink } from "@/components/OriginalListingLink";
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
export default function AdminListingDetailPage(props: { params: Promise<{ id: string }> }) {
  const params = use(props.params);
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
    router.refresh(); // compteurs du menu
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
    router.refresh();
  }

const back = <Link href="/admin/annonces" className="btn-outline">Toutes les annonces</Link>;

  if (error && !data) {
    return (
      <AdminPage title="Annonce" action={back}>
        <p role="alert" className="badge-danger rounded-2xl p-4 font-semibold">{error}</p>
      </AdminPage>
    );
  }
  if (!data) return <AdminPage title="Annonce" action={back}><p className="text-ink-muted">Chargement…</p></AdminPage>;

  const { listing, events, permissions } = data;
  const initial: ListingFormInitial = { ...listing, photos: listing.photos.map((p) => p.url) };

  return (
    <AdminPage title={listing.title} action={<div className="flex flex-wrap gap-2">{back}<Link href={`/listing/${listing.id}`} className="btn-outline">Voir sur Comparo</Link><OriginalListingLink sourceUrl={listing.sourceUrl} title={listing.title} className="btn-primary">Annonce originale</OriginalListingLink></div>}>
      <div className="mb-6 space-y-2">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className={`badge text-sm ${listing.status === "ACTIVE" ? "badge-success" : listing.status === "SUSPICIOUS" ? "badge-danger" : "badge-warning"}`}>{LISTING_STATUS_LABELS[listing.status]}</span>
          {listing.status === "ACTIVE" && <span className={`badge text-sm ${listing.freshness === "OK" ? "badge-success" : "badge-warning"}`}>{FRESHNESS_LABELS[listing.freshness]}</span>}
          <span>{listing._count.favorites} favori{listing._count.favorites > 1 ? "s" : ""}</span>
        </p>
        <p className="text-ink-muted">
          Ajoutée par {listing.createdBy ? listing.createdBy.name ?? listing.createdBy.email : "l'équipe (sans propriétaire)"}.
          {listing.status === "ACTIVE" && (listing.lastVerifiedAt ? ` Confirmée le ${new Date(listing.lastVerifiedAt).toLocaleDateString("fr-FR")}.` : " Jamais confirmée.")}
        </p>
      </div>

      {notice && <p role="status" className="badge-success mb-6 rounded-2xl p-4 font-semibold">{notice}</p>}
      {error && <p role="alert" className="badge-danger mb-6 rounded-2xl p-4 font-semibold">{error}</p>}

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section>
          <h2 className="title-display mb-4 text-2xl">Modifier l'annonce</h2>
          {permissions.edit.allowed ? (
            <ListingForm key={formKey} initial={initial} allowPhotoLinks submitLabel="Enregistrer les modifications" onSubmit={save} />
          ) : (
            <p className="text-ink-muted">{permissions.edit.reason}</p>
          )}
        </section>

        <aside className="order-first space-y-8 lg:order-none">
          <section className="space-y-3 rounded-xl2 bg-brand-50 p-5">
            <h2 className="title-display text-2xl">Actions</h2>
            <label className="block font-semibold">
              Motif
              <span className="block text-sm font-normal text-ink-muted">Facultatif, gardé dans l'historique.</span>
              <textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} rows={2} className={ADMIN_FIELD} />
            </label>
            {permissions.confirmAvailable.allowed && (
              <button type="button" onClick={() => runAction("confirmAvailable")} disabled={busy} className="btn-primary w-full disabled:opacity-50">Toujours disponible</button>
            )}
            {STATUS_ACTIONS.map((action) => {
              const right = permissions[action];
              return (
                <button key={action} type="button" onClick={() => runAction(action)} disabled={busy || !right.allowed} title={right.allowed ? undefined : right.reason} className="btn-outline w-full disabled:opacity-50">
                  {STATUS_ACTION_LABELS[action]}
                </button>
              );
            })}
            <button
              type="button"
              onClick={deleteForever}
              disabled={busy || !permissions.deletePermanently.allowed}
              title={permissions.deletePermanently.allowed ? undefined : permissions.deletePermanently.reason}
              className="min-h-[44px] w-full font-semibold text-red-700 underline underline-offset-4 disabled:opacity-50"
            >
              Supprimer définitivement
            </button>
            {!permissions.deletePermanently.allowed && <p className="text-sm text-ink-muted">{permissions.deletePermanently.reason}</p>}
          </section>

          <section>
            <h2 className="title-display mb-3 text-2xl">Historique</h2>
            {events.length === 0 ? (
              <p className="text-ink-muted">Aucun événement enregistré (annonce antérieure au journal).</p>
            ) : (
              <ol className="border-t border-brand-200">
                {events.map((e) => (
                  <li key={e.id} className="break-words border-b border-brand-200 py-3">
                    <p className="font-semibold">{EVENT_TYPE_LABELS[e.type] ?? e.type}</p>
                    <p className="text-sm text-ink-muted">{new Date(e.createdAt).toLocaleString("fr-FR")}, {ACTOR_LABELS[e.actorKind] ?? e.actorKind}</p>
                    {describeMetadata(e.metadata) && <p className="text-sm text-ink-muted">{describeMetadata(e.metadata)}</p>}
                    {e.reason && <p className="text-sm">«&nbsp;{e.reason}&nbsp;»</p>}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </aside>
      </div>
    </AdminPage>
  );
}
