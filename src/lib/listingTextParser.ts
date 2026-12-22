/**
 * Pré-remplissage d'une annonce à partir de ce que la personne a copié
 * elle-même : le lien, puis le texte de l'annonce. Aucune page n'est
 * téléchargée (interdit par les conditions des grandes plateformes, voir
 * src/scrapers/README.md). Logique pure : tout reste modifiable ensuite.
 *
 * La description proposée est un résumé des faits, pas une copie du texte
 * d'origine ; les coordonnées trouvées dans le texte ne sont pas reprises.
 */
import { BIG_CITIES, findCityInText, normalizeCityName } from "@/lib/citySearch";
import { parseSearchQuery } from "@/lib/nlpSearch";
import type { LISTING_SOURCES } from "@/lib/listingInput";
import type { PropertyType } from "@/types/listing";

export type ListingSource = (typeof LISTING_SOURCES)[number];

export interface ParsedListing {
  sourceUrl?: string;
  source?: ListingSource;
  title?: string;
  description?: string;
  propertyType?: PropertyType;
  totalRentEuros?: number;
  chargesIncluded?: boolean;
  surfaceM2?: number;
  numberOfRooms?: number;
  numberOfBathrooms?: number;
  furnished?: boolean;
  dpeRating?: string;
  hasBalcony?: boolean;
  hasParking?: boolean;
  petsAllowed?: boolean;
  hasElevator?: boolean;
  address?: string;
  postalCode?: string;
  city?: string;
  neighborhood?: string;
}

const SOURCE_DOMAINS: { domain: string; source: ListingSource }[] = [
  { domain: "leboncoin.fr", source: "LEBONCOIN" },
  { domain: "seloger.com", source: "SELOGER" },
  { domain: "bienici.com", source: "BIENICI" },
  { domain: "pap.fr", source: "PAP" },
  { domain: "studapart.com", source: "STUDAPART" },
  { domain: "lacartedescolocs.fr", source: "CARTE_DES_COLOCS" },
  { domain: "locservice.fr", source: "LOCSERVICE" },
  { domain: "jinka.fr", source: "JINKA" },
  { domain: "logic-immo.com", source: "LOGIC_IMMO" }
];

