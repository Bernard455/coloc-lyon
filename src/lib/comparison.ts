/** Choix des logements à comparer côte à côte et phrase de résumé. Logique pure. */
import { compareListings, type ComparableListing } from "@/lib/groupRent";

/** Au-delà, le tableau n'est plus lisible sur un téléphone. */
export const MAX_COMPARED = 4;

export const COMPARE_FULL = `${MAX_COMPARED} logements au maximum : retires-en un pour en choisir un autre`;

/** Ajoute ou retire un logement ; null si la sélection est déjà pleine. */
export function toggleCompared<T extends { id: string }>(selected: T[], item: T): T[] | null {
  if (selected.some((s) => s.id === item.id)) return selected.filter((s) => s.id !== item.id);
  return selected.length >= MAX_COMPARED ? null : [...selected, item];
}

/** Identifiants lus dans l'adresse du comparateur, sans doublon ni excès. */
export function readComparedIds(value: string | null): string[] {
  return Array.from(new Set((value ?? "").split(",").filter(Boolean))).slice(0, MAX_COMPARED);
}

/** Résumé des logements choisis ; null tant qu'il n'y en a pas deux. */
export function summarizeComparison(listings: ComparableListing[], people: number): { title: string; detail: string } | null {
  if (listings.length < 2) return null;
  if (listings.length === 2) return compareListings(listings[0], listings[1], people);

  const each = people === 1 ? "par mois" : "chacun";
  const sorted = listings.slice().sort((a, b) => a.pricePerPersonEuros - b.pricePerPersonEuros);
  const lowest = sorted[0].pricePerPersonEuros;
  const others = sorted.filter((l) => l.pricePerPersonEuros > lowest);
  const count = `${listings.length} logements choisis`;
  if (others.length === 0) return { title: count, detail: `Ils coûtent tous ${lowest} € ${each}.` };

  const smallest = others[0].pricePerPersonEuros - lowest;
  const biggest = others[others.length - 1].pricePerPersonEuros - lowest;
  const gap = smallest === biggest ? `${smallest} €` : `${smallest} à ${biggest} €`;
  const cheapest = sorted.length - others.length;
  return {
    title: cheapest === 1 ? `« ${sorted[0].title} » est le moins cher` : `${cheapest} logements sont les moins chers`,
    detail: `${count}. Le loyer le plus bas est de ${lowest} € ${each}, ${others.length === 1 ? "l'autre coûte" : "les autres coûtent"} ${gap} de plus.`
  };
}
