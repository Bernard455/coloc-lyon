"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { isOptimizable } from "@/lib/listingPhotos";

interface Photo {
  id: string;
  url: string;
}

const ROUND = "grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white text-ink transition hover:bg-brand-50";

function Arrow({ d }: { d: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6 fill-none stroke-current" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

/** Photos d'une annonce : à faire glisser sur téléphone, en mosaïque sur grand écran, et en plein écran au clic. */
export function ListingGallery({ photos, title }: { photos: Photo[]; title: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [shown, setShown] = useState<number | null>(null); // photo en plein écran
  const [slide, setSlide] = useState(0); // photo visible sur téléphone
  const count = photos.length;

  if (count === 0) {
    return <div className="grid h-52 place-items-center bg-brand-50 text-ink-muted sm:rounded-xl2 dark:bg-gray-800 dark:text-gray-400">Pas encore de photo</div>;
  }

  function open(index: number) {
    setShown(index);
    dialogRef.current?.showModal();
  }
  const move = (step: number) => setShown((i) => (i === null ? null : (i + step + count) % count));

  const photo = (index: number, className: string, sizes: string) => (
    <button
      key={photos[index].id}
      type="button"
      onClick={() => open(index)}
      aria-label={`Voir en grand la photo ${index + 1} sur ${count}`}
      className={`relative overflow-hidden bg-brand-50 -outline-offset-4 dark:bg-gray-800 ${className}`}
    >
      <Image src={photos[index].url} unoptimized={!isOptimizable(photos[index].url)} alt={`${title}, photo ${index + 1}`} fill sizes={sizes} className="object-cover" />
    </button>
  );

  return (
    <>
      <div className="relative sm:hidden">
        <div
          onScroll={(e) => setSlide(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
          className="flex h-[300px] snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {photos.map((_, i) => photo(i, "h-full w-full shrink-0 snap-center", "100vw"))}
        </div>
        {count > 1 && <p className="pointer-events-none absolute bottom-4 right-4 rounded-full bg-ink px-3.5 py-1.5 text-sm font-semibold text-white">{slide + 1} sur {count}</p>}
      </div>

      <div className={`relative hidden h-[440px] gap-2.5 overflow-hidden rounded-xl2 sm:grid ${count === 1 ? "" : count === 2 ? "grid-cols-2" : "grid-cols-3 grid-rows-2"}`}>
        {photo(0, count > 2 ? "col-span-2 row-span-2" : "", "(max-width: 1152px) 100vw, 1104px")}
        {count > 1 && photo(1, "", "(max-width: 1152px) 50vw, 552px")}
        {count > 2 && photo(2, "", "(max-width: 1152px) 33vw, 368px")}
        {count > 3 && (
          <button type="button" onClick={() => open(0)} className="absolute bottom-4 right-4 min-h-[44px] rounded-full bg-white px-5 font-semibold text-ink shadow-card transition hover:bg-brand-50">
            Voir les {count} photos
          </button>
        )}
      </div>

      <dialog
        ref={dialogRef}
        aria-label={`Photos : ${title}`}
        onClose={() => setShown(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") move(1);
          if (e.key === "ArrowLeft") move(-1);
        }}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-ink p-0 text-white"
      >
        {shown !== null && (
          <div className="flex h-full flex-col gap-3 p-4">
            <div className="flex items-center justify-between">
              <p role="status" className="font-semibold">Photo {shown + 1} sur {count}</p>
              <button type="button" autoFocus onClick={() => dialogRef.current?.close()} aria-label="Fermer les photos" className={ROUND}><Arrow d="M6 6l12 12M18 6L6 18" /></button>
            </div>
            <div className="relative min-h-0 flex-1">
              {/* Fichier d'origine : une seule taille à charger, sans passer par l'optimiseur. */}
              <Image key={photos[shown].id} src={photos[shown].url} unoptimized alt={`${title}, photo ${shown + 1}`} fill className="object-contain" />
            </div>
            {count > 1 && (
              <div className="flex justify-center gap-4">
                <button type="button" onClick={() => move(-1)} aria-label="Photo précédente" className={ROUND}><Arrow d="M15 5l-7 7 7 7" /></button>
                <button type="button" onClick={() => move(1)} aria-label="Photo suivante" className={ROUND}><Arrow d="M9 5l7 7-7 7" /></button>
              </div>
            )}
          </div>
        )}
      </dialog>
    </>
  );
}