/** Premier lien http(s) trouvé, sans les paramètres de suivi publicitaire. */
export function extractListingUrl(text: string): string | null {
  const match = text.match(/https?:\/\/[^\s<>"']+/i);
  if (!match) return null;
  try {
    const url = new URL(match[0].replace(/[).,;!?]+$/, ""));
    for (const key of Array.from(url.searchParams.keys())) {
      if (/^(utm_|fbclid$|gclid$|xtor$|mc_)/i.test(key)) url.searchParams.delete(key);
    }
    // Un « #/… » fait partie de l'adresse sur certains sites ; les autres ancres sont inutiles.
    if (!/^#[/!]/.test(url.hash)) url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

export function sourceFromUrl(url: string): ListingSource {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return SOURCE_DOMAINS.find((s) => host === s.domain || host.endsWith(`.${s.domain}`))?.source ?? "OTHER";
  } catch {
    return "OTHER";
  }
}

function toNumber(text: string): number {
  return Number(text.replace(/[\s\u00a0\u202f]/g, "").replace(",", "."));
}

const PRICE = /(\d{1,3}(?:[ \u00a0\u202f.]\d{3})+|\d{3,5})(?:,\d{1,2})?[ \u00a0\u202f]?(?:€|euros?\b)/gi;
const NOT_RENT = /(d[ée]p[ôo]t|garantie|caution|honoraires|frais|charges\s*:?|provisions?|\/\s*m²)[^\n€]{0,25}$/i;

function findRent(text: string): number | undefined {
  let best: { value: number; score: number } | undefined;
  for (const m of Array.from(text.matchAll(PRICE))) {
    const value = toNumber(m[1].replace(/\./g, ""));
    if (value < 150 || value > 20_000) continue;
    const before = text.slice(Math.max(0, m.index! - 40), m.index!);
    const after = text.slice(m.index! + m[0].length, m.index! + m[0].length + 25);
    if (NOT_RENT.test(before)) continue;
    let score = 0;
    if (/loyer|prix/i.test(before)) score += 2;
    if (/^\s*(cc\b|hc\b|charges comprises|\/\s*mois|par mois|mensuel)/i.test(after)) score += 2;
    if (/par personne|\/\s*pers|chacun|par chambre/i.test(after)) score -= 3;
    if (!best || score > best.score) best = { value, score };
  }
  return best?.value;
}

/** true / false selon la mention, undefined si le texte n'en parle pas. */
function findFeature(text: string, word: string): boolean | undefined {
  if (new RegExp(`(?:sans|pas d[e']|pas d’|aucune?)\\s*(?:${word})|(?:${word})\\s*:?\\s*non\\b`, "i").test(text)) return false;
  return new RegExp(`(?:^|[^a-zà-ÿ])(?:${word})`, "i").test(text) ? true : undefined;
}

function findPropertyType(text: string): PropertyType | undefined {
  if (/chambre\s+(?:meubl[ée]e\s+)?(?:à louer|en colocation|dans|chez|individuelle)/i.test(text)) return "SINGLE_ROOM";
  if (/\b(maison|villa|pavillon)\b/i.test(text)) return "HOUSE";
  if (/\b(appartement|appart|studio|duplex|loft|[TF]\d)\b/i.test(text)) return "APARTMENT";
  return undefined;
}

function findRooms(text: string): number | undefined {
  const rooms = text.match(/(\d{1,2})\s*(?:grandes?\s+|belles?\s+|vraies?\s+)?chambres?\b/i) ?? text.match(/chambres?\s*:?\s*(\d{1,2})\b/i);
  if (rooms) return clampRooms(Number(rooms[1]));
  // Un T4 compte 4 pièces, séjour compris : 3 chambres en général.
  const pieces = text.match(/\b[TF](\d)\b/) ?? text.match(/(\d{1,2})\s*pi[èe]ces?\b/i) ?? text.match(/pi[èe]ces?\s*:?\s*(\d{1,2})\b/i);
  return pieces ? clampRooms(Math.max(1, Number(pieces[1]) - 1)) : undefined;
}

function clampRooms(n: number): number | undefined {
  return n >= 1 && n <= 10 ? n : undefined;
}

function findPlace(text: string): { city?: string; postalCode?: string } {
  const before = text.match(/([A-ZÀ-Ý][A-Za-zÀ-ÿ'’\-]+(?:[ -][A-ZÀ-Ý][A-Za-zÀ-ÿ'’\-]+)*)(?:\s+\d{1,2}(?:er|e|ème|eme)?)?\s*\(?(\d{5})\b/);
  const after = text.match(/\b(\d{5})\)?[ ,]+([A-ZÀ-Ý][A-Za-zÀ-ÿ'’\-]+(?:[ -][A-ZÀ-Ý][A-Za-zÀ-ÿ'’\-]+)*)/);
  const known = findCityInText(text)?.city;
  const postalCode = after?.[1] ?? before?.[2];
  const written = after?.[2] ?? before?.[1];
  if (!postalCode) return { city: known };
  // Le nom à côté du code postal prime ; on reprend l'orthographe connue si possible.
  const near = written ? findCityInText(written)?.city : undefined;
  return { postalCode, city: near ?? (written && written.length > 2 ? written : known) };
}

function findTitle(text: string): string | undefined {
  const line = text
    .split("\n")
    .map((l) => l.replace(/(?:\+33\s?|0)[1-9](?:[\s.-]?\d{2}){4}/g, "").trim())
    .find((l) => l.length >= 10 && l.length <= 120 && /[a-zà-ÿ]{3}/i.test(l) && !/^[\d\s.,€]+/.test(l.replace(/^\d+\s+(chambres?|pièces?)/i, "x")));
  return line;
}

const TYPE_NAMES: Record<PropertyType, string> = {
  APARTMENT: "Appartement",
  HOUSE: "Maison",
  EXISTING_ROOMMATE_SHARE: "Colocation",
  SINGLE_ROOM: "Chambre"
};

function summarize(p: ParsedListing): string {
  const rooms = p.numberOfRooms ? `${p.numberOfRooms} chambre${p.numberOfRooms > 1 ? "s" : ""}` : null;
  const facts = [
    p.surfaceM2 ? `${String(p.surfaceM2).replace(".", ",")} m²` : null,
    p.propertyType === "SINGLE_ROOM" ? null : rooms,
    p.furnished === true ? "meublé" : p.furnished === false ? "non meublé" : null,
    p.hasBalcony ? "balcon ou terrasse" : null,
    p.hasParking ? "parking" : null,
    p.hasElevator ? "ascenseur" : null
  ].filter(Boolean);
  const place = [p.neighborhood, p.city].filter(Boolean).join(", ");
  const name = p.propertyType ? TYPE_NAMES[p.propertyType] : "Logement";
  return `${name}${place ? ` à ${place}` : ""}${facts.length ? ` : ${facts.join(", ")}` : ""}. Tous les détails sont dans l'annonce d'origine.`;
}

/** Retire les champs non trouvés, pour ne jamais écraser une saisie par du vide. */
function defined(p: ParsedListing): ParsedListing {
  return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined)) as ParsedListing;
}

