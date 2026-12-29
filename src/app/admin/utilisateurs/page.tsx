"use client";

import { useEffect, useState } from "react";
import { ADMIN_FIELD, AdminPage } from "@/components/AdminPage";
import { ROLES, ROLE_LABELS, type AppRole } from "@/lib/roles";

interface UserRow {
  id: string;
  name: string | null;
  email: string;
  role: AppRole;
  createdAt: string;
  isEnvAdmin: boolean;
}

export default function AdminUtilisateursPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/admin/users")
      .then((r) => r.json())
      .then((data) => {
        setUsers(data.users ?? []);
        setCurrentUserId(data.currentUserId ?? null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function changeRole(userId: string, role: AppRole) {
    setSavingId(userId);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, role })
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: "error", text: data.error ?? "Une erreur est survenue." });
      } else {
        setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role } : u)));
        setMessage({ type: "ok", text: "Rôle mis à jour." });
      }
    } catch {
      setMessage({ type: "error", text: "Erreur réseau, réessaie dans un instant." });
    } finally {
      setSavingId(null);
    }
  }

if (loading) return <AdminPage title="Utilisateurs" narrow><p className="text-ink-muted">Chargement…</p></AdminPage>;

  return (
    <AdminPage title="Utilisateurs" narrow intro="Une personne apparaît ici après sa première connexion. Un changement de rôle s'applique tout de suite.">
      <dl className="mb-8 space-y-3 rounded-xl2 bg-brand-50 p-5">
        <div><dt className="font-bold">Administrateur</dt><dd>Accès complet : contenu du site, synchronisation, rôles, messages, annonces.</dd></div>
        <div><dt className="font-bold">Modérateur</dt><dd>Messages, signalements, ajout et gestion des annonces.</dd></div>
        <div><dt className="font-bold">Utilisateur</dt><dd>Aucun accès aux pages de l'équipe.</dd></div>
      </dl>

      {message && <p role={message.type === "ok" ? "status" : "alert"} className={`mb-4 rounded-2xl p-4 font-semibold ${message.type === "ok" ? "badge-success" : "badge-danger"}`}>{message.text}</p>}
      {users.length === 0 && <p className="text-lg text-ink-muted">Aucun utilisateur pour l'instant.</p>}

      <ul>
        {users.map((user) => {
          const isSelf = user.id === currentUserId;
          const locked = isSelf || user.isEnvAdmin;
          return (
            <li key={user.id} className="flex flex-wrap items-center justify-between gap-4 border-t border-brand-200 py-4 last:border-b">
              <div className="min-w-0">
                <p className="break-words text-lg font-bold">{user.name || "Sans nom"}</p>
                <p className="break-words text-ink-muted">{user.email}</p>
                {locked && (
                  <p className="mt-1.5 flex flex-wrap gap-1.5">
                    {isSelf && <span className="badge badge-success text-sm">C'est toi</span>}
                    {user.isEnvAdmin && <span className="badge badge-warning text-sm">Admin via ADMIN_EMAILS</span>}
                  </p>
                )}
              </div>
              <select
                aria-label={`Rôle de ${user.name || user.email}`}
                value={user.isEnvAdmin ? "ADMIN" : user.role}
                disabled={locked || savingId === user.id}
                onChange={(e) => changeRole(user.id, e.target.value as AppRole)}
                className={`${ADMIN_FIELD} sm:w-56 disabled:opacity-60`}
              >
                {ROLES.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
              </select>
            </li>
          );
        })}
      </ul>
    </AdminPage>
  );
}
