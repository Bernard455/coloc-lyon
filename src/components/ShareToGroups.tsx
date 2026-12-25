"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

interface GroupOption {
  id: string;
  name: string;
}

/** Partage d'un logement dans un de mes groupes, en un clic. */
export function ShareToGroups({ listingId }: { listingId: string }) {
  const [groups, setGroups] = useState<GroupOption[] | null>(null);
  const [shared, setShared] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/groups")
      .then((r) => r.json())
      .then((data) => setGroups(data.groups ?? []))
      .catch(() => setGroups([]));
  }, []);

  async function share(groupId: string) {
    setError(null);
    const res = await fetch(`/api/groups/${groupId}/favorites`, { method: "POST", body: JSON.stringify({ listingId }) }).catch(() => null);
    if (!res?.ok) {
      setError((await res?.json().catch(() => null))?.error ?? "Le partage n'a pas fonctionné, réessaie.");
      return;
    }
    const data = await res.json().catch(() => null);
    setShared((prev) => ({ ...prev, [groupId]: data?.alreadyShared ? "Déjà dans" : "Envoyé dans" }));
  }

  if (!groups) return <p className="text-ink-muted dark:text-gray-400">Chargement de tes groupes…</p>;
  if (groups.length === 0) {
    return (
      <p>
        Tu n'as pas encore de groupe. <Link href="/groupes" className="font-semibold text-brand-500 underline">Crée-en un</Link> pour partager ce logement avec tes futurs colocataires.
      </p>
    );
  }
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {groups.map((g) => {
          const done = shared[g.id];
          return (
            <button key={g.id} type="button" disabled={Boolean(done)} onClick={() => share(g.id)} className={`chip ${done ? "chip-active" : ""}`}>
              {done ? `${done} ${g.name}` : `Envoyer dans ${g.name}`}
            </button>
          );
        })}
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