export function parseListingText(link: string, text: string): ParsedListing {
  const sourceUrl = extractListingUrl(link) ?? extractListingUrl(text) ?? undefined;
  const body = text.replace(/\r/g, "").replace(/https?:\/\/\S+/g, " ").replace(/meubl[ée]\s*\/\s*non[ -]meubl[ée]/gi, "").slice(0, 20_000);
  // Certaines adresses contiennent le type et la ville : utile si le texte n'est pas collé.
  const slug = sourceUrl ? decodeURIComponentSafe(new URL(sourceUrl).pathname).replace(/[-_/.]+/g, " ") : "";

  const place = findPlace(body);
  const city = place.city ?? findCityInText(slug)?.city;
  const title = findTitle(body);
  const surface = body.match(/(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:m²|m2\b|mètres? carrés?)/i);
  const baths = body.match(/(\d)\s*(?:salles?\s+(?:de\s+bains?|d['’]eau)|sdb\b)/i);
  const dpe = body.match(/(?:DPE|[Cc]lasse\s+(?:[ée]nergie|[ée]nerg[ée]tique)|[ÉEée]nergie)\s*(?:\(DPE\))?\s*:?\s*(?:classe\s+)?([A-G])(?![A-Za-zÀ-ÿ])/);
  const address = body.match(
    /\b\d{1,4}\s?(?:bis|ter)?,?\s+(?:rue|avenue|av\.|boulevard|bd|cours|place|quai|chemin|impasse|all[ée]e|route|passage|mont[ée]e|square)\s+[^\n,.;(]{2,60}/i
  );
  const pets = /animaux\s*(?:de compagnie\s*)?:?\s*(?:non|pas)\b|pas d['’]animaux|animaux\s+(?:non\s+accept|interdit|refus)/i.test(body)
    ? false
    : /animaux\s*(?:de compagnie\s*)?:?\s*(?:accept|autoris|bienvenus|oui)/i.test(body)
      ? true
      : undefined;

  const parsed: ParsedListing = {
    sourceUrl,
    source: sourceUrl ? sourceFromUrl(sourceUrl) : undefined,
    propertyType: findPropertyType(title ?? "") ?? findPropertyType(body) ?? findPropertyType(slug),
    totalRentEuros: findRent(body),
    chargesIncluded: /charges\s+(?:comprises|incluses)|(?:€|euros?)\s*cc\b/i.test(body)
      ? true
      : /hors\s+charges|(?:€|euros?)\s*hc\b/i.test(body)
        ? false
        : undefined,
    surfaceM2: surface && toNumber(surface[1]) >= 5 ? toNumber(surface[1]) : undefined,
    numberOfRooms: findRooms(body),
    numberOfBathrooms: baths ? Number(baths[1]) : undefined,
    furnished: /non[ -]meubl|\bvide\b/i.test(body) ? false : /meubl[ée]/i.test(body) ? true : undefined,
    dpeRating: dpe?.[1],
    hasBalcony: findFeature(body, "balcon|terrasse"),
    hasParking: findFeature(body, "parking|garage|stationnement"),
    hasElevator: findFeature(body, "ascenseur"),
    petsAllowed: pets,
    address: address?.[0].replace(/\s+\d{5}.*$/, "").trim(),
    postalCode: place.postalCode,
    city,
    neighborhood: city && normalizeCityName(city) === "lyon" ? parseSearchQuery(body).neighborhoodHint : undefined
  };
  if (body.trim()) {
    parsed.title = title ?? (parsed.propertyType && city ? `${TYPE_NAMES[parsed.propertyType]} à ${city}` : undefined);
    parsed.description = summarize(parsed);
  }
  return defined(parsed);
}

function decodeURIComponentSafe(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** Villes proposées dans le formulaire. */
export const CITY_SUGGESTIONS = BIG_CITIES;
