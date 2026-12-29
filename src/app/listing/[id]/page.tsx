import { getPopularityInfo } from "@/lib/popularity";
import Image from "next/image";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { jsonForScript } from "@/lib/safeJson";
import { TransitCredit, TransitLines } from "@/components/TransitLines";
import { nearbyTransit } from "@/lib/transitAreas";
import { OriginalListingLink } from "@/components/OriginalListingLink";
import { ShareListingButton } from "@/components/ShareListingButton";
import { ReportListingButton } from "@/components/ReportListingButton";
import type { Metadata } from "next";
import { AMENITIES, amenityFlagsFromListing } from "@/lib/amenities";
import { parsePeople, personalRentEuros, rentSharers, surfacePerPerson } from "@/lib/groupRent";
import { getCurrentActor, isCurrentUserStaff } from "@/lib/adminAuth";
import { freshnessNotice } from "@/lib/listingFreshness";
import { siteOf } from "@/lib/siteLearning";
import { isListingPublic, visibilityNotice } from "@/lib/listingVisibility";
import { isOptimizable } from "@/lib/listingPhotos";
import { isListingIndexable, listingPageAccess, listingStatusNotice } from "@/lib/listingPermissions";

// Lit la base et la session à chaque requête (visibilité selon la personne connectée).
export const dynamic = "force-dynamic";

/**
 * Renvoie l'annonce seulement si la personne connectée a le droit de la
 * voir (voir listingPageAccess) ; null sinon, pour ne rien divulguer.
 */
async function getListing(id: string) {
  const listing = await prisma.listing.findUnique({
    where: { id },
    include: {
      photos: { orderBy: { position: "asc" } },
      _count: { select: { favorites: true } }
    }
  });
  if (!listing) return null;
  const actor = await getCurrentActor();
  // Les annonces antérieures à la phase 1 n'ont pas de propriétaire (createdById nul) : équipe seulement.
  const access = listingPageAccess(actor, listing);
  return access === "notFound" ? null : listing;
}

export async function generateMetadata(props: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const params = await props.params;
  const listing = await getListing(params.id);
  if (!listing) return { title: "Annonce introuvable", robots: { index: false } };
  return {
    title: listing.title,
    description: listing.description.slice(0, 155),
    openGraph: { images: listing.mainPhotoUrl ? [listing.mainPhotoUrl] : [] },
    robots: isListingIndexable(listing.status) && isListingPublic(listing) ? undefined : { index: false, follow: false }
  };
}

