"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminPage, ViewSwitch } from "@/components/AdminPage";

interface Message {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  subject: string;
  message: string;
  read: boolean;
  archived: boolean;
  createdAt: string;
}

export default function AdminMessagesPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [showArchived, setShowArchived] = useState(false);

  function load() {
    fetch("/api/admin/messages")
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((data) => setMessages(data.messages ?? []))
      .catch(() => setError("Impossible de charger les messages."))
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  async function updateMessage(id: string, patch: Partial<Message>) {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
    setError(null);
    const res = await fetch(`/api/admin/messages/${id}`, { method: "PATCH", body: JSON.stringify(patch) }).catch(() => null);
    if (!res?.ok) {
      load();
      setError("Le changement n'a pas été enregistré, réessaie.");
      return;
    }
    router.refresh(); // compteurs du menu
  }

  const visible = messages.filter((m) => (showArchived ? m.archived : !m.archived));
  const unreadCount = messages.filter((m) => !m.read && !m.archived).length;

return (
    <AdminPage
      title="Messages"
      intro={unreadCount > 0 ? `${unreadCount} message${unreadCount > 1 ? "s" : ""} non lu${unreadCount > 1 ? "s" : ""}.` : undefined}
      action={<ViewSwitch label="Messages affichés" value={showArchived ? "archived" : "inbox"} onChange={(v) => setShowArchived(v === "archived")} options={[{ value: "inbox", label: "Reçus" }, { value: "archived", label: "Archivés" }]} />}
    >
      {error && <p role="alert" className="badge-danger mb-4 rounded-2xl p-4 font-semibold">{error}</p>}
      {loading && <p className="text-ink-muted">Chargement…</p>}
      {!loading && !error && visible.length === 0 && <p className="text-lg text-ink-muted">{showArchived ? "Aucun message archivé." : "Aucun message pour l'instant."}</p>}

      <ul>
        {visible.map((m) => (
          <li key={m.id} className="border-t border-brand-200 py-5 last:border-b">
            {!m.read && !m.archived && <span className="badge badge-warning mb-2 text-sm">Non lu</span>}
            <h2 className="break-words text-lg font-bold">{m.subject}</h2>
            <p className="break-words text-ink-muted">{m.firstName} {m.lastName}, {m.email}, {new Date(m.createdAt).toLocaleString("fr-FR")}</p>
            <p className="mt-3 max-w-[66ch] whitespace-pre-line break-words">{m.message}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <a href={`mailto:${m.email}`} className="btn-primary">Répondre par email</a>
              {!m.archived && <button type="button" onClick={() => updateMessage(m.id, { read: !m.read })} className="btn-outline">{m.read ? "Marquer non lu" : "Marquer lu"}</button>}
              <button type="button" onClick={() => updateMessage(m.id, { archived: !m.archived })} className="btn-outline">{m.archived ? "Désarchiver" : "Archiver"}</button>
            </div>
          </li>
        ))}
      </ul>
    </AdminPage>
  );
}
