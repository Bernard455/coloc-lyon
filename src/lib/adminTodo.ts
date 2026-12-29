/** File « À traiter » de l'équipe : ce qui attend une décision, le plus urgent d'abord. Logique pure. */
import type { ListingFreshness } from "@/lib/listingFreshness";
import type { ListingVisibilityStatus } from "@/lib/listingPermissions";
import type { ReportReason } from "@/lib/listingReports";

/** Motifs qui veulent dire « ce logement n'est plus à louer ». */
const GONE_REASONS: ReportReason[] = ["ALREADY_RENTED", "SOURCE_REMOVED"];

interface TodoListing {
  id: string;
  title: string;
  city: string;
  status: ListingVisibilityStatus;
  sourceUrl: string;
}

export interface TodoReportGroup {
  listing: TodoListing;
  priority: boolean;
  distinctReporters: number;
  reports: { id: string; reason: ReportReason; comment: string | null }[];
}

export interface TodoMessage {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  subject: string;
  message: string;
  createdAt: Date;
}

export type TodoItem =
  | {
      kind: "report";
      listing: TodoListing;
      priority: boolean;
      distinctReporters: number;
      reportIds: string[];
      reasons: ReportReason[];
      comments: string[];
      /** Proposer « Plus disponible » en un clic. */
      suggestUnavailable: boolean;
    }
  | { kind: "review"; listing: TodoListing }
  | ({ kind: "message" } & TodoMessage)
  | { kind: "stale"; listing: TodoListing; freshness: ListingFreshness };

export interface TodoSources {
  reportGroups: TodoReportGroup[]; // déjà triés, prioritaires d'abord
  reviews: TodoListing[]; // suspectes ou en attente de vérification
  messages: TodoMessage[]; // non lus
  stale: (TodoListing & { freshness: ListingFreshness })[]; // en ligne, à reconfirmer
}

/** Une annonce signalée n'apparaît qu'une fois, avec ses signalements. */
export function buildTodo({ reportGroups, reviews, messages, stale }: TodoSources): TodoItem[] {
  const reported = new Set(reportGroups.map((g) => g.listing.id));
  const notReported = <L extends TodoListing>(listings: L[]) => listings.filter((l) => !reported.has(l.id));
  return [
    ...reportGroups.map((g): TodoItem => {
      const reasons = Array.from(new Set(g.reports.map((r) => r.reason)));
      return {
        kind: "report",
        listing: g.listing,
        priority: g.priority,
        distinctReporters: g.distinctReporters,
        reportIds: g.reports.map((r) => r.id),
        reasons,
        comments: g.reports.flatMap((r) => (r.comment ? [r.comment] : [])),
        suggestUnavailable: g.listing.status === "ACTIVE" && reasons.some((r) => GONE_REASONS.includes(r))
      };
    }),
    ...notReported(reviews).map((listing): TodoItem => ({ kind: "review", listing })),
    ...messages.map((m): TodoItem => ({ kind: "message", ...m })),
    ...notReported(stale).map(({ freshness, ...listing }): TodoItem => ({ kind: "stale", listing, freshness }))
  ];
}
