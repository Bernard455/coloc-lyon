/**
 * Logique pure des signalements d'annonces (sans dépendance serveur) :
 * motifs, validation, limites anti-abus et seuil d'alerte. Un signalement
 * ne change JAMAIS le statut d'une annonce : il remonte dans la file des
 * modérateurs, qui décident.
 */
import { z } from "zod";

export const REPORT_REASONS = [
  "ALREADY_RENTED",
  "SOURCE_REMOVED",
  "BROKEN_LINK",
  "WRONG_INFO",
  "DUPLICATE",
  "OTHER"
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  ALREADY_RENTED: "Logement déjà loué",
  SOURCE_REMOVED: "Annonce supprimée du site d'origine",
  BROKEN_LINK: "Lien incorrect",
  WRONG_INFO: "Informations erronées",
  DUPLICATE: "Annonce en double",
  OTHER: "Autre"
};

export type ReportStatus = "PENDING" | "RESOLVED" | "DISMISSED";

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  PENDING: "À traiter",
  RESOLVED: "Traité",
  DISMISSED: "Rejeté"
};

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export const MAX_REPORT_COMMENT_LENGTH = 500;
/** Nombre maximal de signalements par heure et par empreinte. */
export const MAX_REPORTS_PER_HOUR = 5;
/** Une même empreinte ne peut signaler une même annonce qu'une fois par période. */
export const SAME_LISTING_WINDOW_MS = DAY_MS;
/** Seuil « prioritaire » : personnes distinctes sur la période. */
export const ALERT_DISTINCT_REPORTERS = 3;
export const ALERT_WINDOW_MS = 7 * DAY_MS;
/** Les empreintes sont effacées après cette durée. */
export const FINGERPRINT_RETENTION_MS = 30 * DAY_MS;

export const reportInputSchema = z.object({
  reason: z.enum(REPORT_REASONS),
  comment: z.string().trim().max(MAX_REPORT_COMMENT_LENGTH).optional(),
  /** Champ piège, invisible pour un humain : rempli = robot. */
  website: z.string().max(500).optional()
});

export function isHoneypotFilled(input: { website?: string }): boolean {
  return Boolean(input.website?.trim());
}

export interface PastReport {
  listingId: string;
  reporterHash: string | null;
  createdAt: Date;
}

export type ReportLimit = "OK" | "ALREADY_REPORTED" | "TOO_MANY";

/** past : signalements récents de la MÊME empreinte (24 h suffisent). */
export function checkReportLimits(past: PastReport[], listingId: string, now: Date): ReportLimit {
  const age = (r: PastReport) => now.getTime() - r.createdAt.getTime();
  if (past.some((r) => r.listingId === listingId && age(r) < SAME_LISTING_WINDOW_MS)) return "ALREADY_REPORTED";
  if (past.filter((r) => age(r) < HOUR_MS).length >= MAX_REPORTS_PER_HOUR) return "TOO_MANY";
  return "OK";
}

/** Personnes distinctes ayant signalé pendant la période d'alerte. */
export function countDistinctReporters(reports: PastReport[], now: Date): number {
  const recent = reports.filter((r) => r.reporterHash && now.getTime() - r.createdAt.getTime() < ALERT_WINDOW_MS);
  return new Set(recent.map((r) => r.reporterHash)).size;
}

/** Vrai si l'annonce doit passer en tête de la file de modération. */
export function isPriorityReport(reports: PastReport[], now: Date): boolean {
  return countDistinctReporters(reports, now) >= ALERT_DISTINCT_REPORTERS;
}

/** Date avant laquelle les empreintes doivent être effacées. */
export function fingerprintCutoff(now: Date): Date {
  return new Date(now.getTime() - FINGERPRINT_RETENTION_MS);
}

export interface QueuedReport extends PastReport {
  id: string;
}

export interface ReportGroup<R extends QueuedReport> {
  listingId: string;
  reports: R[];
  distinctReporters: number;
  priority: boolean;
}

/**
 * File de modération : un groupe par annonce, les prioritaires d'abord,
 * puis les plus anciens signalements en attente.
 */
export function groupReportsByListing<R extends QueuedReport>(reports: R[], now: Date): ReportGroup<R>[] {
  const byListing = new Map<string, R[]>();
  for (const r of reports) byListing.set(r.listingId, [...(byListing.get(r.listingId) ?? []), r]);
  const oldest = (g: ReportGroup<R>) => Math.min(...g.reports.map((r) => r.createdAt.getTime()));
  return Array.from(byListing, ([listingId, list]) => ({
    listingId,
    reports: list,
    distinctReporters: countDistinctReporters(list, now),
    priority: isPriorityReport(list, now)
  })).sort((a, b) => Number(b.priority) - Number(a.priority) || oldest(a) - oldest(b));
}
