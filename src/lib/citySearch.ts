/**
 * Choix des villes dans la recherche, en deux temps : une grande ville inclut
 * ses alentours, puis on peut préciser une ou plusieurs communes.
 */
import { CITY_ZONES } from "@/lib/cityZonesData";

export interface CitySelection {
  cities: string[]; // villes choisies ; liste vide = toute la France
  communes: Record<string, string[]>; // communes précisées, par grande ville
}

export interface CityOption {
  city: string;
  parent: string | null; // grande ville voisine, si c'est une commune
}

export const BIG_CITIES = Object.keys(CITY_ZONES);
export const ALL_FRANCE: CitySelection = { cities: [], communes: {} };

const MAX_SEARCH_RESULTS = 30;
const SUGGESTED_COMMUNES = 12;

/** Minuscules, sans accents, tirets et apostrophes remplacés par des espaces. */
export function normalizeCityName(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/œ/gi, "oe")
    .toLowerCase()
    .replace(/['’\-\s]+/g, " ")
    .trim();
}

function without(communes: Record<string, string[]>, city: string): Record<string, string[]> {
  return Object.fromEntries(Object.entries(communes).filter(([key]) => key !== city));
}

/** Ajoute ou retire une ville ; ses communes précisées sont oubliées. */
export function toggleCity(selection: CitySelection, city: string): CitySelection {
  const selected = selection.cities.includes(city);
  return {
    cities: selected ? selection.cities.filter((c) => c !== city) : [...selection.cities, city],
    communes: without(selection.communes, city)
  };
}

/** Précise (ou retire) une commune ; sans commune précisée, toute la zone est cherchée. */
export function toggleCommune(selection: CitySelection, city: string, commune: string): CitySelection {
  const current = selection.communes[city] ?? [];
  const next = current.includes(commune) ? current.filter((c) => c !== commune) : [...current, commune];
  return {
    cities: selection.cities.includes(city) ? selection.cities : [...selection.cities, city],
    communes: next.length > 0 ? { ...selection.communes, [city]: next } : without(selection.communes, city)
  };
}

/** Revient à « toute la zone » pour une grande ville. */
export function resetCommunes(selection: CitySelection, city: string): CitySelection {
  return { ...selection, communes: without(selection.communes, city) };
}

/** Sélectionne une ville trouvée par la recherche, grande ville ou commune. */
export function toggleOption(selection: CitySelection, option: CityOption): CitySelection {
  return option.parent ? toggleCommune(selection, option.parent, option.city) : toggleCity(selection, option.city);
}

export function isOptionSelected(selection: CitySelection, option: CityOption): boolean {
  return option.parent
    ? (selection.communes[option.parent] ?? []).includes(option.city)
    : selection.cities.includes(option.city);
}

/** Noms de communes à chercher en base (liste vide = toute la France). */
export function expandSelection(selection: CitySelection): string[] {
  const names = selection.cities.flatMap((city) => selection.communes[city] ?? [city, ...(CITY_ZONES[city] ?? [])]);
  return Array.from(new Set(names));
}

/** Résumé court : « Toute la France », « Lyon et alentours », « Bron et 2 autres ». */
export function selectionLabel(selection: CitySelection): string {
  const names = selection.cities.flatMap(
    (city) => selection.communes[city] ?? [CITY_ZONES[city] ? `${city} et alentours` : city]
  );
  if (names.length === 0) return "Toute la France";
  if (names.length <= 2) return names.join(", ");
  return `${names[0]} et ${names.length - 1} autres`;
}

/** Communes proposées en boutons : les plus peuplées, plus celles déjà choisies. */
export function suggestedCommunes(selection: CitySelection, city: string): string[] {
  const top = (CITY_ZONES[city] ?? []).slice(0, SUGGESTED_COMMUNES);
  const extra = (selection.communes[city] ?? []).filter((c) => c !== city && !top.includes(c));
  return [...top, ...extra];
}

/** Recherche sans tenir compte des accents ; les noms qui commencent par la saisie d'abord. */
export function searchCities(query: string): CityOption[] {
  const q = normalizeCityName(query);
  if (!q) return [];
  const seen = new Set<string>();
  const options: CityOption[] = [];
  const add = (city: string, parent: string | null) => {
    if (seen.has(city) || !normalizeCityName(city).includes(q)) return;
    seen.add(city);
    options.push({ city, parent });
  };
  BIG_CITIES.forEach((city) => add(city, null));
  BIG_CITIES.forEach((parent) => CITY_ZONES[parent].forEach((city) => add(city, parent)));
  const startsWith = (o: CityOption) => (normalizeCityName(o.city).startsWith(q) ? 0 : 1);
  return options.sort((a, b) => startsWith(a) - startsWith(b)).slice(0, MAX_SEARCH_RESULTS);
}

/** Retrouve une ville connue citée dans une phrase (mot entier, nom le plus long d'abord). */
export function findCityInText(text: string): CityOption | null {
  const padded = ` ${normalizeCityName(text).replace(/[^a-z0-9 ]+/g, " ")} `;
  let best: CityOption | null = null;
  const consider = (city: string, parent: string | null) => {
    if (padded.includes(` ${normalizeCityName(city)} `) && (!best || city.length > best.city.length)) {
      best = { city, parent };
    }
  };
  BIG_CITIES.forEach((city) => consider(city, null));
  BIG_CITIES.forEach((parent) => CITY_ZONES[parent].forEach((city) => consider(city, parent)));
  return best;
}
