"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { HouseIllustration } from "@/components/HouseIllustration";
import { SiteHeader } from "@/components/SiteHeader";
import { readInviteCode } from "@/lib/groupView";

interface GroupSummary {
  id: string;
  name: string;
  _count: { members: number; favorites: number };
}

const FIELD = "mt-2 min-h-[48px] w-full rounded-2xl border-2 border-brand-200 bg-white px-4 text-ink";

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

export default function GroupsPage() {
  const { status } = useSession();
  const [groups, setGroups] = useState<GroupSummary[] | null>(null);
  const [newGroupName, setNewGroupName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function loadGroups() {
    fetch("/api/groups")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error())))
      .then((data) => setGroups(data.groups ?? []))
      .catch(() => setError("Tes groupes n'ont pas pu être chargés. Actualise la page."));
  }

  useEffect(() => {
    // Lien d'invitation : le code est déjà rempli, la personne n'a qu'à confirmer.
    setJoinCode(new URLSearchParams(window.location.search).get("code") ?? "");
  }, []);

  useEffect(() => {
    if (status === "authenticated") loadGroups();
  }, [status]);

  async function send(url: string, body: Record<string, string>, fallback: string, done: () => void) {
    setBusy(true);
    setError(null);
    const res = await fetch(url, { method: "POST", body: JSON.stringify(body) }).catch(() => null);
    if (res?.ok) {
      done();
      loadGroups();
    } else {
      setError((await res?.json().catch(() => null))?.error ?? fallback);
    }
    setBusy(false);
  }

  return (
    <>
      <SiteHeader />
      <main>
        <section className="overflow-hidden bg-brand-500 text-white">
          <div className="mx-auto grid max-w-6xl items-end gap-6 px-4 pt-10 sm:px-6 md:grid-cols-[1.2fr_1fr]">
            <div className="pb-10 md:pb-16">
              <h1 className="font-display text-5xl font-bold leading-none tracking-tight sm:text-6xl">Ta bande, vos logements</h1>
              <p className="mt-4 max-w-[44ch] text-lg">Rassemblez vos trouvailles au même endroit, comparez le loyer de chacun et décidez ensemble.</p>
              {joinCode && status === "unauthenticated" && <p className="mt-4 font-bold">Tu as reçu une invitation : connecte-toi pour rejoindre le groupe.</p>}
              {status === "unauthenticated" && (
                <button type="button" onClick={() => signIn("google", { callbackUrl: window.location.href })} className="btn-accent mt-6">
                  Se connecter avec Google
                </button>
              )}
            </div>
            <HouseIllustration people={6} className="mx-auto w-full max-w-[380px]" />
          </div>
        </section>

        {status === "authenticated" && (
          <div className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-6">
            {error && <p role="alert" className="mb-6 font-semibold text-red-600">{error}</p>}
            {!groups && !error && <p className="text-ink-muted">Chargement…</p>}

            {groups && groups.length > 0 && (
              <section className="mb-12">
                <h2 className="title-display mb-5 text-3xl">{groups.length > 1 ? "Mes groupes" : "Mon groupe"}</h2>
                <ul className="grid gap-5 md:grid-cols-2">
                  {groups.map((g) => (
                    <li key={g.id}>
                      <Link
                        href={`/groupes/${g.id}`}
                        className="flex min-h-[190px] items-end justify-between gap-4 overflow-hidden rounded-xl2 pl-7 transition hover:shadow-search motion-safe:hover:-translate-y-1 bg-brand-500 text-white"
                      >
                        <span className="min-w-0 self-center py-6">
                          <span className="block break-words font-display text-3xl font-bold leading-tight tracking-tight">{g.name}</span>
                          <span className="mt-2 block text-lg">{plural(g._count.members, "membre")}, {plural(g._count.favorites, "logement")}</span>
                        </span>
                        <HouseIllustration people={g._count.members} className="w-[44%] max-w-[210px] shrink-0" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {groups && (
              <section className="grid gap-5 md:grid-cols-2">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    send("/api/groups", { name: newGroupName.trim() }, "Le groupe n'a pas été créé, réessaie.", () => setNewGroupName(""));
                  }}
                  className="rounded-xl2 bg-brand-50 p-7 text-ink"
                >
                  <h2 className="font-display text-2xl font-bold tracking-tight">Créer un groupe</h2>
                  <label className="mt-4 block font-semibold">
                    Nom du groupe
                    <input value={newGroupName} onChange={(e) => setNewGroupName(e.target.value)} required maxLength={80} pattern=".*\S.*" placeholder="Coloc 2027" className={FIELD} />
                  </label>
                  <button type="submit" disabled={busy} className="btn-accent mt-4 disabled:opacity-60">Créer le groupe</button>
                </form>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    send("/api/groups/join", { inviteCode: readInviteCode(joinCode) }, "Tu n'as pas pu rejoindre ce groupe.", () => {
                      setJoinCode("");
                      window.history.replaceState(null, "", "/groupes");
                    });
                  }}
                  className="rounded-xl2 border-2 border-brand-200 p-7 dark:border-gray-700"
                >
                  <h2 className="font-display text-2xl font-bold tracking-tight">Rejoindre un groupe</h2>
                  <label className="mt-4 block font-semibold">
                    Lien ou code d'invitation
                    <input value={joinCode} onChange={(e) => setJoinCode(e.target.value)} required className={FIELD} />
                  </label>
                  <button type="submit" disabled={busy} className="btn-outline mt-4 disabled:opacity-60">Rejoindre</button>
                </form>
              </section>
            )}
          </div>
        )}
      </main>
    </>
  );
}
