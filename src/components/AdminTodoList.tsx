"use client";

import Link from "next/link";
import { AdminListingLinks } from "@/components/AdminListingLinks";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { TodoItem } from "@/lib/adminTodo";
import { LIKELY_OBSOLETE_AFTER_DAYS, TO_VERIFY_AFTER_DAYS } from "@/lib/listingFreshness";
import { LISTING_STATUS_LABELS } from "@/lib/listingPermissions";
import { REPORT_REASON_LABELS } from "@/lib/listingReports";

/** Envoie une demande à l'API ; renvoie un message d'erreur, ou null. `alreadyDone` : code qui veut dire « déjà fait ». */
async function send(url: string, method: string, body: unknown, alreadyDone?: number): Promise<string | null> {
  const res = await fetch(url, { method, body: JSON.stringify(body) }).catch(() => null);
  if (!res) return "Erreur réseau, réessaie dans un instant.";
  if (res.ok || res.status === alreadyDone) return null;
  return (await res.json().catch(() => null))?.error ?? "Action refusée";
}

const listingAction = (id: string, action: string, reason?: string) =>
  send(`/api/admin/listings/${encodeURIComponent(id)}/action`, "POST", { action, reason });

async function closeReports(ids: string[], status: "RESOLVED" | "DISMISSED"): Promise<string | null> {
  // 409 : une autre personne de l'équipe l'a déjà traité.
  const errors = await Promise.all(ids.map((id) => send(`/api/admin/reports/${encodeURIComponent(id)}`, "PATCH", { status }, 409)));
  return errors.find((e) => e !== null) ?? null;
}

type Action = { label: string; done: string; run: () => Promise<string | null> };

function describe(item: TodoItem): { key: string; badge: string; tone: string; title: string; detail: string; quotes: string[]; actions: Action[] } {
  switch (item.kind) {
    case "report": {
      const { listing, reportIds } = item;
      const reasons = item.reasons.map((r) => REPORT_REASON_LABELS[r].toLowerCase()).join(", ");
      const people = item.distinctReporters > 1 ? `signalée par ${item.distinctReporters} personnes` : "signalée";
      const dismiss: Action = { label: "Rejeter", done: "Signalement rejeté.", run: () => closeReports(reportIds, "DISMISSED") };
      return {
        key: `report-${listing.id}`,
        badge: item.priority ? "Signalement prioritaire" : "Signalement",
        tone: item.priority ? "badge-danger" : "badge-warning",
        title: listing.title,
        detail: `${listing.city}, ${people} : ${reasons}${listing.status === "ACTIVE" ? "" : ` (annonce : ${LISTING_STATUS_LABELS[listing.status].toLowerCase()})`}`,
        quotes: item.comments,
        actions: item.suggestUnavailable
          ? [
              {
                label: "Plus disponible",
                done: "Annonce retirée des résultats, signalement traité.",
                run: async () => (await listingAction(listing.id, "markUnavailable", "Suite à un signalement")) ?? closeReports(reportIds, "RESOLVED")
              },
              dismiss
            ]
          : [{ label: "Traité", done: "Signalement traité.", run: () => closeReports(reportIds, "RESOLVED") }, dismiss]
      };
    }
    case "review":
      return {
        key: `review-${item.listing.id}`, badge: LISTING_STATUS_LABELS[item.listing.status], tone: "badge-danger",
        title: item.listing.title, detail: `${item.listing.city}, cachée aux visiteurs tant que tu n'as pas décidé`, quotes: [], actions: []
      };
    case "message": {
      const url = `/api/admin/messages/${encodeURIComponent(item.id)}`;
      const date = new Date(item.createdAt).toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
      return {
        key: `message-${item.id}`, badge: "Message", tone: "bg-brand-50 text-ink", title: item.subject,
        detail: `${item.firstName} ${item.lastName}, ${date}`, quotes: [item.message],
        actions: [
          { label: "Marquer lu", done: "Message marqué comme lu.", run: () => send(url, "PATCH", { read: true }) },
          { label: "Archiver", done: "Message archivé.", run: () => send(url, "PATCH", { archived: true }) }
        ]
      };
    }
    case "stale": {
      const days = item.freshness === "LIKELY_OBSOLETE" ? LIKELY_OBSOLETE_AFTER_DAYS : TO_VERIFY_AFTER_DAYS;
      return {
        key: `stale-${item.listing.id}`, badge: "Annonce à vérifier", tone: "badge-warning", title: item.listing.title,
        detail: `${item.listing.city}, pas confirmée depuis plus de ${days} jours`, quotes: [],
        actions: [
          { label: "Toujours disponible", done: "Annonce confirmée.", run: () => listingAction(item.listing.id, "confirmAvailable") },
          { label: "Plus disponible", done: "Annonce retirée des résultats.", run: () => listingAction(item.listing.id, "markUnavailable") }
        ]
      };
    }
  }
}

/** File « À traiter » : chaque action passe par les mêmes routes, droits et historique que les autres pages. */
export function AdminTodoList({ items }: { items: TodoItem[] }) {
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const busy = sending || refreshing;

  async function run(action: Action) {
    setSending(true);
    setNotice(null);
    const error = await action.run();
    setSending(false);
    setNotice(error ? { ok: false, text: error } : { ok: true, text: action.done });
    startRefresh(() => router.refresh());
  }

  return (
    <>
      {notice && (
        <div className="sticky top-3 z-10 mb-4 rounded-2xl bg-surface shadow-card">
          <p role={notice.ok ? "status" : "alert"} className={`rounded-2xl p-4 font-semibold ${notice.ok ? "badge-success" : "badge-danger"}`}>{notice.text}</p>
        </div>
      )}
      {items.some((i) => i.kind === "report") && (
        <p className="mb-6 max-w-[66ch] text-ink-muted">Pour un signalement : «&nbsp;Traité&nbsp;» s'il était juste et que tu as fait le nécessaire, «&nbsp;Rejeter&nbsp;» s'il n'était pas justifié.</p>
      )}
      <ul className="border-t border-brand-200">
        {items.map((item) => {
          const row = describe(item);
          return (
            <li key={row.key} className="border-b border-brand-200 py-5 lg:flex lg:items-center lg:justify-between lg:gap-8">
              <div className="min-w-0">
                <span className={`badge text-sm ${row.tone}`}>{row.badge}</span>
                <h2 className="mt-2 break-words text-lg font-bold">{row.title}</h2>
                <p className="text-ink-muted">{row.detail}</p>
                {row.quotes.map((q, i) => (
                  <p key={i} className="mt-2 line-clamp-4 max-w-[66ch] whitespace-pre-line break-words">«&nbsp;{q}&nbsp;»</p>
                ))}
                {item.kind !== "message" && <AdminListingLinks listing={item.listing} />}
              </div>
              <div className="mt-3.5 flex shrink-0 flex-wrap gap-2 lg:mt-0">
                {item.kind === "message" && <a href={`mailto:${item.email}`} className="btn-primary">Répondre par email</a>}
                {row.actions.map((a, i) => (
                  <button key={a.label} type="button" disabled={busy} aria-label={`${a.label} : ${row.title}`} onClick={() => run(a)} className={`disabled:opacity-50 ${i === 0 && item.kind !== "message" ? "btn-primary" : "btn-outline"}`}>
                    {a.label}
                  </button>
                ))}
                {item.kind !== "message" && (
                  <Link href={`/admin/annonces/${item.listing.id}`} aria-label={`Gérer : ${row.title}`} className={item.kind === "review" ? "btn-primary" : "btn-outline"}>Gérer</Link>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
