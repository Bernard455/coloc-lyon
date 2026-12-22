"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { SiteHeader } from "@/components/SiteHeader";
import { HouseIllustration } from "@/components/HouseIllustration";
import { GroupSearchBar } from "@/components/GroupSearchBar";
import { SearchBar } from "@/components/SearchBar";
import { Filters } from "@/components/Filters";
import { ListingCard } from "@/components/ListingCard";
import { Toast, type ToastState } from "@/components/Toast";
import { ALL_FRANCE, expandSelection, toggleOption, type CitySelection } from "@/lib/citySearch";
import { compareListings } from "@/lib/groupRent";
import { parseSearchQuery, mergeIntentIntoFilters } from "@/lib/nlpSearch";
import { DEFAULT_FILTERS, defaultRoomsForGroupSize, type ListingDTO, type SearchFilters } from "@/types/listing";

// La carte utilise `window` (Leaflet) → chargement client uniquement
const MapView = dynamic(() => import("@/components/MapView").then((m) => m.MapView), { ssr: false });

const SEARCH_DELAY_MS = 250;

const STEPS = [
  { title: "1. Trouve", text: "Cherche ici, ou ajoute un logement repéré sur un autre site." },
  { title: "2. Partage", text: "Crée un groupe et mettez vos favoris en commun." },
  { title: "3. Décide", text: "Compare côte à côte, puis contacte le propriétaire." }
];

interface SearchResult {
  listings: ListingDTO[];
  total: number;
  cheapestPerPersonEuros: number | null;
}

