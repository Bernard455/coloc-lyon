"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { PhotoPicker, type PhotoSelection } from "@/components/PhotoPicker";
import { ShareToGroups } from "@/components/ShareToGroups";
import { isSamePhoto } from "@/lib/photoHash";
import { hashAddedPhoto, hashOnlinePhoto } from "@/lib/readPhoto";

export interface ExistingListingInfo {
  id: string;
  title: string;
  reason: "link" | "photo" | "similar";
  photos: string[];
}

interface Props {
  existing: ExistingListingInfo;
  sourceUrl: string;
  /** Formulaire complet déjà rempli, photos comprises ; absent si seul le lien est connu. */
  payload?: Record<string, unknown> | null;
  /** « C'est un autre logement » : envoi à la vérification de l'équipe. */
  onDifferent?: () => void;
}

/** Logement déjà sur le site : pas de deuxième annonce, mais ses photos nouvelles la complètent. */
export function ExistingListingPanel({ existing, sourceUrl, payload, onDifferent }: Props) {
  const [photos, setPhotos] = useState<PhotoSelection>({ kept: [], added: [] });
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const started = useRef(false);

  const send = useCallback(
    async (added: string[]) => {
      setState("busy");
      setMessage(null);
      try {
        const online = await Promise.all(existing.photos.map(hashOnlinePhoto));
        if (online.some((h) => h === null)) {
          setState("done");
          setMessage("Les photos de l'annonce n'ont pas pu être comparées aux tiennes, rien n'a été ajouté.");
          return;
        }
        const read = await Promise.all(added.map(async (data) => ({ data, hash: await hashAddedPhoto(data) })));
        const fresh = read.filter((p) => !online.some((h) => h !== null && isSamePhoto(h, p.hash)));
        let count = 0;
        if (fresh.length > 0) {
          const res = await fetch(`/api/listings/${encodeURIComponent(existing.id)}/photos`, {
            method: "POST",
            body: JSON.stringify({ ...payload, sourceUrl, newPhotos: fresh.map((p) => p.data), photoHashes: fresh.map((p) => p.hash) })
          });
          const data = await res.json().catch(() => null);
          if (!res.ok) throw new Error(data?.error);
          count = data.added;
        }
        setState("done");
        setMessage(
          count === 0
            ? "Aucune photo ajoutée : l'annonce les a déjà, ou elle est complète."
            : count === 1
              ? "Une photo était nouvelle, elle complète l'annonce. Merci !"
              : `${count} photos étaient nouvelles, elles complètent l'annonce. Merci !`
        );
      } catch (err) {
        setState("idle");
        setMessage((err instanceof Error && err.message) || "Les photos n'ont pas été ajoutées, réessaie.");
      }
    },
    [existing, payload, sourceUrl]
  );

  const filled = Array.isArray(payload?.newPhotos) ? (payload.newPhotos as string[]) : null;
  const certain = existing.reason === "link";

  // Même lien et photos déjà choisies : rien à demander de plus.
  useEffect(() => {
    if (!certain || !filled || started.current) return;
    started.current = true;
    send(filled);
  }, [certain, filled, send]);

  return (
    <div role="alert" className="mt-6 rounded-xl2 bg-ink p-6 text-white">
      <p className="text-lg font-bold">{certain ? "Ce logement est déjà sur le site" : "Ce logement ressemble beaucoup à une annonce du site"}</p>
      <p className="mt-1">« {existing.title} »</p>
      <p className="mt-1">Il n'y a qu'une annonce par logement. Tes photos peuvent la compléter si elles sont différentes.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Link href={`/listing/${existing.id}`} target="_blank" className="btn-outline">Voir l'annonce</Link>
        {!certain && filled && state !== "done" && (
          <>
            <button type="button" disabled={state === "busy"} onClick={() => send(filled)} className="btn-accent disabled:opacity-60">C'est le même, ajouter mes photos</button>
            {onDifferent && <button type="button" disabled={state === "busy"} onClick={onDifferent} className="btn-outline disabled:opacity-60">C'est un autre logement</button>}
          </>
        )}
      </div>
      {!filled && state !== "done" && (
        <div className="mt-5">
          <PhotoPicker value={photos} onChange={setPhotos} />
          {photos.added.length > 0 && (
            <button type="button" disabled={state === "busy"} onClick={() => send(photos.added)} className="btn-accent mt-4 disabled:opacity-60">Ajouter mes photos à l'annonce</button>
          )}
        </div>
      )}
      {state === "busy" && <p className="mt-4">Comparaison des photos…</p>}
      {message && <p className="mt-4 font-semibold">{message}</p>}
      <div className="mt-5 rounded-2xl bg-surface p-4 text-ink">
        <p className="mb-3 font-semibold">Partage-la à ton groupe :</p>
        <ShareToGroups listingId={existing.id} />
      </div>
    </div>
  );
}
