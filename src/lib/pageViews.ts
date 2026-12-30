/**
 * Compteur de visites : des totaux par jour, rien sur la personne (ni compte,
 * ni adresse IP, ni cookie). Logique pure, utilisée par le navigateur
 * (PageViewCounter), par /api/views et par la page admin « Visites ».
 */
import { z } from "zod";

export const VIEW_PAGES = {
  accueil: "Accueil et recherche",
  annonce: "Page d'une annonce",
  comparateur: "Comparateur",
  favoris: "Favoris",
  groupes: "Groupes",
  ajouter: "Ajouter un logement",
  "mes-annonces": "Mes annonces",
  alertes: "Alertes",
  aide: "Aide",
  contact: "Contact",
  legal: "Pages légales"
} as const;
export type ViewPage = keyof typeof VIEW_PAGES;

export const VIEW_SOURCES = {
  recherche: "Moteurs de recherche (Google...)",
  reseau: "Réseaux sociaux et messageries",
  autre: "Autres sites",
  direct: "Lien direct ou inconnu"
} as const;
export type ViewSource = keyof typeof VIEW_SOURCES;

/** Repère pour la publicité : pages vues par mois, à tenir 2 ou 3 mois de suite. */
export const VIEWS_GOAL_PER_MONTH = 15_000;

const keysOf = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
export const viewSchema = z.object({
  page: z.enum(keysOf(VIEW_PAGES)),
  listingId: z.string().regex(/^[\w-]{1,60}$/).optional(),
  source: z.enum(keysOf(VIEW_SOURCES)).optional()
});
export type View = z.infer<typeof viewSchema>;

const FIRST_SEGMENTS: Record<string, ViewPage> = {
  "": "accueil",
  comparateur: "comparateur",
  favoris: "favoris",
  groupes: "groupes",
  ajouter: "ajouter",
  "mes-annonces": "mes-annonces",
  alertes: "alertes",
  aide: "aide",
  contact: "contact",
  "mentions-legales": "legal",
  confidentialite: "legal",
  cgu: "legal"
};

/** Page à compter ; null pour l'équipe et les adresses inconnues. Seul l'identifiant d'une annonce est gardé, jamais celui d'un groupe. */
export function viewedPage(pathname: string): Pick<View, "page" | "listingId"> | null {
  const [first = "", second] = pathname.split("/").filter(Boolean);
  if (first === "listing") return second ? { page: "annonce", listingId: second } : null;
  const page = Object.hasOwn(FIRST_SEGMENTS, first) ? FIRST_SEGMENTS[first] : undefined;
  return page ? { page } : null;
}

const SEARCH = /(^|\.)(google|bing|duckduckgo|qwant|ecosia|yahoo|brave|lilo|startpage)\.[a-z.]+$/;
const SOCIAL = /(^|\.)(facebook|instagram|messenger|whatsapp|twitter|x|t|tiktok|snapchat|reddit|linkedin|lnkd|discord|discordapp|telegram|youtube|pinterest|threads)\.(com|co|in|net|org|me)$/;

/** Type de site d'où vient la visite ; null si elle continue sur notre site (ou revient de la connexion Google). */
export function viewSource(referrer: string, ownHost: string): ViewSource | null {
  if (!referrer) return "direct";
  let url: URL;
  try {
    url = new URL(referrer);
  } catch {
    return "direct";
  }
  if (url.host === ownHost || url.hostname.startsWith("accounts.google.")) return null;
  if (SOCIAL.test(url.hostname) || url.protocol === "android-app:") return "reseau";
  return SEARCH.test(url.hostname) ? "recherche" : "autre";
}

/** Robots qui se présentent comme tels ; les autres sont freinés par la limite par visiteur. */
export function isBot(userAgent: string | null): boolean {
  return !userAgent || /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|curl|wget|python|node-fetch|axios|monitor|scan/i.test(userAgent);
}

/** Jour à Paris, « 2026-12-30 ». */
export function parisDay(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/** Valeur de la colonne `day` (date sans heure). */
export function dayColumn(day: string): Date {
  return new Date(`${day}T00:00:00.000Z`);
}

export function addDays(day: string, days: number): string {
  return new Date(dayColumn(day).getTime() + days * 86_400_000).toISOString().slice(0, 10);
}

export interface DayTotal {
  day: string;
  count: number;
}

/** Les `length` derniers jours jusqu'à `lastDay`, avec 0 pour les jours sans visite. */
export function lastDays(totals: DayTotal[], lastDay: string, length: number): DayTotal[] {
  const byDay = new Map(totals.map((t) => [t.day, t.count]));
  return Array.from({ length }, (_, i) => {
    const day = addDays(lastDay, i - length + 1);
    return { day, count: byDay.get(day) ?? 0 };
  });
}

/** Totaux par mois (« 2026-12 »), le plus récent d'abord. */
export function monthTotals(totals: DayTotal[]): { month: string; count: number }[] {
  const byMonth = new Map<string, number>();
  for (const { day, count } of totals) byMonth.set(day.slice(0, 7), (byMonth.get(day.slice(0, 7)) ?? 0) + count);
  return Array.from(byMonth, ([month, count]) => ({ month, count })).sort((a, b) => b.month.localeCompare(a.month));
}
