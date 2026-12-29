/**
 * Emplacements réservés à la publicité, éteints : rien n'est affiché, aucun
 * script ni cookie. Avant d'allumer (accord de Bernard obligatoire) : nom de
 * domaine, bandeau de consentement, pages légales à jour, offre Vercel qui
 * autorise un usage commercial. Voir HANDOFF.md, étapes 5 et 6.
 */
export const ADS_ENABLED: boolean = false;

/** Trois emplacements au maximum. Jamais ailleurs que sur l'accueil et la page d'une annonce. */
export const AD_SLOTS = ["home-top", "home-results", "listing-side"] as const;

export type AdSlotName = (typeof AD_SLOTS)[number];

/** Un emplacement toutes les 8 annonces : en neuvième case, il complète une ligne de 3. */
export const RESULTS_PER_AD = 8;

/** Vrai s'il y a un emplacement après l'annonce `index` (à partir de 0) ; jamais en fin de liste. */
export function hasAdAfter(index: number, total: number): boolean {
  return (index + 1) % RESULTS_PER_AD === 0 && index + 1 < total;
}
