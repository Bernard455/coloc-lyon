"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { SiteHeader } from "@/components/SiteHeader";
import { LISTING_STATUS_LABELS, type ListingVisibilityStatus } from "@/lib/listingPermissions";
import type { RemovalRequest } from "@/lib/memberListings";
import { visibilityNotice } from "@/lib/listingVisibility";

type MyRequest = RemovalRequest | "PUBLISH";

interface MyListing {
  id: string;
  title: string;
  city: string;
  status: ListingVisibilityStatus;
  totalRentEuros: number;
  numberOfRooms: number;
  createdAt: string;
  publicAt: string | null;
  favorites: number;
  removalRequested: boolean;
}

const CONFIRM: Record<MyRequest, string> = {
  PUBLISH: "Montrer ce logement à tout le monde dès maintenant ? Tu ne pourras plus le réserver à ton groupe.",
  ALREADY_RENTED: "Prévenir l'équipe que ce logement n'est plus disponible ? L'annonce reste en ligne le temps de la vérification.",
  REMOVE: "Demander à l'équipe de retirer cette annonce ? Elle reste en ligne le temps de la vérification."
};

/** Annonces ajoutées par la personne connectée. */
export default function MyListingsPage() {
  const { status } = useSession();
  const [listings, setListings] = useState<MyListing[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch("/api/my-listings")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error())))
      .then((data) => setListings(data.listings))
      .catch(() => setError("Tes annonces n'ont pas pu être chargées. Actualise la page."));
  }, []);

  useEffect(() => {
    if (status === "authenticated") load();
  }, [status, load]);

  async function run(id: string, request: MyRequest) {
    if (!window.confirm(CONFIRM[request])) return;
    setBusyId(id);
    setError(null);
    const res = await fetch(`/api/my-listings/${encodeURIComponent(id)}`, { method: "POST", body: JSON.stringify({ request }) }).catch(() => null);
    if (!res?.ok) setError((await res?.json().catch(() => null))?.error ?? "La demande n'est pas partie, réessaie.");
    setBusyId(null);
    load();
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-4 pb-16 pt-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="title-display text-4xl">Mes annonces</h1>
          <Link href="/ajouter" className="btn-accent">Ajouter un logement</Link>
        </div>

        {status === "unauthenticated" && (
          <div className="mt-6 rounded-xl2 bg-brand-50 p-7 text-ink">
            <p className="text-lg">Connecte-toi pour retrouver les logements que tu as ajoutés.</p>
            <button type="button" onClick={() => signIn("google", { callbackUrl: "/mes-annonces" })} className="btn-outline mt-4">Se connecter avec Google</button>
          </div>
        )}
        {error && <p role="alert" className="mt-6 text-red-600">{error}</p>}
        {status !== "unauthenticated" && !listings && !error && <p className="mt-6 text-ink-muted">Chargement…</p>}
        {listings?.length === 0 && (
          <p className="mt-6 rounded-xl2 bg-brand-50 p-7 text-lg text-ink">
            Tu n'as pas encore ajouté de logement. Repère une annonce sur un autre site, puis colle son lien ici.
          </p>
        )}

        {listings && listings.length > 0 && (
          <ul className="mt-6 space-y-4">
            {listings.map((l) => {
              const online = l.status === "ACTIVE";
              const locked = ["HIDDEN", "ARCHIVED", "SUSPICIOUS"].includes(l.status);
              return (
                <li key={l.id} className="card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link href={`/listing/${l.id}`} className="text-lg font-bold hover:underline">{l.title}</Link>
                      <p className="text-ink-muted dark:text-gray-400">
                        {l.city}, {l.numberOfRooms} chambre{l.numberOfRooms > 1 ? "s" : ""}, {l.totalRentEuros.toLocaleString("fr-FR")} € en tout
                      </p>
                      <p className="text-sm text-ink-muted dark:text-gray-400">
                        Ajoutée le {new Date(l.createdAt).toLocaleDateString("fr-FR")}, {l.favorites} favori{l.favorites > 1 ? "s" : ""}
                      </p>
                    </div>
                    <span className={`badge ${online ? "badge-success" : "badge-warning"}`}>{(online && visibilityNotice(l)) || LISTING_STATUS_LABELS[l.status]}</span>
                  </div>
                  {!locked && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link href={`/mes-annonces/${l.id}`} className="chip">Modifier</Link>
                      {online && visibilityNotice(l) && (
                        <button type="button" disabled={busyId === l.id} onClick={() => run(l.id, "PUBLISH")} className="chip disabled:opacity-50">Montrer à tout le monde</button>
                      )}
                      {online && !l.removalRequested && (
                        <>
                          <button type="button" disabled={busyId === l.id} onClick={() => run(l.id, "ALREADY_RENTED")} className="chip disabled:opacity-50">Signaler plus disponible</button>
                          <button type="button" disabled={busyId === l.id} onClick={() => run(l.id, "REMOVE")} className="chip disabled:opacity-50">Demander le retrait</button>
                        </>
                      )}
                      {online && l.removalRequested && <p className="self-center font-semibold text-ink-muted dark:text-gray-400">Demande envoyée, l'équipe vérifie</p>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </>
  );
}
