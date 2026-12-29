"use client";

import { useEffect, useState } from "react";
import { AdminPage } from "@/components/AdminPage";

interface SyncSettings {
  enabled: boolean;
  frequency: "hourly" | "every6h" | "daily";
  lastRunAt: string | null;
  lastRunStatus: string | null;
}

const FREQUENCY_LABELS: Record<SyncSettings["frequency"], string> = {
  hourly: "Toutes les heures",
  every6h: "Toutes les 6 heures",
  daily: "Une fois par jour"
};

const RUN_LABELS: Record<string, { label: string; tone: string }> = {
  success: { label: "Réussie", tone: "badge-success" },
  running: { label: "En cours", tone: "badge-warning" },
  failed: { label: "Échec", tone: "badge-danger" }
};

export default function SynchronisationPage() {
  const [settings, setSettings] = useState<SyncSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [lastResult, setLastResult] = useState<string | null>(null);

  function loadSettings() {
    fetch("/api/admin/sync")
      .then((r) => r.json())
      .then((data) => setSettings(data.settings))
      .finally(() => setLoading(false));
  }

  useEffect(loadSettings, []);

  async function updateSettings(patch: Partial<SyncSettings>) {
    const res = await fetch("/api/admin/sync", { method: "POST", body: JSON.stringify(patch) });
    const data = await res.json();
    setSettings(data.settings);
  }

  async function runNow() {
    setRunning(true);
    setLastResult(null);
    try {
      const res = await fetch("/api/admin/sync/run", { method: "POST" });
      const data = await res.json();
      if (data.error) {
        setLastResult(`Erreur : ${data.error}`);
      } else {
        const total = data.summary.perSource.reduce((sum: number, s: any) => sum + s.created, 0);
        const expired = data.summary.perSource.reduce((sum: number, s: any) => sum + s.expired, 0);
        setLastResult(`${total} annonce(s) traitée(s), ${expired} expirée(s), ${data.summary.duplicateClusters} doublon(s) détecté(s).`);
      }
      loadSettings();
    } catch (err) {
      setLastResult("Erreur réseau pendant la synchronisation.");
    } finally {
      setRunning(false);
    }
  }

if (loading || !settings) return <AdminPage title="Synchronisation" narrow><p className="text-ink-muted">Chargement…</p></AdminPage>;

  const run = settings.lastRunStatus ? RUN_LABELS[settings.lastRunStatus] ?? { label: settings.lastRunStatus, tone: "badge-warning" } : null;

  return (
    <AdminPage title="Synchronisation" narrow intro="Récupère les annonces des sources partenaires et repère les doublons. Sans partenariat actif, seules les annonces saisies à la main sont traitées.">
      <div className="space-y-7">
        <label className="flex min-h-[44px] items-center justify-between gap-4 text-lg font-semibold">
          Synchronisation activée
          <input type="checkbox" checked={settings.enabled} onChange={(e) => updateSettings({ enabled: e.target.checked })} className="h-6 w-6 accent-brand-500" />
        </label>

        <div>
          <p className="mb-2 font-semibold">Fréquence</p>
          <div role="group" aria-label="Fréquence" className="flex flex-wrap gap-2">
            {(Object.keys(FREQUENCY_LABELS) as SyncSettings["frequency"][]).map((freq) => (
              <button key={freq} type="button" aria-pressed={settings.frequency === freq} onClick={() => updateSettings({ frequency: freq })} className={`chip ${settings.frequency === freq ? "chip-active" : ""}`}>
                {FREQUENCY_LABELS[freq]}
              </button>
            ))}
          </div>
        </div>

        <p className="flex flex-wrap items-center gap-2 border-t border-brand-200 pt-5">
          Dernière synchronisation : {settings.lastRunAt ? new Date(settings.lastRunAt).toLocaleString("fr-FR") : "jamais"}
          {run && <span className={`badge text-sm ${run.tone}`}>{run.label}</span>}
        </p>

        <button type="button" onClick={runNow} disabled={running} className="btn-primary disabled:opacity-60">
          {running ? "Synchronisation en cours…" : "Lancer une synchronisation"}
        </button>
        {lastResult && <p role="status" className="font-semibold">{lastResult}</p>}

        <p className="rounded-xl2 bg-brand-50 p-5">
          Avec l'offre gratuite de Vercel, le passage automatique a lieu une fois par jour au maximum. Pour aller plus vite, il faut un déclencheur externe (détails dans <code>DEPLOIEMENT.md</code>).
        </p>
      </div>
    </AdminPage>
  );
}
