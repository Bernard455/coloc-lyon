"use client";

import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import { HouseIllustration } from "@/components/HouseIllustration";
import { ListingCard } from "@/components/ListingCard";
import { SiteHeader } from "@/components/SiteHeader";
import { COMPARE_FULL, MAX_COMPARED, toggleCompared } from "@/lib/comparison";
import { displayName, initials, inviteLink, SELECTION_SORT_LABELS, sortSelection, type SelectionSort } from "@/lib/groupView";
import { listingToDTO } from "@/lib/listingDTO";
import { visibilityNotice } from "@/lib/listingVisibility";

interface Person {
  id: string;
  name: string | null;
  email: string;
}

interface SharedFavorite {
  id: string;
  note: string | null;
  listingId: string;
  listing: any | null; // shape brut de Prisma (photos incluses), null si l'annonce a été retirée
  listingAvailable: boolean;
  user: Person;
}

interface GroupDetail {
  id: string;
  name: string;
  inviteCode: string;
  members: { id: string; user: Person }[];
  favorites: SharedFavorite[];
}

const MAX_PEOPLE = 8;
const STEP = "grid h-11 w-11 place-items-center rounded-full border-2 border-brand-500 text-xl font-bold text-brand-500 disabled:opacity-40 dark:text-brand-300";

