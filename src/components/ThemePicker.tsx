"use client";

import { useState } from "react";
import { readTheme, saveTheme, THEME_LABELS, THEMES } from "@/lib/theme";

/** Choix clair ou sombre. Affiché seulement après un clic (menu), donc jamais rendu côté serveur. */
export function ThemePicker() {
  const [theme, setTheme] = useState(readTheme);

  return (
    <div role="group" aria-label="Affichage" className="grid grid-cols-3 rounded-full bg-brand-50 p-1">
      {THEMES.map((t) => (
        <button
          key={t}
          type="button"
          aria-pressed={theme === t}
          onClick={() => {
            saveTheme(t);
            setTheme(t);
          }}
          className={`min-h-[44px] rounded-full text-sm font-semibold transition ${theme === t ? "bg-brand-500 text-white" : "text-ink hover:bg-brand-200"}`}
        >
          {THEME_LABELS[t]}
        </button>
      ))}
    </div>
  );
}
