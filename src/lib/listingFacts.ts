/** Ce que l'on sait, et ne sait pas, d'un logement : textes de la page d'une annonce. Logique pure. */
import { AMENITIES, type AmenityFlags } from "@/lib/amenities";
import { rentSharers, roomVerdict, surfacePerPerson, type SharedHome } from "@/lib/groupRent";
import type { FourthRoomStatus } from "@/types/listing";

export interface FactsInput extends SharedHome {
  surfaceM2: number | null;
  numberOfBathrooms: number | null;
  floor: string | null;
  dpeRating: string | null;
  furnished: boolean | null;
  fourthRoomStatus: FourthRoomStatus;
}

export interface ListingFacts {
  /** Informations connues, en gros sous le titre. */
  main: { value: string; detail?: string }[];
  present: string[];
  absent: string[];
  /** Jamais présenté comme « non » : à demander au propriétaire. */
  unknown: string[];
}

export function floorLabel(floor: string): string {
  const text = floor.trim();
  if (!/^\d+$/.test(text)) return text;
  const n = Number(text);
  return n === 0 ? "Rez-de-chaussée" : `${n}${n === 1 ? "er" : "e"} étage`;
}

/** `people` est null quand la taille du groupe n'est pas connue. */
export function listingFacts(home: FactsInput, amenities: AmenityFlags, people: number | null): ListingFacts {
  const facts: ListingFacts = { main: [], present: [], absent: [], unknown: [] };
  const each = surfacePerPerson(home, people ?? home.numberOfRooms);

  if (home.surfaceM2 === null) facts.unknown.push("surface");
  else facts.main.push({ value: `${home.surfaceM2.toLocaleString("fr-FR")} m²`, detail: each === null ? undefined : `${each} m² chacun` });

  const rooms = `${home.numberOfRooms} chambre${home.numberOfRooms > 1 ? "s" : ""}`;
  if (home.propertyType === "SINGLE_ROOM") {
    // Ce nombre décrit alors le logement autour, pas ce qu'on loue.
    facts.main.push({ value: "1 chambre", detail: home.numberOfRooms > 1 ? `dans un logement de ${rooms}` : undefined });
  } else facts.main.push({ value: rooms, detail: people === null ? undefined : roomVerdict(home, people) });

  if (home.numberOfBathrooms) facts.main.push({ value: `${home.numberOfBathrooms} salle${home.numberOfBathrooms > 1 ? "s" : ""} de bain` });
  if (home.floor?.trim()) facts.main.push({ value: floorLabel(home.floor) });
  if (home.dpeRating) facts.main.push({ value: `DPE ${home.dpeRating}`, detail: "étiquette énergie" });
  else facts.unknown.push("DPE");

  const sort = (label: string, value: boolean | null) =>
    value === null ? facts.unknown.push(label.toLowerCase()) : value ? facts.present.push(label) : facts.absent.push(label.toLowerCase());
  sort("Meublé", home.furnished);
  for (const a of AMENITIES) sort(a.label, amenities[a.key]);
  return facts;
}

/** Loyer affiché en grand, avec ce qu'il représente. */
export function rentLines(home: SharedHome & { totalRent: number; chargesIncluded: boolean }, people: number): { caption: string; detail: string } {
  const sharers = rentSharers(home, people);
  const charges = home.chargesIncluded ? "charges comprises" : "charges non comprises";
  if (sharers > 1) {
    return { caption: `chacun par mois, à ${sharers}`, detail: `${(home.totalRent / 100).toLocaleString("fr-FR")} € au total, ${charges}` };
  }
  return { caption: home.propertyType === "SINGLE_ROOM" ? "par mois, pour la chambre" : "par mois", detail: charges[0].toUpperCase() + charges.slice(1) };
}
