"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ThemePicker } from "@/components/ThemePicker";
import { signIn, signOut, useSession } from "next-auth/react";

const MAIN_LINKS = [
  { href: "/#resultats", label: "Logements" },
  { href: "/favoris", label: "Favoris" },
  { href: "/groupes", label: "Mon groupe" },
  { href: "/ajouter", label: "Ajouter un logement" }
];

const MORE_LINKS = [
  { href: "/mes-annonces", label: "Mes annonces" },
  { href: "/comparateur", label: "Comparateur" },
  { href: "/alertes", label: "Alertes" },
  { href: "/dashboard", label: "Tableau de bord" }
];

const TEAM_LINKS = [
  { href: "/admin", label: "À traiter", adminOnly: false },
  { href: "/admin/annonces", label: "Gérer les annonces", adminOnly: false },
  { href: "/admin/signalements", label: "Signalements", adminOnly: false },
  { href: "/admin/messages", label: "Messages", adminOnly: false },
  { href: "/admin/synchronisation", label: "Synchronisation", adminOnly: true },
  { href: "/admin/contenu", label: "Contenu du site", adminOnly: true },
  { href: "/admin/utilisateurs", label: "Utilisateurs", adminOnly: true }
];

const ITEM = "flex min-h-[44px] w-full items-center rounded-xl px-3 text-left font-medium hover:bg-brand-50";

/**
 * En-tête public. Les liens d'équipe ne sont affichés qu'à l'équipe : simple
 * confort, chaque page et chaque route admin vérifie les droits côté serveur.
 */
export function SiteHeader() {
  const { data: session, status } = useSession();
  const [open, setOpen] = useState(false);
  const [team, setTeam] = useState({ isStaff: false, isAdmin: false });
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (status !== "authenticated") return;
    fetch("/api/admin/whoami")
      .then((r) => r.json())
      .then((data) => setTeam({ isStaff: Boolean(data.isStaff), isAdmin: Boolean(data.isAdmin) }))
      .catch(() => {});
  }, [status]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const teamLinks = team.isStaff ? TEAM_LINKS.filter((l) => team.isAdmin || !l.adminOnly) : [];
  const close = () => setOpen(false);

  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
      <Link href="/" className="flex min-h-[44px] items-center font-display text-2xl font-extrabold tracking-tight text-brand-500">
        comparo
      </Link>

      <nav aria-label="Menu principal" className="hidden gap-7 font-semibold md:flex">
        {MAIN_LINKS.map((l) => (
          <Link key={l.href} href={l.href} className="flex min-h-[44px] items-center hover:text-brand-500">
            {l.label}
          </Link>
        ))}
      </nav>

      <div className="flex items-center gap-2">
        {status === "unauthenticated" && (
          <button type="button" onClick={() => signIn("google")} className="btn-outline px-4 sm:px-5">
            Se connecter
          </button>
        )}
        <div ref={menuRef} className="relative">
          <button
            type="button"
            aria-expanded={open}
            aria-controls="menu-site"
            onClick={() => setOpen((o) => !o)}
            className="flex min-h-[44px] items-center gap-2 rounded-full bg-brand-50 px-4 font-semibold text-ink transition hover:bg-brand-100"
          >
            {session?.user?.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={session.user.image} alt="" className="h-6 w-6 rounded-full" />
            )}
            Menu
          </button>
          {open && (
            <div
              id="menu-site"
              className="absolute right-0 z-40 mt-2 max-h-[75vh] w-64 animate-fadeIn overflow-y-auto rounded-xl2 border border-brand-200 bg-surface p-2 shadow-search "
            >
              <div className="md:hidden">
                {MAIN_LINKS.map((l) => (
                  <Link key={l.href} href={l.href} onClick={close} className={ITEM}>{l.label}</Link>
                ))}
              </div>
              {MORE_LINKS.map((l) => (
                <Link key={l.href} href={l.href} onClick={close} className={ITEM}>{l.label}</Link>
              ))}
              {teamLinks.length > 0 && (
                <div className="mt-2 border-t border-brand-200 pt-2">
                  <p className="px-3 py-1 text-sm text-ink-muted">Équipe</p>
                  {teamLinks.map((l) => (
                    <Link key={l.href} href={l.href} onClick={close} className={ITEM}>{l.label}</Link>
                  ))}
                </div>
              )}
              <div className="mt-2 border-t border-brand-200 px-1 pt-2">
                <p className="px-2 pb-2 text-sm text-ink-muted">Affichage</p>
                <ThemePicker />
              </div>
              {status === "authenticated" && (
                <div className="mt-2 border-t border-brand-200 pt-2">
                  <button type="button" onClick={() => signOut()} className={ITEM}>Se déconnecter</button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
