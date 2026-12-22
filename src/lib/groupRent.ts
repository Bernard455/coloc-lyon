/**
 * Loyer par personne et comparaison de deux logements pour un groupe.
 */
import type { FourthRoomStatus } from "@/types/listing";

/** Part de chacun, arrondie à l'euro supérieur pour que le total soit toujours couvert. */
export function pricePerPersonEuros(totalRentCents: number, people: number): number {
  return Math.ceil(totalRentCents / (100 * Math.max(1, people)));
}

/** Plafond de loyer total (en centimes), ou undefined s'il n'y a pas de limite. */
export function maxTotalRentCents(
  people: number,
  maxPerPersonEuros?: number,
  maxTotalEuros?: number
): number | undefined {
  const limits: number[] = [];
  if (maxPerPersonEuros !== undefined) limits.push(maxPerPersonEuros * 100 * Math.max(1, people));
  if (maxTotalEuros !== undefined) limits.push(maxTotalEuros * 100);
  return limits.length > 0 ? Math.round(Math.min(...limits)) : undefined;
}

/** Nombre positif lu dans une adresse web ; undefined si absent ou invalide. */
export function parsePositiveNumber(value: string | null | undefined): number | undefined {
  if (!value) return undefined;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

/** Nombre de colocataires lu dans une adresse web (1 à 8), sinon la valeur de repli. */
export function parsePeople(value: string | null | undefined, fallback: number): number {
  const n = parsePositiveNumber(value);
  return n !== undefined && Number.isInteger(n) && n <= 8 ? n : Math.max(1, fallback);
}

/** Dit simplement si chacun aura sa chambre. */
export function roomVerdict(rooms: number, people: number, extraRoom: FourthRoomStatus): string {
  const missing = people - rooms;
  if (missing <= 0) return "Une chambre pour chacun";
  if (missing > 1) return `Il manque ${missing} chambres`;
  if (extraRoom === "COMPATIBLE") return "Une pièce peut servir de chambre en plus";
  if (extraRoom === "UNKNOWN") return "Il manque une chambre, à voir avec le propriétaire";
  return "Il manque une chambre";
}

export interface ComparableListing {
  title: string;
  pricePerPersonEuros: number;
  surfaceM2: number | null;
  numberOfRooms: number;
}

/** Résumé en une phrase et un détail de la différence entre deux logements. */
export function compareListings(first: ComparableListing, second: ComparableListing): { title: string; detail: string } {
  const [cheap, other] =
    first.pricePerPersonEuros <= second.pricePerPersonEuros ? [first, second] : [second, first];
  const gap = other.pricePerPersonEuros - cheap.pricePerPersonEuros;
  const title = gap === 0 ? "Même loyer pour chacun" : `« ${cheap.title} » coûte ${gap} € de moins chacun`;

  const facts: string[] = [];
  if (cheap.surfaceM2 !== null && other.surfaceM2 !== null) {
    const surface = Math.round(other.surfaceM2 - cheap.surfaceM2);
    facts.push(surface === 0 ? "la même surface" : `${Math.abs(surface)} m² de ${surface > 0 ? "plus" : "moins"}`);
  }
  const rooms = other.numberOfRooms - cheap.numberOfRooms;
  const count = Math.abs(rooms) === 1 ? "une chambre" : `${Math.abs(rooms)} chambres`;
  facts.push(rooms === 0 ? "autant de chambres" : `${count} de ${rooms > 0 ? "plus" : "moins"}`);
  return { title, detail: `« ${other.title} » a ${facts.join(" et ")}.` };
}
