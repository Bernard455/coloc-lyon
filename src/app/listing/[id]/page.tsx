import { getPopularityInfo } from "@/lib/popularity";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { jsonForScript } from "@/lib/safeJson";
import { FavoriteButton } from "@/components/FavoriteButton";
import { ListingGallery } from "@/components/ListingGallery";
import { SiteHeader } from "@/components/SiteHeader";
import { TransitCredit, TransitLines } from "@/components/TransitLines";
import { nearbyTransit } from "@/lib/transitAreas";
import { OriginalListingLink } from "@/components/OriginalListingLink";
import { ShareListingButton } from "@/components/ShareListingButton";
import { ReportListingButton } from "@/components/ReportListingButton";
import type { Metadata } from "next";
import { amenityFlagsFromListing } from "@/lib/amenities";
import { parsePeople, parsePositiveNumber, personalRentEuros } from "@/lib/groupRent";
import { listingFacts, rentLines } from "@/lib/listingFacts";
import { getCurrentActor, isCurrentUserStaff } from "@/lib/adminAuth";
import { freshnessNotice } from "@/lib/listingFreshness";
import { siteOf } from "@/lib/siteLearning";
import { isListingPublic, visibilityNotice } from "@/lib/listingVisibility";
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

const SECTION_TITLE = "title-display mb-4 text-2xl";

