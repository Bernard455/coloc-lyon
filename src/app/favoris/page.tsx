"use client";

import { useEffect, useState } from "react";
import { ListingCard } from "@/components/ListingCard";
import { Toast, type ToastState } from "@/components/Toast";
import { listingToDTO } from "@/lib/listingDTO";
import type { ListingDTO } from "@/types/listing";

interface GroupOption {
  id: string;
  name: string;
}

type FavoriteListing = ListingDTO & { available: boolean };

interface FavoriteResponse {
  listingId: string;
  listing: unknown | null;
  listingAvailable: boolean;
}

export default function FavoritesPage() {
  const [listings, setListings] = useState<FavoriteListing[]>([]);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [groups, setGroups] = useState<GroupOption[]>([]);
  const [shareTarget, setShareTarget] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<ToastState | null>(null);

  function loadFavorites() {
    fetch("/api/favorites")
      .then((r) => r.json())
      .then((data) => {
        const favorites: FavoriteResponse[] = data.favorites ?? [];
        setListings(
          favorites
            .filter((f) => f.listing)
            .map((f) => ({ ...listingToDTO(f.listing), available: f.listingAvailable }))
        );
        setRemovedIds(favorites.filter((f) => !f.listing).map((f) => f.listingId));
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadFavorites();
    fetch("/api/groups")
      .then((r) => r.json())
      .then((data) => setGroups((data.groups ?? []).map((g: any) => ({ id: g.id, name: g.name }))));
  }, []);

  /** POST /api/favorites bascule le favori : sur un favori existant, il le retire. */
  async function removeRemovedFavorites() {
    for (const listingId of removedIds) {
      await fetch("/api/favorites", { method: "POST", body: JSON.stringify({ listingId }) });
    }
    loadFavorites();
  }

  async function shareToGroup(listingId: string) {
    const groupId = shareTarget[listingId];
    if (!groupId) return;
    const groupName = groups.find((g) => g.id === groupId)?.name ?? "le groupe";

    const res = await fetch(`/api/groups/${groupId}/favorites`, { method: "POST", body: JSON.stringify({ listingId }) });
    const data = await res.json();

    setToast(
      data.alreadyShared
        ? { message: `Déjà partagé dans ${groupName}`, href: `/groupes/${groupId}`, linkLabel: "Voir le groupe →" }
        : { message: `Partagé dans ${groupName}`, href: `/groupes/${groupId}`, linkLabel: "Voir le groupe →" }
    );
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <a href="/" className="mb-4 inline-block text-sm text-brand-600 hover:underline">← Retour à la recherche</a>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">❤️ Mes logements favoris</h1>
        <a href="/groupes" className="btn-secondary text-sm">👥 Mes groupes</a>
      </div>

      {loading && <p className="text-gray-500">Chargement…</p>}
      {!loading && listings.length === 0 && (
        <p className="text-gray-500">
          Aucun favori pour l'instant. Connecte-toi et clique sur le cœur d'une annonce pour la sauvegarder ici.
        </p>
      )}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {listings.map((listing) => (
          <div key={listing.id} className="space-y-2">
            {!listing.available && (
              <p role="status" className="badge-warning rounded-lg p-2 text-xs font-medium">⚠️ Ce logement n'est plus disponible.</p>
            )}
            <ListingCard listing={listing} />
            {groups.length > 0 && (
              <div className="flex gap-2">
                <select
                  value={shareTarget[listing.id] || ""}
                  onChange={(e) => setShareTarget({ ...shareTarget, [listing.id]: e.target.value })}
                  className="flex-1 rounded-lg border border-gray-200 px-2 py-1.5 text-xs dark:border-gray-700 dark:bg-gray-900"
                >
                  <option value="">Partager dans un groupe…</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
                <button
                  onClick={() => shareToGroup(listing.id)}
                  disabled={!shareTarget[listing.id]}
                  className="btn-secondary px-3 py-1.5 text-xs disabled:opacity-50"
                >
                  Partager
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {removedIds.length > 0 && (
        <div className="card mt-6 p-4 text-sm">
          <p className="mb-2 text-gray-500">
            {removedIds.length === 1
              ? "1 annonce de tes favoris a été retirée du site."
              : `${removedIds.length} annonces de tes favoris ont été retirées du site.`}
          </p>
          <button onClick={removeRemovedFavorites} className="btn-secondary px-3 py-1.5 text-xs">
            Les retirer de mes favoris
          </button>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </main>
  );
}
