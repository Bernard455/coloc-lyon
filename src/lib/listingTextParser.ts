/**
 * Pré-remplissage d'une annonce à partir de ce que la personne a copié
 * elle-même : le lien, puis le texte de l'annonce. Aucune page n'est
 * téléchargée (interdit par les conditions des grandes plateformes, voir
 * src/scrapers/README.md). Logique pure : tout reste modifiable ensuite.
 *
 * La description proposée est un résumé des faits, pas une copie du texte
 * d'origine ; les coordonnées trouvées dans le texte ne sont pas reprises.
 */
import { findCityInText } from "@/lib/citySearch";
import { cleanTitle, titleProblem, typeName } from "@/lib/listingTitle";
import type { LISTING_SOURCES } from "@/lib/listingInput";
import { chooseReading, NO_TRUST, readingsOf, type LearnedField, type Readings, type SiteTrust, type UsedMethods } from "@/lib/siteLearning";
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

/**
 * Règle générale : une case n'est remplie que si le texte ne laisse aucun
 * doute. Une page copiée en entier contient souvent d'autres annonces ou la
 * surface d'une seule pièce : dès que deux valeurs différentes sont
 * possibles, la case reste vide et la personne la remplit.
 */
function onlyValue<T>(values: T[]): T | undefined {
  const distinct = Array.from(new Set(values));
  return distinct.length === 1 ? distinct[0] : undefined;
}

function around(text: string, m: RegExpMatchArray, before: number, after: number) {
  const end = m.index! + m[0].length;
  return { before: text.slice(Math.max(0, m.index! - before), m.index!), after: text.slice(end, end + after) };
}