export default function GroupDetailPage(props: { params: Promise<{ id: string }> }) {
  const params = use(props.params);
  const [group, setGroup] = useState<GroupDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [people, setPeople] = useState<number | null>(null);
  const [sort, setSort] = useState<SelectionSort>("recent");
  const [compared, setCompared] = useState<string[]>([]);

  const load = useCallback(() => {
    fetch(`/api/groups/${encodeURIComponent(params.id)}`)
      .then(async (r) => {
        const data = await r.json().catch(() => null);
        if (!r.ok || !data) throw new Error(data?.error ?? "Groupe introuvable");
        setGroup(data.group);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Groupe introuvable"));
  }, [params.id]);

  useEffect(load, [load]);

  async function copyInvite() {
    if (!group) return;
    const link = inviteLink(window.location.origin, group.inviteCode);
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt("Copie ce lien d'invitation :", link);
    }
  }

  async function unshare(listingId: string) {
    if (!window.confirm("Retirer ce logement du groupe, pour tous les membres ?")) return;
    setActionError(null);
    const res = await fetch(`/api/groups/${encodeURIComponent(params.id)}/favorites`, { method: "DELETE", body: JSON.stringify({ listingId }) }).catch(() => null);
    if (!res?.ok) setActionError("Le logement n'a pas été retiré, réessaie.");
    setCompared((prev) => prev.filter((id) => id !== listingId));
    load();
  }

  if (error || !group) {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          {error ? (
            <>
              <p role="alert" className="mb-4 text-lg text-red-600">{error}</p>
              <Link href="/groupes" className="btn-outline">Voir mes groupes</Link>
            </>
          ) : (
            <p className="text-ink-muted">Chargement…</p>
          )}
        </main>
      </>
    );
  }

  const count = people ?? Math.min(MAX_PEOPLE, Math.max(2, group.members.length));
  const items = sortSelection(
    group.favorites.map((f) => ({
      ...f,
      available: f.listingAvailable,
      reserved: f.listing ? visibilityNotice(f.listing) : null,
      listing: f.listing ? listingToDTO(f.listing, count) : null
    })),
    sort
  );
  const cheapest = sortSelection(items, "price").find((i) => i.listing && i.available)?.listing ?? null;

  function toggleCompare(id: string) {
    const next = toggleCompared(compared.map((c) => ({ id: c })), { id });
    if (next) setCompared(next.map((c) => c.id));
  }

  return (
    <>
      <SiteHeader />
      <main className="pb-24">
        <section className="overflow-hidden bg-brand-500 text-white">
          <div className="mx-auto grid max-w-6xl items-end gap-6 px-4 pt-8 sm:px-6 md:grid-cols-[1.3fr_1fr]">
            <div className="min-w-0 pb-10">
              <Link href="/groupes" className="font-semibold underline-offset-4 hover:underline">Mes groupes</Link>
              <h1 className="mt-3 break-words font-display text-5xl font-bold leading-none tracking-tight sm:text-6xl">{group.name}</h1>
              <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-3">
                {group.members.map((m) => (
                  <li key={m.id} className="flex items-center gap-2 font-semibold">
                    <span aria-hidden="true" className="grid h-11 w-11 place-items-center rounded-full bg-white font-bold text-brand-500">{initials(m.user)}</span>
                    {displayName(m.user)}
                  </li>
                ))}
              </ul>
              <button type="button" onClick={copyInvite} className="btn-accent mt-7">{copied ? "Lien copié, envoie-le" : "Inviter quelqu'un"}</button>
              <span role="status" className="sr-only">{copied ? "Lien d'invitation copié" : ""}</span>
            </div>
            <HouseIllustration people={group.members.length} className="mx-auto w-full max-w-[380px]" />
          </div>
        </section>

        <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div>
              <h2 className="title-display text-3xl">Notre sélection</h2>
              {cheapest && (
                <p className="mt-1 text-lg text-ink-muted dark:text-gray-400">
                  À partir de <strong className="text-brand-500 dark:text-brand-300">{cheapest.pricePerPersonEuros.toLocaleString("fr-FR")} € chacun</strong>
                </p>
              )}
            </div>
            <Link href="/ajouter" className="btn-outline">Ajouter un logement</Link>
          </div>
          {actionError && <p role="alert" className="mt-4 font-semibold text-red-600">{actionError}</p>}

          {items.length === 0 ? (
            <div className="mt-6 rounded-xl2 bg-brand-50 p-8 text-ink">
              <p className="font-display text-2xl font-bold tracking-tight">La sélection est encore vide</p>
              <p className="mt-2 max-w-[56ch] text-lg">Ajoute un logement vu sur un autre site, ou choisis-en un ici et partage-le depuis tes favoris.</p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link href="/ajouter" className="btn-accent">Ajouter un logement</Link>
                <Link href="/#resultats" className="btn-outline">Voir les logements</Link>
              </div>
            </div>
          ) : (
            <>
              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl2 bg-brand-50 px-5 py-4 text-ink dark:bg-gray-800 dark:text-gray-100">
                <div className="flex items-center gap-3">
                  <span className="font-semibold" aria-live="polite">Loyer pour {count} colocataires</span>
                  <button type="button" aria-label="Un colocataire de moins" disabled={count <= 2} onClick={() => setPeople(count - 1)} className={STEP}>−</button>
                  <button type="button" aria-label="Un colocataire de plus" disabled={count >= MAX_PEOPLE} onClick={() => setPeople(count + 1)} className={STEP}>+</button>
                </div>
                <label className="flex items-center gap-3 font-semibold">
                  Trier
                  <select value={sort} onChange={(e) => setSort(e.target.value as SelectionSort)} className="min-h-[44px] rounded-full border-2 border-brand-200 bg-white px-4 text-ink">
                    {Object.entries(SELECTION_SORT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
              </div>

              <ul className="mt-6 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((f) => (
                  <li key={f.id} className="flex flex-col">
                    {!f.available && f.listing && <p role="status" className="badge badge-warning mb-2 self-start">Ce logement n'est plus disponible</p>}
                    {f.available && f.reserved && <p className="badge mb-2 self-start bg-brand-50 text-ink">{f.reserved}</p>}
                    {f.listing ? (
                      <ListingCard
                        listing={f.listing}
                        groupSize={count}
                        onToggleCompare={f.available ? toggleCompare : undefined}
                        isCompared={compared.includes(f.listingId)}
                      />
                    ) : (
                      <p className="rounded-xl2 bg-brand-50 p-6 text-ink">Cette annonce a été retirée du site.</p>
                    )}
                    <div className="mt-3 flex items-start gap-3 px-1">
                      <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-sm font-bold text-white">{initials(f.user)}</span>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">Proposé par {displayName(f.user)}</p>
                        {f.note && <p className="break-words text-ink-muted dark:text-gray-400">« {f.note} »</p>}
                        <button type="button" onClick={() => unshare(f.listingId)} className="min-h-[44px] text-ink-muted underline underline-offset-4 hover:text-ink dark:text-gray-400">Retirer du groupe</button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        {compared.length > 0 && (
          <div className="fixed inset-x-4 bottom-4 z-30 mx-auto flex max-w-xl flex-wrap items-center justify-between gap-3 rounded-xl2 bg-ink px-6 py-4 text-white shadow-search">
            <p role="status" className="font-semibold">{compared.length === 1 ? "Choisis un deuxième logement" : compared.length === MAX_COMPARED ? COMPARE_FULL : `${compared.length} logements choisis`}</p>
            {compared.length > 1 && <Link href={`/comparateur?ids=${compared.join(",")}&colocs=${count}`} className="btn-accent">Comparer</Link>}
          </div>
        )}
      </main>
    </>
  );
}
