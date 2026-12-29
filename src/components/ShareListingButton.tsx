"use client";

import { useRef, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { ShareToGroups } from "@/components/ShareToGroups";

/** Bouton « Envoyer au groupe » : ouvre une fenêtre avec les groupes de la personne. */
export function ShareListingButton({ listingId, title, className }: { listingId: string; title: string; className: string }) {
  const { status } = useSession();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false); // les groupes ne sont chargés qu'à l'ouverture

  function show() {
    setOpen(true);
    dialogRef.current?.showModal();
  }

  return (
    <>
      <button type="button" onClick={show} aria-label={`Envoyer au groupe : ${title}`} className={className}>
        Envoyer au groupe
      </button>
      <dialog
        ref={dialogRef}
        onClose={() => setOpen(false)}
        onClick={(e) => {
          if (e.target === dialogRef.current) dialogRef.current?.close();
        }}
        aria-label="Envoyer ce logement à un groupe"
        className="w-[min(92vw,460px)] rounded-xl2 bg-surface p-0 text-left text-ink backdrop:bg-black/60"
      >
        <div className="p-7">
          <p className="font-display text-2xl font-bold tracking-tight">Envoyer au groupe</p>
          <p className="mb-5 mt-1 break-words text-ink-muted">{title}</p>
          {open && status === "authenticated" && <ShareToGroups listingId={listingId} />}
          {open && status === "unauthenticated" && (
            <>
              <p className="mb-4">Connecte-toi pour partager ce logement avec tes futurs colocataires.</p>
              <button type="button" onClick={() => signIn("google", { callbackUrl: window.location.href })} className="btn-accent">Se connecter avec Google</button>
            </>
          )}
          <button type="button" onClick={() => dialogRef.current?.close()} className="mt-6 block min-h-[44px] font-semibold underline underline-offset-4">Fermer</button>
        </div>
      </dialog>
    </>
  );
}