export default function HomePage() {
  const { status } = useSession();
  const [filters, setFilters] = useState<SearchFilters>(DEFAULT_FILTERS);
  const [selection, setSelection] = useState<CitySelection>(ALL_FRANCE);
  const [budget, setBudget] = useState(String(DEFAULT_FILTERS.maxPricePerPersonEuros));
  const [result, setResult] = useState<SearchResult | null>(null);
  const [failed, setFailed] = useState(false);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [compared, setCompared] = useState<ListingDTO[]>([]);
  const [view, setView] = useState<"list" | "map">("list");
  const [showFilters, setShowFilters] = useState(false);
  const [tagline, setTagline] = useState("");
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    const params = new URLSearchParams();
    params.set("cities", expandSelection(selection).join(","));
    params.set("groupSize", String(filters.groupSize));
    if (budget) params.set("maxPricePerPersonEuros", budget);
    params.set("numberOfRooms", filters.numberOfRooms.join(","));
    params.set("propertyTypes", filters.propertyTypes.join(","));
    params.set("sort", filters.sort);
    params.set("page", String(filters.page));
    params.set("pageSize", String(filters.pageSize));
    if (filters.onlyFourCompatible) params.set("onlyFourCompatible", "true");
    if (filters.amenities && filters.amenities.length > 0) params.set("amenities", filters.amenities.join(","));

    // Petit délai pendant la saisie ; une réponse dépassée est annulée.
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/listings?${params.toString()}`, { signal: controller.signal })
        .then((r) => {
          if (!r.ok) throw new Error(String(r.status));
          return r.json() as Promise<SearchResult>;
        })
        .then((data) => {
          setResult(data);
          setFailed(false);
          // Les logements comparés gardent un loyer à jour, ou disparaissent avec les résultats.
          setCompared((prev) => data.listings.filter((l) => prev.some((p) => p.id === l.id)));
        })
        .catch(() => {
          if (!controller.signal.aborted) setFailed(true);
        });
    }, SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [filters, selection, budget]);

  useEffect(() => {
    fetch("/api/site-content")
      .then((r) => r.json())
      .then((data) => {
        if (data.content?.tagline) setTagline(data.content.tagline);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (status !== "authenticated") return;
    fetch("/api/favorites")
      .then((r) => r.json())
      .then((data: { favorites?: { listingId: string }[] }) => {
        setFavorites(new Set((data.favorites ?? []).map((f) => f.listingId)));
      })
      .catch(() => {});
  }, [status]);

  const changeGroupSize = (n: number) =>
    setFilters((prev) => ({ ...prev, groupSize: n, numberOfRooms: defaultRoomsForGroupSize(n), page: 1 }));

  const handleNaturalSearch = (query: string) => {
    const intent = parseSearchQuery(query);
    const next = mergeIntentIntoFilters({ ...filters, query, page: 1 }, intent);
    setFilters(next);
    if (intent.cityHint) setSelection(toggleOption(ALL_FRANCE, intent.cityHint));
    if (intent.maxPricePerPersonEuros) setBudget(String(intent.maxPricePerPersonEuros));
    else if (intent.maxTotalRentEuros) setBudget(String(Math.floor(intent.maxTotalRentEuros / next.groupSize)));
  };

  const setFavorite = (id: string, favorited: boolean) =>
    setFavorites((prev) => {
      const next = new Set(prev);
      if (favorited) next.add(id);
      else next.delete(id);
      return next;
    });

  const toggleFavorite = async (id: string) => {
    if (status !== "authenticated") {
      setToast({ message: "Connecte-toi pour garder tes favoris" });
      return;
    }
    const favorited = !favorites.has(id);
    setFavorite(id, favorited);
    try {
      const response = await fetch("/api/favorites", { method: "POST", body: JSON.stringify({ listingId: id }) });
      if (!response.ok) throw new Error(String(response.status));
      if (favorited) setToast({ message: "Ajouté aux favoris", href: "/favoris", linkLabel: "Voir mes favoris" });
    } catch {
      setFavorite(id, !favorited);
      setToast({ message: "Le favori n'a pas été enregistré, réessaie" });
    }
  };

  // Deux logements au maximum : le troisième choisi remplace le plus ancien.
  const toggleCompare = (listing: ListingDTO) =>
    setCompared((prev) =>
      prev.some((l) => l.id === listing.id) ? prev.filter((l) => l.id !== listing.id) : [...prev, listing].slice(-2)
    );

  const listings = result?.listings ?? [];
  const cheapest = result?.cheapestPerPersonEuros ?? null;
  const title = failed
    ? "La recherche n'a pas répondu"
    : !result
      ? "Recherche en cours"
      : result.total > 0
        ? `${result.total} logement${result.total > 1 ? "s" : ""} pour ${filters.groupSize}`
        : cheapest !== null
          ? "Rien à ce prix"
          : "Pas encore de logement ici";
  const emptyText = failed
    ? "Vérifie ta connexion, puis change un critère pour relancer la recherche."
    : cheapest !== null
      ? `Le moins cher est à ${cheapest.toLocaleString("fr-FR")} € chacun. Augmente un peu ton loyer maximum.`
      : "Essaie une autre ville, un autre nombre de colocataires ou moins de filtres.";
  const comparison = compared.length === 2 ? compareListings(compared[0], compared[1]) : null;

  return (
    <>
      <SiteHeader />
      <main>
        <section className="overflow-hidden bg-brand-500 text-white">
          <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 pt-12 sm:px-6 lg:flex-row lg:items-center lg:gap-12">
            <div className="lg:flex-1 lg:pb-16">
              <h1 className="font-display text-[42px] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-6xl lg:text-[68px]">
                Un toit pour toute la bande
              </h1>
              <p className="mt-4 min-h-[3.5rem] max-w-[36ch] text-lg">{tagline}</p>
              <Link href="/ajouter" className="btn-outline mt-5 border-white">Ajouter un logement</Link>
            </div>
            <HouseIllustration people={filters.groupSize} className="mx-auto w-full max-w-md lg:max-w-[520px] lg:flex-1" />
          </div>
        </section>

        <GroupSearchBar
          groupSize={filters.groupSize}
          onGroupSize={changeGroupSize}
          selection={selection}
          onSelection={setSelection}
          budget={budget}
          onBudget={setBudget}
          onSubmit={() => document.getElementById("resultats")?.scrollIntoView({ behavior: "smooth" })}
        />

        <section id="resultats" className="mx-auto max-w-6xl scroll-mt-4 px-4 pb-20 pt-14 sm:px-6">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 aria-live="polite" className="title-display text-[34px] leading-tight">{title}</h2>
              {listings.length > 1 && view === "list" && (
                <p className="mt-1 text-ink-muted dark:text-gray-400">Choisis deux logements pour les comparer.</p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" aria-expanded={showFilters} aria-controls="filtres" onClick={() => setShowFilters((s) => !s)} className={`chip ${showFilters ? "chip-active" : ""}`}>
                Plus de filtres
              </button>
              <button type="button" aria-pressed={view === "map"} onClick={() => setView((v) => (v === "map" ? "list" : "map"))} className={`chip ${view === "map" ? "chip-active" : ""}`}>
                Carte
              </button>
            </div>
          </div>

          {showFilters && (
            <div id="filtres" className="mb-8 animate-rise space-y-4">
              <SearchBar onSearch={handleNaturalSearch} initialValue={filters.query} />
              <Filters filters={filters} onChange={(f) => setFilters({ ...f, page: 1 })} />
            </div>
          )}

          {(failed || (result && listings.length === 0)) && (
            <p className="rounded-xl2 bg-brand-50 px-7 py-10 text-lg text-ink">{emptyText}</p>
          )}

          {!failed && listings.length > 0 && view === "list" && (
            <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3">
              {listings.map((listing) => (
                <ListingCard
                  key={listing.id}
                  listing={listing}
                  groupSize={filters.groupSize}
                  onToggleFavorite={toggleFavorite}
                  isFavorite={favorites.has(listing.id)}
                  onToggleCompare={() => toggleCompare(listing)}
                  isCompared={compared.some((l) => l.id === listing.id)}
                />
              ))}
            </div>
          )}

          {!failed && view === "map" && (
            <div className="relative z-0 h-[70vh]">
              <MapView listings={listings} />
            </div>
          )}

          {comparison && (
            <div role="status" className="sticky bottom-4 z-20 mt-7 flex animate-rise flex-wrap items-center justify-between gap-4 rounded-xl2 bg-ink px-7 py-5 text-white">
              <div className="min-w-0 flex-1 basis-72">
                <p className="font-display text-xl font-bold leading-snug sm:text-2xl">{comparison.title}</p>
                <p className="mt-1">{comparison.detail}</p>
              </div>
              <Link
                href={`/comparateur?ids=${compared.map((l) => l.id).join(",")}&colocs=${filters.groupSize}`}
                className="flex min-h-[44px] items-center rounded-2xl bg-white px-5 font-bold text-ink hover:bg-brand-50"
              >
                Voir le détail
              </Link>
            </div>
          )}
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-6 rounded-xl2 bg-ink px-7 py-9 text-white">
            <div className="min-w-0 flex-1 basis-80">
              <h2 className="font-display text-3xl font-bold leading-tight tracking-tight">Tu as vu un bon plan ailleurs ?</h2>
              <p className="mt-2 max-w-[52ch] text-lg">Colle le lien de l'annonce, vérifie les informations, et partage-la à ton groupe et à tout le monde.</p>
            </div>
            <Link href="/ajouter" className="btn-accent">Ajouter un logement</Link>
          </div>
        </section>

        <section className="bg-brand-50 text-ink">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 md:grid-cols-3">
            {STEPS.map((step) => (
              <div key={step.title}>
                <h2 className="title-display text-2xl dark:text-ink">{step.title}</h2>
                <p className="mt-1.5 text-ink-muted">{step.text}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
}
