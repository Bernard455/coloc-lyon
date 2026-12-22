"use client";

import { useEffect, useRef, useState } from "react";
import {
  ALL_FRANCE,
  BIG_CITIES,
  isOptionSelected,
  resetCommunes,
  searchCities,
  suggestedCommunes,
  toggleCity,
  toggleCommune,
  toggleOption,
  type CityOption,
  type CitySelection
} from "@/lib/citySearch";
import { CITY_ZONES } from "@/lib/cityZonesData";

function Chip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={`chip ${active ? "chip-active" : ""}`}>
      {label}
    </button>
  );
}

/** Panneau de choix des villes : grandes villes, puis communes autour. */
export function CityPicker({
  selection,
  onChange,
  onClose
}: {
  selection: CitySelection;
  onChange: (selection: CitySelection) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const trimmed = query.trim();
  const results = searchCities(query);
  // Villes ajoutées librement, absentes de la liste proposée
  const customCities = selection.cities.filter((c) => !CITY_ZONES[c]);
  const zones = selection.cities.filter((c) => (CITY_ZONES[c] ?? []).length > 0);

  // Au clavier et sur ordinateur, on peut taper tout de suite ; sur téléphone,
  // on évite d'ouvrir le clavier par-dessus la liste.
  useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus();
  }, []);

  const choose = (option: CityOption) => {
    onChange(toggleOption(selection, option));
    setQuery("");
  };
  const chooseTyped = () => {
    if (!trimmed) return;
    // Une virgule séparerait deux villes dans l'adresse de recherche
    choose(results[0] ?? { city: trimmed.replace(/,/g, " "), parent: null });
  };

  return (
    <div
      id="choix-villes"
      onKeyDown={(e) => e.key === "Escape" && onClose()}
      className="mt-3 animate-rise rounded-[28px] bg-white p-6 shadow-search dark:bg-gray-900"
    >
      <label htmlFor="chercher-ville" className="mb-2 block font-bold">
        Cherche une ville ou choisis-en plusieurs
      </label>
      <input
        ref={inputRef}
        id="chercher-ville"
        type="text"
        autoComplete="off"
        maxLength={60}
        placeholder="Toulouse, Bron, Sarcelles"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          chooseTyped();
        }}
        className="min-h-[48px] w-full max-w-md rounded-2xl border-2 border-brand-200 bg-white px-4 text-ink placeholder:text-ink-muted"
      />

      <div className="mt-4 flex max-h-64 flex-wrap gap-2 overflow-y-auto p-1">
        {trimmed ? (
          <>
            {results.map((o) => (
              <Chip
                key={o.city}
                label={o.parent ? `${o.city} (près de ${o.parent})` : o.city}
                active={isOptionSelected(selection, o)}
                onClick={() => choose(o)}
              />
            ))}
            {results.length === 0 && <Chip label={`Ajouter ${trimmed}`} active={false} onClick={chooseTyped} />}
          </>
        ) : (
          <>
            <Chip label="Toute la France" active={selection.cities.length === 0} onClick={() => onChange(ALL_FRANCE)} />
            {[...customCities, ...BIG_CITIES].map((c) => (
              <Chip key={c} label={c} active={selection.cities.includes(c)} onClick={() => onChange(toggleCity(selection, c))} />
            ))}
          </>
        )}
      </div>

      {zones.map((city) => {
        const chosen = selection.communes[city] ?? [];
        return (
          <div key={city} className="mt-4 animate-rise rounded-[20px] bg-brand-50 p-5 text-ink">
            <p className="mb-2.5 font-bold">Affine autour de {city}</p>
            <div className="flex flex-wrap gap-2">
              <Chip
                label={`Tout ${city} et alentours`}
                active={chosen.length === 0}
                onClick={() => onChange(resetCommunes(selection, city))}
              />
              {[city, ...suggestedCommunes(selection, city)].map((c) => (
                <Chip
                  key={c}
                  label={c === city ? `${city} même` : c}
                  active={chosen.includes(c)}
                  onClick={() => onChange(toggleCommune(selection, city, c))}
                />
              ))}
            </div>
            <p className="mt-3 text-sm text-ink-muted">Une autre commune ? Tape son nom dans la recherche au-dessus.</p>
          </div>
        );
      })}

      <button type="button" onClick={onClose} className="mt-4 min-h-[44px] rounded-2xl bg-ink px-6 font-bold text-white hover:bg-brand-700">
        C'est bon
      </button>
    </div>
  );
}
