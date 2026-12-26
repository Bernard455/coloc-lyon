"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { CompareBar } from "@/components/CompareBar";
import { HeartHouseIllustration } from "@/components/HeartHouseIllustration";
import { ListingCard } from "@/components/ListingCard";
import { SelectionToolbar } from "@/components/SelectionToolbar";
import { SiteHeader } from "@/components/SiteHeader";
import { Toast, type ToastState } from "@/components/Toast";
import { toggleCompared } from "@/lib/comparison";
import { sortSelection, type SelectionSort } from "@/lib/groupView";
import { listingToDTO } from "@/lib/listingDTO";
import { DEFAULT_FILTERS } from "@/types/listing";

interface Favorite {
  listingId: string;
  listing: any | null; // annonce brute de Prisma, null si elle a été retirée du site
  listingAvailable: boolean;
}

/** POST /api/favorites bascule le favori : il ajoute ou il retire. */
async function toggleFavorite(listingId: string): Promise<boolean> {
  const res = await fetch("/api/favorites", { method: "POST", body: JSON.stringify({ listingId }) }).catch(() => null);
  return res?.ok ?? false;
}

export default function FavoritesPage() {
  const { status } = useSession();
  const [favorites, setFavorites] = useState<Favorite[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [people, setPeople] = useState(DEFAULT_FILTERS.groupSize);
  const [sort, setSort] = useState<SelectionSort>("recent");
  const [compared, setCompared] = useState<string[]>([]);
  const [toast, setToast] = useState<ToastState | null>(null);
  const dismissToast = useCallback(() => setToast(null), []);

  const load = useCallback(() => {
    fetch("/api/favorites")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error())))
      .then((data) => {
        setFavorites(data.favorites ?? []);
        setError(null);
      })
      .catch(() => setError("Tes favoris n'ont pas pu être chargés. Actualise la page."));
  }, []);

  useEffect(() => {
    if (status === "authenticated") load();
  }, [status, load]);

  async function remove(listingId: string) {
    setFavorites((prev) => prev?.filter((f) => f.listingId !== listingId) ?? null);
    setCompared((prev) => prev.filter((id) => id !== listingId));
    if (await toggleFavorite(listingId)) {
      setToast({ message: "Retiré de tes favoris", onAction: () => undo(listingId), linkLabel: "Annuler" });
    } else {
      setToast({ message: "Le favori n'a pas été retiré, réessaie" });
      load();
    }
  }

  async function undo(listingId: string) {
    if (!(await toggleFavorite(listingId))) setToast({ message: "Ce logement n'a pas pu être remis dans tes favoris" });
    load();
  }

  async function clearRemoved() {
    for (const f of favorites ?? []) if (!f.listing) await toggleFavorite(f.listingId);
    load();
  }

  function toggleCompare(id: string) {
    const next = toggleCompared(compared.map((c) => ({ id: c })), { id });
    if (next) setCompared(next.map((c) => c.id));
  }

  const kept = (favorites ?? []).filter((f) => f.listing);
  const removedCount = (favorites?.length ?? 0) - kept.length;
  const items = sortSelection(
    kept.map((f) => ({ id: f.listingId, available: f.listingAvailable, listing: listingToDTO(f.listing, people) })),
    sort
  );
  const cheapest = sortSelection(items, "price").find((i) => i.available)?.listing ?? null;

  return (
    <>
      <SiteHeader />
      <main className="pb-24">
        <section className="overflow-hidden bg-brand-500 text-white">
          <div className="mx-auto grid max-w-6xl items-end gap-6 px-4 pt-10 sm:px-6 md:grid-cols-[1.3fr_1fr]">
            <div className="pb-10 md:pb-16">
              <h1 className="font-display text-5xl font-bold leading-none tracking-tight sm:text-6xl">Tes coups de cœur</h1>
              <p className="mt-4 max-w-[44ch] text-lg">
                {status === "unauthenticated"
                  ? "Connecte-toi pour garder les logements qui te plaisent et les retrouver sur tous tes appareils."
                  : "Compare-les, puis envoie les meilleurs à ton groupe pour décider ensemble."}
              </p>
              {status === "unauthenticated" ? (
                <button type="button" onClick={() => signIn("google", { callbackUrl: window.location.href })} className="btn-accent mt-6">
                  Se connecter avec Google
                </button>
              ) : (
                <Link href="/groupes" className="btn-outline mt-6">Voir mes groupes</Link>
              )}
            </div>
            <HeartHouseIllustration className="mx-auto w-full max-w-[340px]" />
          </div>
        </section>

        {status !== "unauthenticated" && (
          <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
            {error && <p role="alert" className="font-semibold text-red-600">{error}</p>}
            {!favorites && !error && <p className="text-ink-muted dark:text-gray-400">Chargement…</p>}

            {favorites && items.length === 0 && (
              <div className="rounded-xl2 bg-brand-50 p-8 text-ink">
                <h2 className="font-display text-2xl font-bold tracking-tight">Aucun coup de cœur pour l'instant</h2>
                <p className="mt-2 max-w-[56ch] text-lg">Clique sur le cœur d'un logement : il t'attendra ici.</p>
                <Link href="/#resultats" className="btn-accent mt-5">Voir les logements</Link>
              </div>
            )}

            {items.length > 0 && (
              <>
                <h2 className="title-display text-3xl">{items.length === 1 ? "1 logement gardé" : `${items.length} logements gardés`}</h2>
                {cheapest && (
                  <p className="mt-1 text-lg text-ink-muted dark:text-gray-400">
                    À partir de <strong className="text-brand-500 dark:text-brand-300">{cheapest.pricePerPersonEuros.toLocaleString("fr-FR")} € {people === 1 ? "par mois" : "chacun"}</strong>
                  </p>
                )}
                <SelectionToolbar people={people} minPeople={1} onPeople={setPeople} sort={sort} onSort={setSort} />
                <ul className="mt-6 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                  {items.map((f) => (
                    <li key={f.id} className="flex flex-col">
                      {!f.available && <p className="badge badge-warning mb-2 self-start">Ce logement n'est plus disponible</p>}
                      <ListingCard
                        listing={f.listing}
                        groupSize={people}
                        isFavorite
                        onToggleFavorite={remove}
                        onToggleCompare={f.available ? toggleCompare : undefined}
                        isCompared={compared.includes(f.id)}
                        canShare={f.available}
                      />
                    </li>
                  ))}
                </ul>
              </>
            )}

            {removedCount > 0 && (
              <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl2 bg-brand-50 p-6 text-ink">
                <p>
                  {removedCount === 1
                    ? "1 annonce de tes favoris a été retirée du site."
                    : `${removedCount} annonces de tes favoris ont été retirées du site.`}
                </p>
                <button type="button" onClick={clearRemoved} className="btn-outline">{removedCount === 1 ? "L'enlever de mes favoris" : "Les enlever de mes favoris"}</button>
              </div>
            )}
          </div>
        )}

        <CompareBar ids={compared} people={people} />
      </main>
      <Toast toast={toast} onDismiss={dismissToast} raised={compared.length > 0} />
    </>
  );
}
