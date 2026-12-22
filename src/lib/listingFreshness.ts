/**
 * Fiabilité d'une annonce selon le temps écoulé depuis le dernier « signe
 * de vie » et les signalements (logique pure). La fiabilité est distincte
 * du statut : ces règles ne masquent, n'archivent et ne suppriment JAMAIS
 * une annonce, elles avertissent les visiteurs et l'équipe.
 */
export type ListingFreshness = "OK" | "TO_VERIFY" | "LIKELY_OBSOLETE";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Jours sans signe de vie avant « à vérifier ». */
export const TO_VERIFY_AFTER_DAYS = 45;
/** Jours sans signe de vie avant « probablement obsolète ». */
export const LIKELY_OBSOLETE_AFTER_DAYS = 90;
/** Intervalle de réexamen une fois le dernier seuil dépassé. */
export const RECHECK_DAYS = 30;
/** Nombre maximal d'annonces examinées par passage quotidien. */
export const FRESHNESS_BATCH_SIZE = 100;

export const FRESHNESS_LABELS: Record<ListingFreshness, string> = {
  OK: "À jour",
  TO_VERIFY: "À vérifier",
  LIKELY_OBSOLETE: "Probablement obsolète"
};

export function parseFreshness(value: unknown): ListingFreshness | null {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(FRESHNESS_LABELS, value) ? (value as ListingFreshness) : null;
}

/** Avertissement affiché aux visiteurs sur une annonce en ligne, ou null. */
export function freshnessNotice(freshness: ListingFreshness): string | null {
  if (freshness !== "LIKELY_OBSOLETE") return null;
  return `Cette annonce n'a pas été confirmée depuis plus de ${LIKELY_OBSOLETE_AFTER_DAYS} jours : le logement n'est peut-être plus disponible.`;
}

export interface FreshnessInput {
  createdAt: Date;
  /** Dernière confirmation (équipe ou source partenaire), null si jamais confirmée. */
  lastVerifiedAt: Date | null;
  /** Seuil de signalements atteint (voir isPriorityReport). */
  priorityReports: boolean;
}

export interface FreshnessResult {
  freshness: ListingFreshness;
  nextCheckAt: Date;
}

/** Fiabilité actuelle et date du prochain examen utile. */
export function evaluateFreshness(input: FreshnessInput, now: Date): FreshnessResult {
  const lastSign = (input.lastVerifiedAt ?? input.createdAt).getTime();
  const verifyAt = lastSign + TO_VERIFY_AFTER_DAYS * DAY_MS;
  const obsoleteAt = lastSign + LIKELY_OBSOLETE_AFTER_DAYS * DAY_MS;
  const t = now.getTime();

  if (t >= obsoleteAt) {
    return { freshness: "LIKELY_OBSOLETE", nextCheckAt: new Date(t + RECHECK_DAYS * DAY_MS) };
  }
  if (t >= verifyAt) return { freshness: "TO_VERIFY", nextCheckAt: new Date(obsoleteAt) };
  return { freshness: input.priorityReports ? "TO_VERIFY" : "OK", nextCheckAt: new Date(verifyAt) };
}