export default async function ListingDetailPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ colocs?: string | string[] }>;
}) {
  const [params, searchParams] = await Promise.all([props.params, props.searchParams]);
  const listing = await getListing(params.id);
  if (!listing) notFound();
  const statusNotice = listingStatusNotice(listing.status) ?? visibilityNotice(listing) ?? freshnessNotice(listing.freshness);
  const isStaff = await isCurrentUserStaff();

  // Taille du groupe transmise par la recherche ; sinon une personne par chambre.
  const colocs = typeof searchParams.colocs === "string" ? searchParams.colocs : null;
  const people = parsePeople(colocs, listing.numberOfRooms);
  const pricePerPerson = personalRentEuros(listing, people);
  const sharers = rentSharers(listing, people);
  const surfaceEach = surfacePerPerson(listing, people);
  const popularity = getPopularityInfo(listing._count?.favorites ?? 0);
  const transit = nearbyTransit(listing);
  const amenityFlags = amenityFlagsFromListing(listing);
  const site = siteOf(listing.sourceUrl);
  const originalLink = (
    <>
      <OriginalListingLink sourceUrl={listing.sourceUrl} title={listing.title} className="btn-accent w-full text-base">
        Voir l'annonce originale
      </OriginalListingLink>
      {site && <p className="mt-1.5 text-center text-sm text-ink-muted dark:text-gray-400">sur {site}</p>}
    </>
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Residence",
    name: listing.title,
    description: listing.description,
    address: {
      "@type": "PostalAddress",
      streetAddress: listing.address,
      addressLocality: listing.city,
      postalCode: listing.postalCode,
      addressCountry: "FR"
    },
    geo: { "@type": "GeoCoordinates", latitude: listing.latitude, longitude: listing.longitude },
    numberOfRooms: listing.numberOfRooms,
    floorSize: listing.surfaceM2 ? { "@type": "QuantitativeValue", value: listing.surfaceM2, unitCode: "MTK" } : undefined,
    image: listing.mainPhotoUrl,
    offers: {
      "@type": "Offer",
      price: listing.totalRent / 100,
      priceCurrency: "EUR",
      availability: listing.status === "ACTIVE" ? "https://schema.org/InStock" : "https://schema.org/OutOfStock"
    }
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(jsonLd) }} />
    <main className="mx-auto max-w-5xl px-4 py-8">
      <a href="/" className="mb-4 inline-block text-sm text-brand-600 hover:underline">
        ← Retour aux résultats
      </a>

      {isStaff && (
        <p className="mb-4">
          <a href={`/admin/annonces/${listing.id}`} className="btn-secondary text-sm">
            ⚙️ Gérer cette annonce
          </a>
        </p>
      )}

      {statusNotice && (
        <div role="status" className="badge-warning mb-6 rounded-xl2 p-4 text-sm font-medium">
          ⚠️ {statusNotice}
        </div>
      )}

      <div className="mb-6 grid grid-cols-2 gap-2 overflow-hidden rounded-xl2 sm:grid-cols-4">
        {(listing.photos.length ? listing.photos : [{ url: "", id: "placeholder" }]).map((photo, i) => (
          <div key={photo.id} className={`relative aspect-square bg-gray-100 dark:bg-gray-800 ${i === 0 ? "col-span-2 row-span-2 sm:col-span-2" : ""}`}>
            {photo.url && <Image src={photo.url} unoptimized={!isOptimizable(photo.url)} alt={listing.title} fill className="object-cover" />}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_320px]">
        <div>
          <div className="mb-2 flex items-start justify-between gap-4">
            <h1 className="text-2xl font-bold">{listing.title}</h1>
            <div className="flex flex-col items-end gap-1.5">
              {popularity && (
                <span className="badge bg-white/90 text-gray-800" title={popularity.label}>
                  {popularity.emoji} {popularity.label}
                </span>
              )}
            </div>
          </div>
          <p className="mb-4 text-gray-500 dark:text-gray-400">
            {listing.neighborhood ? `${listing.neighborhood}, ` : ""}
            {listing.city} — {listing.address}
          </p>

          {/* Sur téléphone, le bloc du loyer est tout en bas : le bouton est répété ici. */}
          <div className="mb-6 lg:hidden">{originalLink}</div>

          {listing.numberOfRooms === 3 && listing.propertyType !== "SINGLE_ROOM" && people > 1 && (
            <div className={`mb-4 rounded-xl2 p-4 text-sm ${listing.fourthRoomStatus === "COMPATIBLE" ? "badge-success" : "badge-warning"}`}>
              {listing.fourthRoomStatus === "COMPATIBLE" ? `✅ Compatible ${listing.numberOfRooms + 1} colocataires` : "❓ À vérifier auprès du propriétaire"}
              {listing.fourthRoomNote && <p className="mt-1 font-normal">{listing.fourthRoomNote}</p>}
            </div>
          )}

          <div className="mb-6 grid grid-cols-2 gap-4 rounded-xl2 border border-gray-100 p-4 text-sm dark:border-gray-800 sm:grid-cols-3">
            <div><p className="text-gray-400">Surface</p><p className="font-medium">{listing.surfaceM2 === null ? "—" : `${listing.surfaceM2} m²`}{surfaceEach !== null && `, soit ${surfaceEach} m² chacun`}</p></div>
            <div><p className="text-gray-400">Chambres</p><p className="font-medium">{listing.numberOfRooms}</p></div>
            <div><p className="text-gray-400">Salles de bain</p><p className="font-medium">{listing.numberOfBathrooms ?? "—"}</p></div>
            <div><p className="text-gray-400">Étage</p><p className="font-medium">{listing.floor ?? "—"}</p></div>
            <div><p className="text-gray-400">Meublé</p><p className="font-medium">{listing.furnished ? "Oui" : "Non"}</p></div>
            <div><p className="text-gray-400">DPE</p><p className="font-medium">{listing.dpeRating ?? "—"}</p></div>
          </div>

          <h2 className="mb-2 font-semibold">Équipements</h2>
          <ul className="mb-6 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
            {AMENITIES.map((a) => {
              const value = amenityFlags[a.key];
              return (
                <li key={a.key} className={value === true ? "" : "text-gray-400"}>
                  {value === true ? "✅" : value === false ? "❌" : "❔"} {a.icon} {a.label}
                  {value === null && " (non renseigné)"}
                </li>
              );
            })}
          </ul>

          <h2 className="mb-2 font-semibold">Transports en commun</h2>
          <div className="mb-6 text-sm">
            <TransitLines transit={transit} />
            <TransitCredit transits={[transit]} />
          </div>

          <h2 className="mb-2 font-semibold">Description</h2>
          <p className="mb-6 whitespace-pre-line text-sm leading-relaxed text-gray-700 dark:text-gray-300">{listing.description}</p>

          <p className="text-xs text-gray-400">
            Source : {site ?? "inconnue"} · {listing.externalPublishedAt ? `Publiée le ${new Date(listing.externalPublishedAt).toLocaleDateString("fr-FR")}` : "Date de publication inconnue"}
          </p>
          {listing.status === "ACTIVE" && <ReportListingButton listingId={listing.id} />}
        </div>

        <aside className="h-fit space-y-4 rounded-xl2 border border-gray-100 p-5 dark:border-gray-800">
          <div>
            <p className="text-2xl font-bold">{(listing.totalRent / 100).toLocaleString("fr-FR")} € /mois</p>
            <p className="text-sm text-gray-500">{listing.propertyType === "SINGLE_ROOM" ? "Loyer de la chambre · " : sharers > 1 ? `${pricePerPerson.toLocaleString("fr-FR")} € par personne à ${sharers} · ` : ""}{listing.chargesIncluded ? "charges comprises" : "charges non comprises"}</p>
          </div>

          <div className="space-y-2 text-sm">
            {listing.agencyName && <p><span className="text-gray-400">Agence :</span> {listing.agencyName}</p>}
            {listing.contactName && <p><span className="text-gray-400">Contact :</span> {listing.contactName}</p>}
            {listing.openingHours && <p><span className="text-gray-400">Horaires :</span> {listing.openingHours}</p>}
          </div>

          <div className="flex flex-col gap-2">
            <div className="mb-1">{originalLink}</div>
            {listing.status === "ACTIVE" && <ShareListingButton listingId={listing.id} title={listing.title} className="btn-outline" />}
            {listing.contactPhone && (
              <a href={`tel:${listing.contactPhone}`} className="btn-primary">📞 Contacter — {listing.contactPhone}</a>
            )}
            {listing.contactWhatsapp && (
              <a href={`https://wa.me/${listing.contactWhatsapp}`} target="_blank" rel="noopener noreferrer" className="btn-secondary">💬 WhatsApp</a>
            )}
            {listing.contactEmail && (
              <a href={`mailto:${listing.contactEmail}`} className="btn-secondary">✉️ Email</a>
            )}
            {listing.contactFormUrl && (
              <a href={listing.contactFormUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary">📝 Formulaire de contact</a>
            )}
          </div>
        </aside>
      </div>
    </main>
    </>
  );
}
