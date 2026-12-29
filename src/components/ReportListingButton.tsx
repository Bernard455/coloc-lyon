"use client";

import { useState } from "react";
import { MAX_REPORT_COMMENT_LENGTH, REPORT_REASONS, REPORT_REASON_LABELS } from "@/lib/listingReports";

/** Bouton et formulaire de signalement d'une annonce, ouverts à tous. */
export function ReportListingButton({ listingId }: { listingId: string }) {
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/listings/${encodeURIComponent(listingId)}/report`, {
        method: "POST",
        body: JSON.stringify({
          reason: form.get("reason"),
          comment: String(form.get("comment") || "") || undefined,
          website: String(form.get("website") || "") || undefined
        })
      });
      if (res.ok) setSent(true);
      else setError((await res.json().catch(() => null))?.error ?? "Le signalement n'a pas pu être envoyé.");
    } catch {
      setError("Erreur réseau, réessaie dans un instant.");
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return <p role="status" className="badge-success mt-4 rounded-lg p-3 text-sm">Merci, l'équipe va vérifier cette annonce.</p>;
  }
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="min-h-[44px] font-semibold underline underline-offset-4">
        Signaler cette annonce
      </button>
    );
  }
  return (
    <form onSubmit={handleSubmit} className="card mt-4 space-y-3 p-4">
      <label className="block text-sm font-medium">
        Motif du signalement
        <select name="reason" required defaultValue="" className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900">
          <option value="" disabled>Choisis un motif</option>
          {REPORT_REASONS.map((r) => <option key={r} value={r}>{REPORT_REASON_LABELS[r]}</option>)}
        </select>
      </label>
      <label className="block text-sm font-medium">
        Commentaire (facultatif)
        <textarea name="comment" rows={2} maxLength={MAX_REPORT_COMMENT_LENGTH} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900" />
      </label>
      {/* Champ piège pour les robots : invisible et ignoré au clavier. */}
      <div className="hidden" aria-hidden="true">
        <label>Ne pas remplir <input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={sending} className="btn-primary px-3 py-1.5 text-xs disabled:opacity-60">{sending ? "Envoi…" : "Envoyer"}</button>
        <button type="button" onClick={() => setOpen(false)} className="btn-secondary px-3 py-1.5 text-xs">Annuler</button>
      </div>
    </form>
  );
}