const PRICE = /(\d{1,3}(?:[ \u00a0\u202f.]\d{3})+|\d{3,5})([.,]\d{1,2}(?!\d))?[ \u00a0\u202f]?(?:€|euros?(?![a-z]))/gi;
const NOT_RENT = /(d[ée]p[ôo]t|garantie|caution|honoraires|frais|provisions?|r[ée]gularisation|garage|parking|(?<!hors )charges(?!\s*(?:comprises|incluses)))[^€\d]{0,35}$/i;
const NOT_RENT_AFTER = /^\s*(?:\/\s*mois\s*|par mois\s*)?(?:de\s+|d['’]|pour\s+(?:les?\s+)?)?(?:provisions?|charges(?!\s*(?:comprises|incluses))|honoraires|frais|d[ée]p[ôo]t|caution|garantie|parking|garage)/i;
const PER_PERSON = /^[^\n€\d]{0,20}(?:par personne|\/\s*pers|chacun|par chambre|\/\s*chambre|par coloc)/i;
const CC = /charges\s+(?:comprises|incluses)|^\s*cc(?![a-z])/i;
// « Loyer comprenant le complément et les charges : 1272.87 € »
const WITH_CHARGES = /(?:loyer|total|montant)[^€\n]{0,40}(?:comprenant|incluant|y compris|avec)[^€\n]{0,50}charges\s*:?\s*$/i;
const HC = /hors\s+charges|^\s*hc(?![a-z])/i;

interface RentCandidate { value: number; labelled: boolean; charges?: boolean }

function rentCandidates(text: string): RentCandidate[] {
  const found: RentCandidate[] = [];
  for (const m of Array.from(text.matchAll(PRICE))) {
    const value = toNumber(m[1].replace(/\./g, "") + (m[2] ?? "").replace(",", "."));
    const { before, after } = around(text, m, 110, 35);
    const withCharges = WITH_CHARGES.test(before);
    if (value < 150 || value > 20_000) continue;
    if ((!withCharges && NOT_RENT.test(before)) || NOT_RENT_AFTER.test(after) || PER_PERSON.test(after)) continue;
    const next = after.split(/[€\d]/)[0];
    const label = before.match(/(?:loyer|prix)[^€\d]{0,35}$/i)?.[0] ?? "";
    found.push({
      value,
      labelled: withCharges || Boolean(label) || /^\s*(?:\/\s*mois|par mois|mensuel)/i.test(after) || CC.test(next) || HC.test(next),
      charges: withCharges || CC.test(next) || CC.test(label) ? true : HC.test(next) || HC.test(label) ? false : undefined
    });
  }
  return found;
}

function findRent(found: RentCandidate[]): { value?: number; chargesIncluded?: boolean } {
  // « 1 400 € HC, 1 550 € CC » : on garde le montant charges comprises.
  const withCharges = onlyValue(found.filter((p) => p.charges === true).map((p) => p.value));
  if (withCharges !== undefined) return { value: withCharges, chargesIncluded: true };
  if (found.some((p) => p.charges === true)) return {};
  const labelled = found.filter((p) => p.labelled);
  const candidates = labelled.length > 0 ? labelled : found;
  const value = onlyValue(candidates.map((p) => p.value));
  if (value === undefined) return {};
  return { value, chargesIncluded: candidates.some((p) => p.charges === false) ? false : undefined };
}

const SURFACE_NUMBER = String.raw`(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:m²|m2(?![a-z0-9])|m[èe]tres?\s+carr[ée]s?)`;
const ROOM_NAME = "chambres?|s[ée]jour|salon|cuisine|pi[èe]ces?|bureau|cave|cellier|buanderie|garage|parking|box|jardin|terrain|parcelle|terrasse|balcon|loggia|cour|combles?|mezzanine|dressing|entr[ée]e|couloir|salles?(?:\\s+(?:de\\s+bains?|d['’]eau|[àa]\\s+manger))?";
// « chambre de 12 m² », « terrasse : 15 m² », « séjour 30 m² »
const ROOM_BEFORE = new RegExp(`(?:${ROOM_NAME})\\s*(?:\\d\\s*)?(?:de|d['’]environ|d['’]une surface de|fait|font|avec|[:(\\-–])\\s*(?:environ\\s+)?$|(?:s[ée]jour|salon|cuisine|chambre|bureau|cave|garage|jardin|terrain|terrasse|balcon|loggia|cour|cellier)\\s+(?:\\d\\s+)?$`, "i");
// « 12 m² de terrasse », « 300 m² de terrain »
const ROOM_AFTER = new RegExp(`^\\s*(?:de|d['’]|pour)\\s*(?:la\\s+|le\\s+)?(?:${ROOM_NAME})(?![a-zà-ÿ])|^\\s*(?:chacune?|au sol)|^\\s*\\)?\\s*(?:de\\s+)?(?:s[ée]jour|terrasse|jardin|terrain|cave)`, "i");

/** Surfaces du texte, sans celles d'une pièce, d'un terrain, etc. */
function surfaceCandidates(text: string): number[] {
  return Array.from(text.matchAll(new RegExp(SURFACE_NUMBER, "gi")))
    .filter((m) => {
      const { before, after } = around(text, m, 45, 30);
      return !ROOM_BEFORE.test(before) && !ROOM_AFTER.test(after);
    })
    .map((m) => toNumber(m[1]))
    .filter((v) => v >= 9 && v <= 1000);
}

function findSurface(text: string): number | undefined {
  const labelled = [
    ...Array.from(text.matchAll(new RegExp(String.raw`surface(?:\s+(?:habitable|loi\s+carrez|carrez))?\s*:?\s*(?:de\s+)?(?:environ\s+)?${SURFACE_NUMBER}`, "gi"))),
    ...Array.from(text.matchAll(new RegExp(String.raw`${SURFACE_NUMBER}\s*(?:habitables?|carrez|loi\s+carrez)`, "gi")))
  ].map((m) => toNumber(m[1]));
  const value = onlyValue(labelled.length > 0 ? labelled : surfaceCandidates(text));
  return value !== undefined && value >= 9 && value <= 1000 ? value : undefined;
}

/** true / false selon la mention ; undefined si le texte n'en parle pas ou n'est pas clair. */
function findFeature(text: string, word: string): boolean | undefined {
  const denied = new RegExp(`(?:sans|pas d[e'’]|aucune?|ni)\\s*(?:${word})|(?:${word})\\s*:?\\s*non(?![a-z])`, "gi");
  const unsure = new RegExp(`(?:possibilit[ée]|option|suppl[ée]ment|proche|proximit[ée]|près|face)[^.\\n]{0,30}(?:${word})|(?:${word})s?\\s*(?:publics?|gratuits?|payants?|[àa] proximit[ée]|dans la rue|[àa] v[ée]los?|en option|en suppl[ée]ment|possible)`, "gi");
  const no = denied.test(text);
  const rest = text.replace(denied, " ").replace(unsure, " ");
  const yes = new RegExp(`(?:^|[^a-zà-ÿ])(?:${word})`, "i").test(rest);
  if (yes === no) return undefined;
  return yes;
}

function findPropertyType(text: string): PropertyType | undefined {
  if (/chambre\s+(?:meubl[ée]e\s+)?(?:à louer|en colocation|dans|chez|individuelle)/i.test(text)) return "SINGLE_ROOM";
  const house = /\b(?:maison|villa|pavillon)\b(?!\s+(?:de\s+(?:retraite|sant[ée]|quartier)|m[ée]dicale))/i.test(text);
  const flat = /\b(?:appartement|appart|studio|duplex|loft|[TF]\d)\b/i.test(text);
  if (house === flat) return undefined;
  return house ? "HOUSE" : "APARTMENT";
}

const NUMBER_WORDS = ["deux", "trois", "quatre", "cinq", "six", "sept", "huit"];

/** Seulement si le mot « chambre » est écrit : « T4 » ne dit pas combien de chambres il y a. */
function roomCandidates(text: string): number[] {
  const found = [
    ...Array.from(text.matchAll(/(?<![\d,.])(\d{1,2})\s*(?:grandes?\s+|belles?\s+|vraies?\s+)?chambres?(?![a-z])/gi)),
    ...Array.from(text.matchAll(/(?:nombre de chambres\s*:?|chambres[ \t]*:)\s*(\d{1,2})(?!\s*(?:m²|m2|[\d,.]))/gi))
  ].map((m) => ({ index: m.index!, value: Number(m[1]) }));
  // « composé de trois chambres »
  const words = Array.from(text.matchAll(new RegExp(`(?<![a-zà-ÿ])(${NUMBER_WORDS.join("|")})\\s+(?:grandes?\\s+|belles?\\s+)?chambres?(?![a-z])`, "gi"))).map((m) => ({
    index: m.index!,
    value: NUMBER_WORDS.indexOf(m[1].toLowerCase()) + 2
  }));
  return [...found, ...words]
    .sort((a, b) => a.index - b.index)
    .map((c) => c.value)
    .filter((v) => v >= 1 && v <= 10);
}

function findBathrooms(text: string): number | undefined {
  const baths = Array.from(text.matchAll(/(\d)\s*(?:salles?\s+de\s+bains?|sdb(?![a-z]))/gi)).map((m) => Number(m[1]));
  const showers = Array.from(text.matchAll(/(\d)\s*salles?\s+d['’]eau/gi)).map((m) => Number(m[1]));
  // Les deux à la fois : le total n'est pas écrit, on ne calcule pas.
  if (baths.length > 0 && /salles?\s+d['’]eau/i.test(text)) return undefined;
  return onlyValue(baths.length > 0 ? baths : showers);
}

const PLACE_NAME = "[A-ZÀ-Ý][A-Za-zÀ-ÿ'’\\-]+(?:[ -][A-ZÀ-Ý][A-Za-zÀ-ÿ'’\\-]+)*";

function findPlace(text: string): { city?: string; postalCode?: string } {
  const clean = text.replace(/(?:r[ée]f(?:[ée]rence)?|siren|siret|rcs)\.?\s*(?:annonce)?\s*:?\s*[\w-]+/gi, " ");
  const after = Array.from(clean.matchAll(new RegExp(`(?<!\\d)(\\d{5})\\)?[ ,]+(${PLACE_NAME})`, "g"))).map((m) => ({ postalCode: m[1], name: m[2] }));
  const before = Array.from(clean.matchAll(new RegExp(`(${PLACE_NAME})(?:\\s+\\d{1,2}(?:er|e|ème|eme)?)?\\s*\\(?(\\d{5})(?!\\d)`, "g"))).map((m) => ({ postalCode: m[2], name: m[1] }));
  const postalCode = onlyValue([...after, ...before].map((p) => p.postalCode));
  if (!postalCode) return {};
  const names = [...before, ...after].map((p) => p.name);
  // L'orthographe connue d'abord ; sinon le nom tel qu'il est écrit.
  const known = onlyValue(names.map((n) => findCityInText(n)?.city).filter((c): c is string => Boolean(c)));
  return { postalCode, city: known ?? onlyValue(names) };
}

function findAddress(text: string): string | undefined {
  const street = /\b\d{1,4}\s?(?:bis|ter)?,?\s+(?:rue|avenue|av\.|boulevard|bd|cours|place|quai|chemin|impasse|all[ée]e|route|passage|mont[ée]e|square)\s+[^\n,.;(]{2,60}/gi;
  return onlyValue(
    Array.from(text.matchAll(street))
      .filter((m) => !/(?:agence|si[èe]ge|bureaux?)[^.]{0,60}$/i.test(around(text, m, 80, 0).before))
      .map((m) => m[0].replace(/\s+\d{5}.*$/, "").trim())
  );
}

function findDpe(text: string): string | undefined {
  const label = /(?:DPE|[Cc]lasse\s+(?:[ée]nergie|[ée]nerg[ée]tique)|[ÉEée]nergie)\s*(?:\(DPE\))?\s*:?\s*(?:classe\s+)?([A-G])(?![A-Za-zÀ-ÿ'’])(?!\s+[A-G](?![A-Za-z]))/g;
  return onlyValue(Array.from(text.matchAll(label)).map((m) => m[1]));
}

function findTitle(text: string): string | undefined {
  const line = text
    .split("\n")
    .filter((l) => titleProblem(l) === null)
    .map(cleanTitle)
    .find((l) => l.length >= 10 && l.length <= 120 && /[a-zà-ÿ]{3}/i.test(l) && !/^[\d\s.,€]+/.test(l.replace(/^\d+\s+(chambres?|pièces?)/i, "x")));
  return line;
}

/** Sans chiffre : si la personne corrige une case, la description reste vraie. */
function summarize(p: ParsedListing): string {
  return `${typeName(p.propertyType)}${p.city ? ` à ${p.city}` : ""}. Tous les détails sont dans l'annonce d'origine.`;
}

/** Retire les champs non trouvés, pour ne jamais écraser une saisie par du vide. */
function defined(p: ParsedListing): ParsedListing {
  return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined)) as ParsedListing;
}

/** Lecture stricte, sans apprentissage. */
export function parseListingText(link: string, text: string): ParsedListing {
  return readListing(link, text).parsed;
}

/**
 * Lecture complète : valeurs proposées, et tout ce que chaque méthode a trouvé
 * (envoyé à la publication pour apprendre, voir siteLearning.ts). `name` : nom
 * de l'annonce recopié par la personne, préféré à la première ligne du texte.
 */
export function readListing(link: string, text: string, trust: SiteTrust = NO_TRUST, name = ""): { parsed: ParsedListing; readings: Readings; used: UsedMethods } {
  const sourceUrl = extractListingUrl(link) ?? extractListingUrl(text) ?? undefined;
  const body = text.replace(/\r/g, "").replace(/https?:\/\/\S+/g, " ").replace(/meubl[ée]\s*\/\s*non[ -]meubl[ée]/gi, "").slice(0, 20_000);
  // Certaines adresses contiennent le type et la ville : utile si le texte n'est pas collé.
  const slug = sourceUrl ? decodeURIComponentSafe(new URL(sourceUrl).pathname).replace(/[-_/.]+/g, " ") : "";

  const place = findPlace(body);
  const title = titleProblem(name) === null ? cleanTitle(name) : findTitle(body);
  // « proche de Lyon » ne veut pas dire « à Lyon ».
  const titlePlace = (title ?? "").replace(/(?:proche|pr[èe]s|[àa] c[ôo]t[ée]|proximit[ée]|\d+\s*(?:min(?:utes?)?|km))\s+(?:de\s+|du\s+|d['’])?[^,.\n]*/gi, " ");
  const city = place.city ?? findCityInText(titlePlace)?.city ?? findCityInText(slug)?.city;
  const rents = rentCandidates(body);
  const rent = findRent(rents);
  const head = name.trim() || (title ?? "");
  const readings: Readings = {
    surfaceM2: readingsOf(findSurface(body), surfaceCandidates(body), surfaceCandidates(head)),
    totalRentEuros: readingsOf(rent.value, rents.map((r) => r.value), rentCandidates(head).map((r) => r.value)),
    numberOfRooms: readingsOf(onlyValue(roomCandidates(body)), roomCandidates(body), roomCandidates(head))
  };
  const used: UsedMethods = {};
  const pick = (field: LearnedField) => {
    const choice = chooseReading(field, readings, trust);
    if (choice) used[field] = choice.method;
    return choice?.value;
  };
  const totalRentEuros = pick("totalRentEuros");
  const petsNo = /animaux\s*(?:de compagnie\s*)?:?\s*(?:non|pas)(?![a-z])|pas d['’]animaux|animaux\s+(?:non\s+accept|interdit|refus)/i.test(body);
  const petsYes = /animaux\s*(?:de compagnie\s*)?:?\s*(?:accept|autoris|bienvenus|oui)/i.test(body);
  const empty = /non[ -]meubl|\bvide\b(?!-|\s+(?:sanitaire|ordures))/i.test(body);
  const furnished = /meubl[ée]/i.test(body.replace(/non[ -]meubl[ée]e?s?/gi, " "));

  const parsed: ParsedListing = {
    sourceUrl,
    source: sourceUrl ? sourceFromUrl(sourceUrl) : undefined,
    propertyType: findPropertyType(title ?? "") ?? findPropertyType(body) ?? findPropertyType(slug),
    totalRentEuros,
    // Un loyer trouvé par une autre méthode ne dit rien des charges.
    chargesIncluded: used.totalRentEuros === "sure" ? rent.chargesIncluded : undefined,
    surfaceM2: pick("surfaceM2"),
    numberOfRooms: pick("numberOfRooms"),
    numberOfBathrooms: findBathrooms(body),
    furnished: empty === furnished ? undefined : furnished,
    dpeRating: findDpe(body),
    hasBalcony: findFeature(body, "balcon|terrasse"),
    hasParking: findFeature(body, "parking|garage|stationnement"),
    hasElevator: findFeature(body, "ascenseur"),
    petsAllowed: petsNo === petsYes ? undefined : petsYes,
    address: findAddress(body),
    postalCode: place.postalCode,
    city
  };
  if (body.trim() || title) {
    parsed.title = title ?? (parsed.propertyType && city ? `${typeName(parsed.propertyType)} à ${city}` : undefined);
    parsed.description = summarize(parsed);
  }
  return { parsed: defined(parsed), readings, used };
}

function decodeURIComponentSafe(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}
