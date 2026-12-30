"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

export interface AdminCounts {
  todo: number;
  reports: number;
  messages: number;
}

/** Menu commun de l'équipe. Masquer un lien est un confort : chaque page vérifie les droits côté serveur. */
export function AdminNav({ counts, isAdmin }: { counts: AdminCounts; isAdmin: boolean }) {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);

  // Téléphone : le menu défile, l'onglet ouvert doit rester visible.
  useEffect(() => {
    const nav = navRef.current;
    const tab = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (nav && tab) nav.scrollLeft += tab.getBoundingClientRect().left - nav.getBoundingClientRect().left - 16;
  }, [pathname]);

  const links = [
    { href: "/admin", label: "À traiter", count: counts.todo },
    { href: "/admin/annonces", label: "Annonces" },
    { href: "/admin/signalements", label: "Signalements", count: counts.reports },
    { href: "/admin/messages", label: "Messages", count: counts.messages },
    ...(isAdmin
      ? [
          { href: "/admin/visites", label: "Visites" },
          { href: "/admin/utilisateurs", label: "Utilisateurs" },
          { href: "/admin/contenu", label: "Contenu du site" },
          { href: "/admin/synchronisation", label: "Synchronisation" }
        ]
      : [])
  ];

  return (
    <header className="border-b border-brand-200">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 pt-3 sm:px-6">
        <p className="flex items-baseline gap-2.5">
          <Link href="/" className="inline-flex min-h-[44px] items-center font-display text-2xl font-extrabold tracking-tight text-brand-500">comparo</Link>
          <span className="font-semibold text-ink-muted">Équipe</span>
        </p>
        <Link href="/" className="inline-flex min-h-[44px] items-center font-semibold text-brand-600 underline underline-offset-4">Voir le site</Link>
      </div>
      <nav ref={navRef} aria-label="Équipe" className="mx-auto max-w-6xl overflow-x-auto [scrollbar-width:none]">
        <ul className="flex w-max gap-6 px-4 sm:px-6">
          {links.map(({ href, label, count }) => {
            const active = href === "/admin" ? pathname === href : pathname.startsWith(href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-[52px] items-center gap-2 whitespace-nowrap border-b-4 pt-1 font-semibold -outline-offset-4 ${active ? "border-brand-500 text-brand-500" : "border-transparent hover:text-brand-500"}`}
                >
                  {label}
                  {count ? <span className="grid h-6 min-w-6 place-items-center rounded-full bg-accent px-1.5 text-sm font-bold text-on-accent">{count}</span> : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}
