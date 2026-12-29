"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { AdSlot } from "@/components/AdSlot";
import { SiteHeader } from "@/components/SiteHeader";
import { HouseIllustration } from "@/components/HouseIllustration";
import { GroupSearchBar } from "@/components/GroupSearchBar";
import { SearchBar } from "@/components/SearchBar";
import { Filters } from "@/components/Filters";
import { ListingCard } from "@/components/ListingCard";
import { Toast, type ToastState } from "@/components/Toast";
import { hasAdAfter } from "@/lib/adSlots";
import { ALL_FRANCE, expandSelection, toggleOption, type CitySelection } from "@/lib/citySearch";
import { COMPARE_FULL, MAX_COMPARED, summarizeComparison, toggleCompared } from "@/lib/comparison";
import { othersIntro } from "@/lib/otherListings";
import { parseSearchQuery, mergeIntentIntoFilters } from "@/lib/nlpSearch";
import { ALL_ROOM_COUNTS, DEFAULT_FILTERS, defaultRoomsForGroupSize, defaultTypesForGroupSize, type ListingDTO, type SearchFilters } from "@/types/listing";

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
  others: ListingDTO[]; // proposés seulement quand rien ne correspond
  otherCount: number;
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
  const [showAll, setShowAll] = useState(false); // ignore tout sauf les villes
  const lastGroupSize = useRef(DEFAULT_FILTERS.groupSize);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    const params = new URLSearchParams();
    params.set("cities", expandSelection(selection).join(","));
    params.set("groupSize", String(filters.groupSize));
    if (budget && !showAll) params.set("maxPricePerPersonEuros", budget);
    params.set("numberOfRooms", (showAll ? ALL_ROOM_COUNTS : filters.numberOfRooms).join(","));
    if (!showAll) params.set("propertyTypes", filters.propertyTypes.join(","));
    params.set("sort", filters.sort);
    params.set("page", String(filters.page));
    params.set("pageSize", String(filters.pageSize));
    if (!showAll && filters.onlyFourCompatible) params.set("onlyFourCompatible", "true");
    if (!showAll && filters.amenities && filters.amenities.length > 0) params.set("amenities", filters.amenities.join(","));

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
          setCompared((prev) => prev.flatMap((p) => [...data.listings, ...data.others].find((l) => l.id === p.id) ?? []));
        })
        .catch(() => {
          if (!controller.signal.aborted) setFailed(true);
        });
    }, SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [filters, selection, budget, showAll]);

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

  // Changer un critère revient à la recherche précise.
  const applyFilters = (next: SearchFilters) => {
    setShowAll(false);
    setFilters({ ...next, page: 1 });
  };
  const applyBudget = (value: string) => {
    setShowAll(false);
    setBudget(value);
  };
  const changeGroupSize = (n: number) => applyFilters({ ...filters, groupSize: n, numberOfRooms: defaultRoomsForGroupSize(n) });

  // Seul : chambres et colocations déjà formées. Retour en groupe : la taille choisie avant.
  const changeAlone = (alone: boolean) => {
    if (alone) lastGroupSize.current = filters.groupSize;
    const groupSize = alone ? 1 : lastGroupSize.current;
    applyFilters({
      ...filters,
      groupSize,
      numberOfRooms: defaultRoomsForGroupSize(groupSize),
      propertyTypes: defaultTypesForGroupSize(groupSize),
      onlyFourCompatible: false
    });
  };

  const handleNaturalSearch = (query: string) => {
    const intent = parseSearchQuery(query);
    const next = mergeIntentIntoFilters({ ...filters, query, page: 1 }, intent);
    applyFilters(next);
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

  const toggleCompare = (listing: ListingDTO) => {
    // Sélection pleine : la barre de comparaison l'explique déjà.
    const next = toggleCompared(compared, listing);
    if (next) setCompared(next);
  };

  const alone = filters.groupSize === 1;
  // Rien ne correspond : les logements les plus proches prennent la place des résultats.
  const suggesting = !failed && result?.total === 0 && result.others.length > 0;
  const listings = (suggesting ? result?.others : result?.listings) ?? [];
  const cheapest = result?.cheapestPerPersonEuros ?? null;
  const title = failed
    ? "La recherche n'a pas répondu"
    : !result
      ? "Recherche en cours"
      : result.total > 0
        ? `${result.total} logement${result.total > 1 ? "s" : ""}${showAll ? " en tout" : alone ? " pour toi" : ` pour ${filters.groupSize}`}`
        : cheapest !== null
          ? "Rien à ce prix"
          : suggesting
            ? `Pas encore de logement pour ${alone ? "toi" : filters.groupSize}`
            : "Pas encore de logement ici";
  const emptyText = failed
    ? "Vérifie ta connexion, puis change un critère pour relancer la recherche."
    : cheapest !== null
      ? `Le moins cher est à ${cheapest.toLocaleString("fr-FR")} €${alone ? "" : " chacun"}. Augmente un peu ton loyer maximum.`
      : alone
        ? "Essaie une autre ville ou moins de filtres."
        : "Essaie une autre ville, un autre nombre de colocataires ou moins de filtres.";
  const others = failed || !result ? 0 : result.otherCount;
  // Tous les autres logements sont déjà proposés : le bouton « Voir tous » n'apporterait rien.
  const allSuggested = suggesting && listings.length >= others;
  const comparison = summarizeComparison(compared, filters.groupSize);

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
          onAlone={changeAlone}
          selection={selection}
          onSelection={setSelection}
          budget={budget}
          onBudget={applyBudget}
          onSubmit={() => document.getElementById("resultats")?.scrollIntoView({ behavior: "smooth" })}
        />

        <AdSlot name="home-top" />

        <section id="resultats" className="mx-auto max-w-6xl scroll-mt-4 px-4 pb-20 pt-14 sm:px-6">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 aria-live="polite" className="title-display text-[34px] leading-tight">{title}</h2>
              {suggesting && (
                <p className="mt-2 max-w-[62ch] text-lg">
                  {cheapest !== null && `${emptyText} `}
                  {othersIntro(listings.length, filters.groupSize)}
                </p>
              )}
              {listings.length > 1 && view === "list" && (
                <p className="mt-1 text-ink-muted">Choisis de 2 à {MAX_COMPARED} logements pour les comparer.</p>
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
              <Filters filters={filters} onChange={applyFilters} />
            </div>
          )}

          {(failed || (result && listings.length === 0)) && (
            <p className="rounded-xl2 bg-brand-50 px-7 py-10 text-lg text-ink">{emptyText}</p>
          )}

          {!failed && listings.length > 0 && view === "list" && (
            <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3">
              {listings.map((listing, i) => (
                <Fragment key={listing.id}>
                  <ListingCard
                    listing={listing}
                    groupSize={filters.groupSize}
                    onToggleFavorite={toggleFavorite}
                    isFavorite={favorites.has(listing.id)}
                    onToggleCompare={() => toggleCompare(listing)}
                    isCompared={compared.some((l) => l.id === listing.id)}
                    canShare
                  />
                  {hasAdAfter(i, listings.length) && <AdSlot name="home-results" />}
                </Fragment>
              ))}
            </div>
          )}

          {!failed && view === "map" && (
            <div className="relative z-0 h-[70vh]">
              <MapView listings={listings} />
            </div>
          )}

          {(showAll || (others > 0 && !allSuggested)) && (
            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl2 border-2 border-brand-200 px-7 py-5">
              <p className="min-w-0 flex-1 basis-72 text-lg">
                {showAll
                  ? `Tu vois tous les logements de ces villes, même trop petits ou trop chers pour ${alone ? "toi" : "vous"}.`
                  : `${others} autre${others > 1 ? "s" : ""} logement${others > 1 ? "s" : ""} ne correspond${others > 1 ? "ent" : ""} pas à ${alone ? "tes" : "vos"} critères (chambres, loyer ou type).`}
              </p>
              <button type="button" onClick={() => setShowAll((v) => !v)} className="btn-outline">
                {showAll ? alone ? "Revenir à ma recherche" : "Revenir à notre recherche" : "Voir tous les logements"}
              </button>
            </div>
          )}

          {comparison && (
            <div role="status" className="sticky bottom-4 z-20 mt-7 flex animate-rise flex-wrap items-center justify-between gap-4 rounded-xl2 bg-ink px-7 py-5 text-white">
              <div className="min-w-0 flex-1 basis-72">
                <p className="font-display text-xl font-bold leading-snug sm:text-2xl">{comparison.title}</p>
                <p className="mt-1">{comparison.detail}</p>
                {compared.length === MAX_COMPARED && <p className="mt-1 font-semibold">{COMPARE_FULL}.</p>}
              </div>
              <Link
                href={`/comparateur?ids=${compared.map((l) => l.id).join(",")}&colocs=${filters.groupSize}`}
                className="flex min-h-[44px] items-center rounded-2xl bg-surface px-5 font-bold text-ink hover:bg-brand-50"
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
                <h2 className="title-display text-2xl">{step.title}</h2>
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
