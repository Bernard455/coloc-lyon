"use client";

import Link from "next/link";
import { useEffect } from "react";

export interface ToastState {
  message: string;
  href?: string;
  linkLabel?: string;
  /** Action proposée à la place d'un lien, par exemple « Annuler ». */
  onAction?: () => void;
}

/**
 * Notification de confirmation en bas d'écran, avec un lien ou une action
 * facultative (ex: "Ajouté aux favoris, voir mes favoris"). Se ferme seule
 * après quelques secondes. `raised` la place au-dessus de la barre de comparaison.
 */
export function Toast({ toast, onDismiss, raised = false }: { toast: ToastState | null; onDismiss: () => void; raised?: boolean }) {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onDismiss, 5000);
    return () => clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const linkClass = "min-h-[44px] shrink-0 content-center font-bold text-accent underline underline-offset-4";

  return (
    <div className={`fixed left-1/2 z-50 w-max max-w-[92vw] -translate-x-1/2 ${raised ? "bottom-36 sm:bottom-28" : "bottom-6"}`}>
      <div role="status" className="flex animate-fadeIn items-center gap-4 rounded-2xl bg-ink px-5 py-2 font-semibold text-white shadow-search">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0 fill-accent">
          <path d="M12 20.5S3.5 15.4 3.5 9.3A4.7 4.7 0 0 1 12 6.6a4.7 4.7 0 0 1 8.5 2.7c0 6.1-8.5 11.2-8.5 11.2z" />
        </svg>
        <span className="py-2">{toast.message}</span>
        {toast.onAction ? (
          <button type="button" onClick={() => { toast.onAction?.(); onDismiss(); }} className={linkClass}>{toast.linkLabel ?? "Annuler"}</button>
        ) : toast.href ? (
          <Link href={toast.href} onClick={onDismiss} className={linkClass}>{toast.linkLabel ?? "Voir"}</Link>
        ) : null}
      </div>
    </div>
  );
}