export default async function ListingDetailPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ colocs?: string | string[] }>;
}) {
  const [params, searchParams] = await Promise.all([props.params, props.searchParams]);
  const listing = await getListing(params.id);
  if (!listing) notFound();
  const statusNotice = listingStatusNotice(listing.status) ?? visibilityNotice(listing) ?? freshnessNotice(listing.freshness);
  const [isStaff, actor] = await Promise.all([isCurrentUserStaff(), getCurrentActor()]);
  const isFavorite = actor?.userId
    ? (await prisma.favorite.findFirst({ where: { userId: actor.userId, listingId: listing.id, groupId: null }, select: { id: true } })) !== null
    : false;

  // Taille du groupe transmise par la recherche ; sinon une personne par chambre.
  const colocs = typeof searchParams.colocs === "string" ? searchParams.colocs : null;
  const people = parsePeople(colocs, listing.numberOfRooms);
  const pricePerPerson = personalRentEuros(listing, people);
  const rent = rentLines(listing, people);
  const popularity = getPopularityInfo(listing._count?.favorites ?? 0);
  const transit = nearbyTransit(listing);
  const facts = listingFacts(listing, amenityFlagsFromListing(listing), parsePositiveNumber(colocs) ? people : null);
  const site = siteOf(listing.sourceUrl);
  const place = [listing.neighborhood, listing.city].filter(Boolean).join(", ");
  const contacts = [
    listing.contactPhone && { href: `tel:${listing.contactPhone}`, label: `Appeler le ${listing.contactPhone}` },
    listing.contactWhatsapp && { href: `https://wa.me/${listing.contactWhatsapp}`, label: "Écrire sur WhatsApp" },
    listing.contactEmail && { href: `mailto:${listing.contactEmail}`, label: "Écrire un email" },
    listing.contactFormUrl && { href: listing.contactFormUrl, label: "Formulaire de contact" }
  ].filter((c): c is { href: string; label: string } => Boolean(c));
  const hasContact = contacts.length > 0 || Boolean(listing.agencyName || listing.contactName || listing.openingHours);
  const published = listing.externalPublishedAt ? `Publiée le ${listing.externalPublishedAt.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}` : "Trouvée";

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
      <SiteHeader />
      <main className="mx-auto max-w-6xl pb-10 sm:px-6 sm:pb-16">
        <div className="flex flex-wrap items-center justify-between gap-x-4 px-5 pb-2 sm:px-0">
          <Link href="/" className="inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-brand-600 hover:underline dark:text-brand-300">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
            Retour aux résultats
          </Link>
          {isStaff && <Link href={`/admin/annonces/${listing.id}`} className="btn-outline">Gérer cette annonce</Link>}
        </div>

        {statusNotice && (
          <p role="status" className="badge-warning mx-5 mb-4 rounded-xl2 p-4 font-semibold sm:mx-0">{statusNotice}</p>
        )}

        <ListingGallery photos={listing.photos.map(({ id, url }) => ({ id, url }))} title={listing.title} />

        <div className="mt-6 grid grid-cols-1 gap-x-14 px-5 sm:mt-8 sm:px-0 lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_1fr]">
          <div>
            {(popularity || listing.isSuspicious) && (
              <p className="mb-3 flex flex-wrap gap-2">
                {listing.isSuspicious && <span className="badge badge-danger text-sm">Annonce à vérifier</span>}
                {popularity && <span className="badge bg-brand-50 text-sm text-ink">{popularity.label}</span>}
              </p>
            )}
            <h1 className="title-display text-balance break-words text-3xl leading-[1.08] sm:text-[42px]">{listing.title}</h1>
            <p className="mt-2.5 text-lg text-ink-muted dark:text-gray-400">
              {place}
              {listing.address.trim() !== listing.city && <span className="block text-base">{listing.address}</span>}
            </p>
          </div>

          {/* Sur téléphone, ce bloc suit le titre et le bouton orange est dans la barre du bas. */}
          <aside className="mt-5 lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:self-start lg:rounded-xl2 lg:border-2 lg:border-brand-200 lg:p-7 lg:shadow-search dark:lg:border-gray-700">
            <p className="font-display text-[52px] font-bold leading-none tracking-tight text-brand-500 dark:text-brand-300">{pricePerPerson.toLocaleString("fr-FR")} €</p>
            <p className="mt-1.5 text-lg font-semibold">{rent.caption}</p>
            <p className="mt-0.5 text-ink-muted dark:text-gray-400">{rent.detail}</p>

            <div className="mt-6 hidden lg:block">
              <OriginalListingLink sourceUrl={listing.sourceUrl} title={listing.title} className="btn-accent min-h-[56px] w-full whitespace-nowrap px-3">
                Voir l'annonce originale
              </OriginalListingLink>
              {site && <p className="mt-2 text-center text-ink-muted dark:text-gray-400">sur {site}</p>}
            </div>

            {listing.status === "ACTIVE" && (
              <div className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-1">
                <ShareListingButton listingId={listing.id} title={listing.title} className="btn-outline min-h-[48px] rounded-2xl px-2" />
                <FavoriteButton listingId={listing.id} initialFavorite={isFavorite} />
              </div>
            )}

            {hasContact && (
              <div className="mt-5 border-t-2 border-brand-200 pt-4 dark:border-gray-700">
                {listing.agencyName && <p><span className="text-ink-muted dark:text-gray-400">Agence :</span> {listing.agencyName}</p>}
                {listing.contactName && <p><span className="text-ink-muted dark:text-gray-400">Contact :</span> {listing.contactName}</p>}
                {listing.openingHours && <p><span className="text-ink-muted dark:text-gray-400">Horaires :</span> {listing.openingHours}</p>}
                <ul>
                  {contacts.map((c) => (
                    <li key={c.href}>
                      <a href={c.href} {...(c.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="inline-flex min-h-[44px] items-center break-all font-semibold underline underline-offset-4">{c.label}</a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>

          <div className="space-y-10 lg:col-start-1">
            <ul className="mt-6 grid grid-cols-[repeat(auto-fit,minmax(115px,1fr))] gap-x-4 gap-y-5 border-y-2 border-brand-200 py-5 dark:border-gray-700">
              {facts.main.map((f) => (
                <li key={f.value}>
                  <strong className="block text-lg leading-snug">{f.value}</strong>
                  {f.detail && <span className="text-ink-muted dark:text-gray-400">{f.detail}</span>}
                </li>
              ))}
            </ul>

            {listing.numberOfRooms === 3 && listing.propertyType !== "SINGLE_ROOM" && people > 1 && (
              <div className="rounded-xl2 bg-brand-50 p-5 dark:bg-gray-800">
                <p className="font-bold">{listing.fourthRoomStatus === "COMPATIBLE" ? "Possible à 4 colocataires" : "À 4 colocataires : à vérifier auprès du propriétaire"}</p>
                {listing.fourthRoomNote && <p className="mt-1">{listing.fourthRoomNote}</p>}
              </div>
            )}

            <section>
              <h2 className={SECTION_TITLE}>Transports en commun</h2>
              <TransitLines transit={transit} wide />
              <TransitCredit transits={[transit]} />
            </section>

            <section>
              <h2 className={SECTION_TITLE}>Équipements</h2>
              {facts.present.length > 0 && (
                <ul className="mb-3.5 flex flex-wrap gap-2.5">
                  {facts.present.map((label) => (
                    <li key={label} className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-brand-50 px-4 font-semibold dark:bg-gray-800">
                      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-brand-500 dark:stroke-brand-300" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                      {label}
                    </li>
                  ))}
                </ul>
              )}
              {facts.absent.length > 0 && <p className="text-ink-muted dark:text-gray-400">Non, d'après l'annonce : {facts.absent.join(", ")}.</p>}
              {facts.unknown.length > 0 && <p className="text-ink-muted dark:text-gray-400">À demander au propriétaire : {facts.unknown.join(", ")}.</p>}
            </section>

            <section>
              <h2 className={SECTION_TITLE}>Description</h2>
              <p className="max-w-[66ch] whitespace-pre-line break-words text-[17px] leading-relaxed">{listing.description}</p>
              <p className="mt-6 text-ink-muted dark:text-gray-400">{published}{site ? ` sur ${site}` : ""}</p>
              {listing.status === "ACTIVE" && <ReportListingButton listingId={listing.id} />}
            </section>
          </div>
        </div>
      </main>

      {/* « sticky » plutôt que « fixed » : la barre s'arrête avant le pied de page. */}
      <div className="sticky bottom-0 z-20 flex items-center gap-4 border-t-2 border-brand-200 bg-white px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 lg:hidden dark:border-gray-700 dark:bg-surface-dark">
        <p className="whitespace-nowrap leading-tight">
          <strong className="block text-xl text-brand-500 dark:text-brand-300">{pricePerPerson.toLocaleString("fr-FR")} €</strong>
          <span className="text-sm text-ink-muted dark:text-gray-400">{rent.caption.startsWith("chacun") ? "chacun" : "par mois"}</span>
        </p>
        <OriginalListingLink sourceUrl={listing.sourceUrl} title={listing.title} className="btn-accent min-h-[56px] flex-1 whitespace-nowrap px-3">
          Voir l'annonce
        </OriginalListingLink>
      </div>
    </>
  );
}
