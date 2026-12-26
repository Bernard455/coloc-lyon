"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";
import { ListingForm, type ListingFormInitial } from "@/components/ListingForm";
import { SiteHeader } from "@/components/SiteHeader";
import type { PermissionResult } from "@/lib/listingPermissions";

type OwnListing = Omit<ListingFormInitial, "photos"> & { photos: { url: string }[] };

/** Modification d'une annonce par la personne qui l'a ajoutée. */
export default function EditMyListingPage(props: { params: Promise<{ id: string }> }) {
  const params = use(props.params);
  const router = useRouter();
  const [listing, setListing] = useState<OwnListing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const url = `/api/my-listings/${encodeURIComponent(params.id)}`;

  useEffect(() => {
    fetch(url)
      .then(async (r) => {
        const data = (await r.json().catch(() => null)) as { listing: OwnListing; edit: PermissionResult; error?: string } | null;
        if (!r.ok || !data) throw new Error(data?.error ?? "Annonce introuvable");
        if (!data.edit.allowed) throw new Error(data.edit.reason ?? "Modification impossible");
        setListing(data.listing);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Annonce introuvable"));
  }, [url]);

  async function save(payload: Record<string, unknown>): Promise<string | null> {
    const res = await fetch(url, { method: "PATCH", body: JSON.stringify(payload) });
    if (!res.ok) return (await res.json().catch(() => null))?.error ?? "Les modifications n'ont pas été enregistrées.";
    router.push("/mes-annonces");
    return null;
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 pb-16 pt-6 sm:px-6">
        <Link href="/mes-annonces" className="font-semibold text-brand-500 hover:underline">Retour à mes annonces</Link>
        <h1 className="title-display mb-6 mt-3 text-4xl">Modifier l'annonce</h1>
        {error && <p role="alert" className="text-red-600">{error}</p>}
        {!error && !listing && <p className="text-ink-muted">Chargement…</p>}
        {listing && (
          <ListingForm initial={{ ...listing, photos: listing.photos.map((p) => p.url) }} lockSourceUrl submitLabel="Enregistrer les modifications" onSubmit={save} />
        )}
      </main>
    </>
  );
}
