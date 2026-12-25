import Image from "next/image";
import Link from "next/link";
import { ShareListingButton } from "./ShareListingButton";
import type { ListingDTO } from "@/types/listing";
import { getPresentAmenities } from "@/lib/amenities";
import { isOptimizable } from "@/lib/listingPhotos";
import { rentCaption, roomVerdict, surfacePerPerson } from "@/lib/groupRent";

const PROPERTY_TYPE_LABELS: Record<ListingDTO["propertyType"], string> = {
  APARTMENT: "Appartement",
  HOUSE: "Maison",
  EXISTING_ROOMMATE_SHARE: "Colocation constituée",
  SINGLE_ROOM: "Chambre individuelle"
};

/**
 * Carte d'annonce. Sans `groupSize` (favoris, groupes), le loyer affiché est
 * celui par chambre, car la taille du groupe n'est pas connue. `groupSize` 1 = cherche seul.
 */
export function ListingCard({
  listing,
  onToggleFavorite,
  isFavorite = false,
  groupSize,
  onToggleCompare,
  isCompared = false,
  canShare = false
}: {
  listing: ListingDTO;
  onToggleFavorite?: (id: string) => void;
  isFavorite?: boolean;
  groupSize?: number;
  onToggleCompare?: (id: string) => void;
  isCompared?: boolean;
  canShare?: boolean;
}) {
  const href = groupSize ? `/listing/${listing.id}?colocs=${groupSize}` : `/listing/${listing.id}`;
  const surfaceEach = groupSize ? surfacePerPerson(listing, groupSize) : null;
  const facts = [
    PROPERTY_TYPE_LABELS[listing.propertyType],
    listing.surfaceM2 ? `${listing.surfaceM2} m²` : null,
    // Pour une chambre à louer, ce nombre décrit le logement autour, pas ce qu'on loue.
    listing.propertyType !== "SINGLE_ROOM"
      ? `${listing.numberOfRooms} chambre${listing.numberOfRooms > 1 ? "s" : ""}`
      : listing.numberOfRooms > 1 ? `logement de ${listing.numberOfRooms} chambres` : null,
    listing.numberOfBathrooms ? `${listing.numberOfBathrooms} SdB` : null,
    listing.dpeRating ? `DPE ${listing.dpeRating}` : null,
    listing.distanceMetroM !== null && listing.distanceMetroM !== undefined ? `métro à ${listing.distanceMetroM} m` : null,
    ...getPresentAmenities(listing.amenities).map((a) => a.label.toLowerCase())
  ].filter(Boolean);

  return (
    <article
      className={`group relative flex animate-rise flex-col rounded-xl2 bg-white ring-1 transition duration-300 focus-within:z-10 hover:z-10 hover:shadow-search motion-safe:hover:-translate-y-1.5 dark:bg-gray-900 ${
        isCompared ? "ring-[3px] ring-accent" : "ring-brand-200 dark:ring-gray-700"
      }`}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-t-xl2 bg-brand-50 dark:bg-gray-800">
        <Link href={href} tabIndex={-1} aria-hidden="true" className="absolute inset-0">
          {listing.mainPhotoUrl ? (
            <Image
              src={listing.mainPhotoUrl}
              unoptimized={!isOptimizable(listing.mainPhotoUrl)}
              alt=""
              fill
              className="object-cover transition duration-500 motion-safe:group-hover:scale-105"
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            />
          ) : (
            <span className="flex h-full items-center justify-center text-ink-muted">Pas encore de photo</span>
          )}
        </Link>

        <div className="pointer-events-none absolute left-3 top-3 flex max-w-[70%] flex-wrap gap-1.5">
          {listing.isSuspicious && <span className="badge badge-danger">Annonce à vérifier</span>}
          {listing.popularity && (
            <span className="badge bg-white text-ink">{listing.popularity.label}</span>
          )}
        </div>

        {onToggleFavorite && (
          <button
            type="button"
            onClick={() => onToggleFavorite(listing.id)}
            aria-pressed={isFavorite}
            aria-label={`${isFavorite ? "Retirer des favoris" : "Ajouter aux favoris"} : ${listing.title}`}
            className="absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full bg-white transition motion-safe:hover:scale-110"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className={`h-[22px] w-[22px] stroke-ink ${isFavorite ? "fill-accent" : "fill-none"}`} strokeWidth="2" strokeLinejoin="round">
              <path d="M12 20.5S3.5 15.4 3.5 9.3A4.7 4.7 0 0 1 12 6.6a4.7 4.7 0 0 1 8.5 2.7c0 6.1-8.5 11.2-8.5 11.2z" />
            </svg>
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <Link href={href} className="block rounded-lg">
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-display text-[32px] font-bold leading-tight tracking-tight text-brand-500 dark:text-brand-300">
              {listing.pricePerPersonEuros.toLocaleString("fr-FR")} €
            </span>
            <span className="text-ink-muted dark:text-gray-400">
              {rentCaption(listing, groupSize)}
            </span>
          </p>
          <h3 className="mt-1.5 line-clamp-2 text-lg font-bold leading-snug">{listing.title}</h3>
          <p className="mt-1 text-ink-muted dark:text-gray-400">
            {listing.neighborhood ? `${listing.neighborhood}, ` : ""}
            {listing.city}
          </p>
          <p className="mt-1 text-ink-muted dark:text-gray-400">{facts.join(", ")}</p>
        </Link>

        <div className="mb-4 mt-3 flex items-center justify-between gap-3">
          <p className="font-semibold">
            {groupSize ? roomVerdict(listing, groupSize) : ""}
          </p>
          {surfaceEach !== null && <p className="shrink-0 text-ink-muted dark:text-gray-400">{surfaceEach} m² chacun</p>}
        </div>

        {onToggleCompare && (
          <button
            type="button"
            aria-pressed={isCompared}
            aria-label={`Comparer : ${listing.title}`}
            onClick={() => onToggleCompare(listing.id)}
            className={`mt-auto min-h-[48px] rounded-2xl border-2 border-brand-500 font-bold transition ${
              isCompared ? "bg-brand-500 text-white" : "bg-white text-brand-500 hover:bg-brand-50"
            }`}
          >
            {isCompared ? "Choisi" : "Comparer"}
          </button>
        )}
        {canShare && (
          <ShareListingButton
            listingId={listing.id}
            title={listing.title}
            className="mt-2 min-h-[48px] rounded-2xl bg-brand-50 font-bold text-ink transition hover:bg-brand-200"
          />
        )}
      </div>
    </article>
  );
}
