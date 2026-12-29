import { ADS_ENABLED, type AdSlotName } from "@/lib/adSlots";

/** Place de chaque emplacement. Écrit ici : Tailwind ne lit pas les classes de `src/lib`. */
const SIZES: Record<AdSlotName, string> = {
  // Accueil, sous la recherche.
  "home-top": "mx-auto mt-10 h-[130px] w-[calc(100%-2rem)] max-w-3xl",
  // Accueil, à la place d'une carte dans la liste.
  "home-results": "h-full min-h-[300px]",
  // Page d'une annonce, sous le bloc du loyer. Ordinateur seulement.
  "listing-side": "mt-6 hidden h-[280px] lg:block"
};

/**
 * Emplacement publicitaire. Éteint, il n'ajoute rien à la page. Allumé, il garde
 * une hauteur fixe (la page ne bouge pas au chargement) et porte toujours la
 * mention « Publicité ». Aucune régie n'est branchée.
 */
export function AdSlot({ name }: { name: AdSlotName }) {
  if (!ADS_ENABLED) return null;
  return (
    <aside aria-label="Publicité" className={`overflow-hidden rounded-xl2 bg-brand-50 p-3 text-sm text-ink-muted ${SIZES[name]}`}>
      Publicité
    </aside>
  );
}
