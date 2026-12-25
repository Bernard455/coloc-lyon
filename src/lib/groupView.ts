/** Affichage d'un groupe : noms, invitation et tri de la sélection. Logique pure. */
import type { ListingDTO } from "@/types/listing";

export interface PersonName {
  name: string | null;
  email: string;
}

/** Nom affichable sans jamais montrer l'adresse email complète. */
export function displayName(person: PersonName): string {
  return person.name?.trim() || person.email.split("@")[0];
}

/** Garde seulement le début de l'adresse, utile quand la personne n'a pas de nom. */
export function hideEmail<T extends { email: string }>(person: T): T {
  return { ...person, email: person.email.split("@")[0] };
}

export function initials(person: PersonName): string {
  const words = displayName(person).split(/[\s._-]+/).filter(Boolean);
  return ((words[0]?.[0] ?? "?") + (words.length > 1 ? words[words.length - 1][0] : "")).toUpperCase();
}

export function inviteLink(origin: string, code: string): string {
  return `${origin}/groupes?code=${encodeURIComponent(code)}`;
}

/** Accepte le code seul ou le lien d'invitation complet. */
export function readInviteCode(value: string): string {
  const text = value.trim();
  try {
    return new URL(text).searchParams.get("code")?.trim() || text;
  } catch {
    return text;
  }
}

export type SelectionSort = "recent" | "price" | "surface";

export const SELECTION_SORT_LABELS: Record<SelectionSort, string> = {
  recent: "Derniers ajouts",
  price: "Loyer le plus bas",
  surface: "Plus grande surface"
};

export interface SelectionItem {
  listing: Pick<ListingDTO, "pricePerPersonEuros" | "surfaceM2"> | null;
  available: boolean;
}

/** Trie sans modifier la liste ; les logements indisponibles passent toujours à la fin. */
export function sortSelection<T extends SelectionItem>(items: T[], sort: SelectionSort): T[] {
  const usable = (i: T) => (i.listing && i.available ? 0 : 1);
  return items.slice().sort((a, b) => {
    const order = usable(a) - usable(b);
    if (order !== 0 || sort === "recent" || !a.listing || !b.listing) return order;
    return sort === "price"
      ? a.listing.pricePerPersonEuros - b.listing.pricePerPersonEuros
      : (b.listing.surfaceM2 ?? 0) - (a.listing.surfaceM2 ?? 0);
  });
}
