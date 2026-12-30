"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { viewedPage, viewSource } from "@/lib/pageViews";

// Gardé seulement tant que l'onglet est ouvert, pour ne pas compter deux fois la même page.
let lastPath: string | null = null;

/** Ajoute 1 au total de la page ouverte. Rien n'est écrit ni gardé dans le navigateur. */
export function PageViewCounter() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname === lastPath) return;
    const firstPage = lastPath === null;
    lastPath = pathname;
    const view = viewedPage(pathname);
    if (!view || navigator.webdriver) return;
    const source = firstPage ? viewSource(document.referrer, location.host) ?? undefined : undefined;
    fetch("/api/views", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...view, source }),
      keepalive: true
    }).catch(() => {}); // Un comptage raté ne doit jamais gêner la visite.
  }, [pathname]);

  return null;
}
