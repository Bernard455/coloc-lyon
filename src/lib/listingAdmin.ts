/**
 * Logique pure de la gestion des annonces côté équipe (sans dépendance
 * serveur) : effet d'une action sur le statut, filtres du tableau de bord,
 * champs modifiés pour le journal. Testée dans listingAdmin.test.ts.
 */
import {
  ACTION_TARGET_STATUS,
  parseListingStatus,
  type ListingAction,
  type ListingVisibilityStatus
} from "@/lib/listingPermissions";
import { parseFreshness, type ListingFreshness } from "@/lib/listingFreshness";

/** Actions qui changent le statut d'une annonce (hors suppression définitive). */
export type StatusAction = "markUnavailable" | "archive" | "hide" | "restore";

export const STATUS_ACTIONS: StatusAction[] = ["markUnavailable", "archive", "hide", "restore"];

export const STATUS_ACTION_LABELS: Record<StatusAction, string> = {
  markUnavailable: "Marquer « plus disponible »",
  archive: "Archiver",
  hide: "Masquer",
  restore: "Restaurer (remettre en ligne)"
};

export function parseStatusAction(value: unknown): StatusAction | null {
  return typeof value === "string" && (STATUS_ACTIONS as string[]).includes(value) ? (value as StatusAction) : null;
}

export interface StatusUpdate {
  status: ListingVisibilityStatus;
  hiddenAt?: Date | null;
  archivedAt?: Date | null;
}

/**
 * Données à écrire pour une action de statut. Masquer / archiver datent
 * l'opération ; restaurer remet l'annonce en ligne et efface ces dates.
 */
export function statusUpdateForAction(action: StatusAction, now: Date): StatusUpdate {
  const status = ACTION_TARGET_STATUS[action as ListingAction] as ListingVisibilityStatus;
  switch (action) {
    case "hide":
      return { status, hiddenAt: now };
    case "archive":
      return { status, archivedAt: now };
    case "restore":
      return { status, hiddenAt: null, archivedAt: null };
    default:
      return { status };
  }
}

/** Nombre d'annonces par page dans le tableau de bord admin. */
export const ADMIN_PAGE_SIZE = 25;
/** Longueur maximale de la recherche texte. */
export const MAX_SEARCH_LENGTH = 100;

export interface AdminListingQuery {
  status: ListingVisibilityStatus | null;
  source: string | null;
  freshness: ListingFreshness | null;
  q: string | null;
  page: number;
}

/** Lit les filtres du tableau de bord depuis l'URL ; toute valeur invalide est ignorée. */
export function parseAdminListingQuery(params: URLSearchParams, sources: readonly string[]): AdminListingQuery {
  const rawSource = params.get("source");
  const rawQ = (params.get("q") ?? "").trim().slice(0, MAX_SEARCH_LENGTH);
  const rawPage = Number.parseInt(params.get("page") ?? "1", 10);
  return {
    status: parseListingStatus(params.get("status")),
    source: rawSource && sources.includes(rawSource) ? rawSource : null,
    freshness: parseFreshness(params.get("freshness")),
    q: rawQ || null,
    page: Number.isFinite(rawPage) && rawPage >= 1 ? Math.min(rawPage, 10_000) : 1
  };
}

/**
 * Noms des champs qui ont réellement changé (comparaison simple, dates et
 * tableaux comparés par valeur). Sert de métadonnée à l'événement UPDATED.
 */
export function changedFields(before: Record<string, unknown>, after: Record<string, unknown>): string[] {
  const norm = (v: unknown): string => {
    if (v instanceof Date) return v.toISOString();
    if (v === undefined) return "null";
    return JSON.stringify(v);
  };
  return Object.keys(after)
    .filter((key) => after[key] !== undefined && norm(before[key]) !== norm(after[key]))
    .sort();
}
