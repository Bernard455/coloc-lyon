/**
 * Loyer par personne et comparaison de deux logements pour un groupe.
 */
import type { FourthRoomStatus, PropertyType } from "@/types/listing";

/** Part de chacun, arrondie à l'euro supérieur pour que le total soit toujours couvert. */
export function pricePerPersonEuros(totalRentCents: number, people: number): number {
  return Math.ceil(totalRentCents / (100 * Math.max(1, people)));
}

export interface SharedHome {
  propertyType: PropertyType;
  numberOfRooms: number;
}

/**
 * Nombre de personnes qui se partagent le loyer : une chambre seule ne se
 * partage pas, une colocation déjà formée se partage entre ses chambres, un
 * logement entier se partage entre les personnes du groupe.
 */
export function rentSharers(home: SharedHome, people: number): number {
  if (home.propertyType === "SINGLE_ROOM") return 1;
  if (home.propertyType === "EXISTING_ROOMMATE_SHARE") return Math.max(1, home.numberOfRooms);
  return Math.max(1, people);
}

/** Ce que chacun paie vraiment pour ce logement. */
export function personalRentEuros(home: SharedHome & { totalRent: number }, people: number): number {
  return pricePerPersonEuros(home.totalRent, rentSharers(home, people));
}

/** Respecte le loyer maximum par personne et le loyer total maximum ; absent = pas de limite. */
export function fitsBudget(
  home: SharedHome & { totalRent: number },
  people: number,
  maxPerPersonEuros?: number,
  maxTotalEuros?: number
): boolean {
  if (maxPerPersonEuros !== undefined && personalRentEuros(home, people) > maxPerPersonEuros) return false;
  return maxTotalEuros === undefined || home.totalRent <= maxTotalEuros * 100;
}

/** Surface pour chacun ; null si elle est inconnue ou si le logement ne se partage pas. */
export function surfacePerPerson(home: SharedHome & { surfaceM2: number | null }, people: number): number | null {
  const sharers = rentSharers(home, people);
  return home.surfaceM2 === null || sharers < 2 ? null : Math.round(home.surfaceM2 / sharers);
}

/** Texte à côté du loyer. Sans `people`, la taille du groupe n'est pas connue. */
export function rentCaption(home: SharedHome & { totalRentEuros: number }, people?: number): string {
  if (home.propertyType === "SINGLE_ROOM") return "par mois, pour la chambre";
  const total = `${home.totalRentEuros.toLocaleString("fr-FR")} € en tout`;
  if (people === undefined) return `par chambre, ${total}`;
  if (home.propertyType === "EXISTING_ROOMMATE_SHARE") return `par personne, ${total}`;
  return people === 1 ? "par mois" : `chacun, ${total}`;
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
export function roomVerdict(home: SharedHome & { fourthRoomStatus: FourthRoomStatus }, people: number): string {
  if (home.propertyType === "SINGLE_ROOM") return people > 1 ? "Une seule chambre à louer" : "Une chambre à louer";
  if (home.propertyType === "EXISTING_ROOMMATE_SHARE") return "Une colocation déjà formée";
  if (people === 1) return "Tout le logement pour toi";
  const extraRoom = home.fourthRoomStatus;
  const missing = people - home.numberOfRooms;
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
export function compareListings(first: ComparableListing, second: ComparableListing, people = 2): { title: string; detail: string } {
  const [cheap, other] =
    first.pricePerPersonEuros <= second.pricePerPersonEuros ? [first, second] : [second, first];
  const gap = other.pricePerPersonEuros - cheap.pricePerPersonEuros;
  const alone = people === 1;
  const title =
    gap === 0
      ? alone ? "Même loyer" : "Même loyer pour chacun"
      : `« ${cheap.title} » coûte ${gap} € de moins ${alone ? "par mois" : "chacun"}`;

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
