/** Logements proposés quand aucun ne correspond à la recherche, pour ne jamais laisser l'accueil vide. */
import { personalRentEuros, type SharedHome } from "@/lib/groupRent";

/** Nombre maximal de logements proposés ; « Voir tous les logements » montre le reste. */
export const OTHERS_SHOWN = 6;

/** Personnes du groupe qui n'auraient pas de chambre. Une chambre ou une colocation déjà formée accueille une personne. */
function peopleWithoutRoom(home: SharedHome, people: number): number {
  const rooms = home.propertyType === "SINGLE_ROOM" || home.propertyType === "EXISTING_ROOMMATE_SHARE" ? 1 : home.numberOfRooms;
  return Math.max(0, people - rooms);
}

/** Les plus proches de la recherche d'abord : assez de chambres, puis le loyer le plus bas pour chacun. */
export function closestFirst<H extends SharedHome & { totalRent: number }>(homes: H[], people: number): H[] {
  return [...homes].sort(
    (a, b) =>
      peopleWithoutRoom(a, people) - peopleWithoutRoom(b, people) || personalRentEuros(a, people) - personalRentEuros(b, people)
  );
}

/** Phrase au-dessus de ces logements : dit clairement qu'ils ne correspondent pas à tout. */
export function othersIntro(shown: number, people: number): string {
  const [your, all] = people === 1 ? ["ta", "tes"] : ["votre", "vos"];
  return shown === 1
    ? `Voici le logement le plus proche de ${your} recherche. Il ne correspond pas à tous ${all} critères.`
    : `Voici les ${shown} logements les plus proches de ${your} recherche. Ils ne correspondent pas à tous ${all} critères.`;
}
