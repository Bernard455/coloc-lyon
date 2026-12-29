"use client";

import { useEffect, useState } from "react";
import { ADMIN_FIELD, AdminPage } from "@/components/AdminPage";

interface FaqItem {
  q: string;
  a: string;
}

interface SiteContentData {
  ownerName: string;
  ownerAddress: string;
  ownerEmail: string;
  ownerPhone: string;
  tagline: string;
  brandName: string;
  faqItems: FaqItem[];
  legalUpdatedAt: string;
}

export default function AdminContenuPage() {
  const [content, setContent] = useState<SiteContentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/site-content")
      .then((r) => r.json())
      .then((data) => setContent(data.content))
      .finally(() => setLoading(false));
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!content) return;
    setSaving(true);
    setSaved(false);
    setError(null);
    const res = await fetch("/api/admin/site-content", {
      method: "POST",
      body: JSON.stringify(content)
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setSaving(false);
    // En cas d'échec, la saisie reste à l'écran.
    if (!res?.ok || !data?.content) {
      setError("Le contenu n'a pas été enregistré, réessaie.");
      return;
    }
    setContent(data.content);
    setSaved(true);
  }

  function updateFaqItem(index: number, field: "q" | "a", value: string) {
    if (!content) return;
    const faqItems = content.faqItems.map((item, i) => (i === index ? { ...item, [field]: value } : item));
    setContent({ ...content, faqItems });
  }

  function addFaqItem() {
    if (!content) return;
    setContent({ ...content, faqItems: [...content.faqItems, { q: "", a: "" }] });
  }

  function removeFaqItem(index: number) {
    if (!content) return;
    setContent({ ...content, faqItems: content.faqItems.filter((_, i) => i !== index) });
  }

  function moveFaqItem(index: number, direction: -1 | 1) {
    if (!content) return;
    const target = index + direction;
    if (target < 0 || target >= content.faqItems.length) return;
    const faqItems = [...content.faqItems];
    [faqItems[index], faqItems[target]] = [faqItems[target], faqItems[index]];
    setContent({ ...content, faqItems });
  }

  if (loading || !content) {
    return <AdminPage title="Contenu du site" narrow><p className="text-ink-muted">Chargement…</p></AdminPage>;
  }

  return (
    <AdminPage title="Contenu du site" narrow intro="Textes de l'accueil, coordonnées des mentions légales et questions fréquentes de la page Aide.">
      <form onSubmit={handleSubmit} className="space-y-10">
        <div className="space-y-5">
          <label className="block font-semibold">
            Nom affiché sur le site
            <input
              value={content.brandName}
              onChange={(e) => setContent({ ...content, brandName: e.target.value })}
              className={ADMIN_FIELD}
            />
          </label>
          <label className="block font-semibold">
            Phrase affichée sur la page d'accueil
            <input
              value={content.tagline}
              onChange={(e) => setContent({ ...content, tagline: e.target.value })}
              className={ADMIN_FIELD}
            />
          </label>
          <label className="block font-semibold">
            Nom / raison sociale
            <input
              value={content.ownerName}
              onChange={(e) => setContent({ ...content, ownerName: e.target.value })}
              className={ADMIN_FIELD}
            />
          </label>
          <label className="block font-semibold">
            Adresse
            <input
              value={content.ownerAddress}
              onChange={(e) => setContent({ ...content, ownerAddress: e.target.value })}
              className={ADMIN_FIELD}
            />
          </label>
          <label className="block font-semibold">
            Email de contact légal
            <input
              type="email"
              value={content.ownerEmail}
              onChange={(e) => setContent({ ...content, ownerEmail: e.target.value })}
              className={ADMIN_FIELD}
            />
          </label>
          <label className="block font-semibold">
            Téléphone (facultatif)
            <input
              value={content.ownerPhone}
              onChange={(e) => setContent({ ...content, ownerPhone: e.target.value })}
              className={ADMIN_FIELD}
            />
          </label>
          <label className="block font-semibold">
            Date de dernière mise à jour légale (Confidentialité &amp; CGU)
            <input
              type="date"
              value={content.legalUpdatedAt}
              onChange={(e) => setContent({ ...content, legalUpdatedAt: e.target.value })}
              className={ADMIN_FIELD}
            />
          </label>
        </div>

        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="title-display text-2xl">Questions fréquentes</h2>
            <button type="button" onClick={addFaqItem} className="btn-outline">Ajouter une question</button>
          </div>

          {content.faqItems.length === 0 && (
            <p className="text-ink-muted">Aucune question pour l'instant.</p>
          )}

          {content.faqItems.map((item, index) => (
            <div key={index} className="space-y-4 rounded-xl2 border border-brand-200 p-5">
                <label className="block font-semibold">
                  Question
                  <input
                    value={item.q}
                    onChange={(e) => updateFaqItem(index, "q", e.target.value)}
                    className={ADMIN_FIELD}
                  />
                </label>
              <label className="block font-semibold">
                Réponse
                <textarea
                  value={item.a}
                  onChange={(e) => updateFaqItem(index, "a", e.target.value)}
                  rows={3}
                  className={ADMIN_FIELD}
                />
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => moveFaqItem(index, -1)} disabled={index === 0} aria-label={`Monter la question ${index + 1}`} className="btn-outline disabled:opacity-40">Monter</button>
                <button type="button" onClick={() => moveFaqItem(index, 1)} disabled={index === content.faqItems.length - 1} aria-label={`Descendre la question ${index + 1}`} className="btn-outline disabled:opacity-40">Descendre</button>
                <button type="button" onClick={() => removeFaqItem(index)} aria-label={`Supprimer la question ${index + 1}`} className="min-h-[44px] px-3 font-semibold text-red-700 underline underline-offset-4">Supprimer</button>
              </div>
            </div>
          ))}
        </div>

        <button type="submit" disabled={saving} className="btn-primary w-full disabled:opacity-60">
          {saving ? "Enregistrement…" : "Enregistrer"}
        </button>
        {saved && <p role="status" className="badge-success rounded-2xl p-4 font-semibold">Contenu enregistré.</p>}
        {error && <p role="alert" className="badge-danger rounded-2xl p-4 font-semibold">{error}</p>}
      </form>
    </AdminPage>
  );
}