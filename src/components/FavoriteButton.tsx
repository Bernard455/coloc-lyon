"use client";

import { useCallback, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { Toast, type ToastState } from "@/components/Toast";

/** Bouton « Ajouter aux favoris » de la page d'une annonce. */
export function FavoriteButton({ listingId, initialFavorite }: { listingId: string; initialFavorite: boolean }) {
  const { status } = useSession();
  const [favorite, setFavorite] = useState(initialFavorite);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const dismiss = useCallback(() => setToast(null), []);

  async function toggle() {
    if (status === "unauthenticated") {
      setToast({ message: "Connecte-toi pour garder tes favoris", linkLabel: "Se connecter", onAction: () => signIn("google", { callbackUrl: window.location.href }) });
      return;
    }
    // La route bascule le favori : deux clics rapides s'annuleraient.
    if (saving) return;
    setSaving(true);
    const res = await fetch("/api/favorites", { method: "POST", body: JSON.stringify({ listingId }) }).catch(() => null);
    const data: { favorited?: boolean } | null = res?.ok ? await res.json().catch(() => null) : null;
    setSaving(false);
    if (typeof data?.favorited !== "boolean") {
      setToast({ message: "Le favori n'a pas pu être enregistré, réessaie" });
      return;
    }
    setFavorite(data.favorited);
    setToast(data.favorited ? { message: "Ajouté aux favoris", href: "/favoris", linkLabel: "Voir mes favoris" } : { message: "Retiré des favoris" });
  }

  return (
    <>
      <button type="button" onClick={toggle} aria-pressed={favorite} className="btn-outline min-h-[48px] rounded-2xl px-2">
        <svg aria-hidden="true" viewBox="0 0 24 24" className={`h-5 w-5 shrink-0 stroke-ink ${favorite ? "fill-accent motion-safe:animate-pop" : "fill-none"}`} strokeWidth="2" strokeLinejoin="round">
          <path d="M12 20.5S3.5 15.4 3.5 9.3A4.7 4.7 0 0 1 12 6.6a4.7 4.7 0 0 1 8.5 2.7c0 6.1-8.5 11.2-8.5 11.2z" />
        </svg>
        {favorite ? "En favori" : "Favori"}
      </button>
      <Toast toast={toast} onDismiss={dismiss} raised />
    </>
  );
}
