import { OriginalListingLink } from "@/components/OriginalListingLink";

const LINK = "inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-brand-600 underline underline-offset-4";

/** Accès à l'annonce depuis les listes de l'équipe, dans un nouvel onglet pour ne pas perdre sa place. */
export function AdminListingLinks({ listing }: { listing: { id: string; title: string; sourceUrl: string } }) {
  return (
    <p className="flex flex-wrap gap-x-5">
      <a href={`/listing/${encodeURIComponent(listing.id)}`} target="_blank" aria-label={`Voir sur Comparo : ${listing.title} (nouvel onglet)`} className={LINK}>Voir sur Comparo</a>
      <OriginalListingLink sourceUrl={listing.sourceUrl} title={listing.title} className={LINK}>Annonce originale</OriginalListingLink>
    </p>
  );
}
