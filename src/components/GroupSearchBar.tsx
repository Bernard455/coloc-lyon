"use client";

import { useRef, useState } from "react";
import { CityPicker } from "@/components/CityPicker";
import { selectionLabel, type CitySelection } from "@/lib/citySearch";
import { MAX_GROUP_SIZE, MIN_GROUP_SIZE } from "@/types/listing";

const SLIDER_MIN = 150;
const SLIDER_MAX = 1500;
const DIVIDER = "hidden h-11 w-px bg-brand-200 lg:block";
const MODES = [
  { alone: false, label: "En groupe" },
  { alone: true, label: "Seul(e)" }
];
const ROUND_BUTTON =
  "h-11 w-11 rounded-full border-2 border-brand-500 bg-surface text-xl font-bold leading-none text-brand-500 transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-40";

/** Recherche principale : combien vous êtes, où, et combien chacun peut payer. */
export function GroupSearchBar({
  groupSize,
  onGroupSize,
  onAlone,
  selection,
  onSelection,
  budget,
  onBudget,
  onSubmit
}: {
  groupSize: number; // 1 = cherche seul
  onGroupSize: (n: number) => void;
  onAlone: (alone: boolean) => void;
  selection: CitySelection;
  onSelection: (selection: CitySelection) => void;
  budget: string; // texte saisi ; vide = pas de limite
  onBudget: (value: string) => void;
  onSubmit: () => void;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const cityButtonRef = useRef<HTMLButtonElement>(null);
  const amount = Number(budget) || 0;
  const alone = groupSize === 1;

  const closePicker = () => {
    setPickerOpen(false);
    cityButtonRef.current?.focus();
  };

  return (
    <section aria-label="Recherche" className="relative z-10 mx-auto -mt-[52px] max-w-6xl px-4 sm:px-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPickerOpen(false);
          onSubmit();
        }}
        className="rounded-[28px] bg-surface p-5 text-ink shadow-search lg:pl-7"
      >
        <div role="group" aria-label="Je cherche" className="mb-5 inline-flex rounded-full bg-brand-50 p-1 lg:-ml-2">
          {MODES.map((mode) => (
            <button
              key={mode.label}
              type="button"
              aria-pressed={alone === mode.alone}
              onClick={() => alone !== mode.alone && onAlone(mode.alone)}
              className={`min-h-[44px] rounded-full px-5 font-bold transition ${alone === mode.alone ? "bg-brand-500 text-white" : "text-ink hover:bg-brand-200"}`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:gap-6">
          {!alone && (
            <>
              <div className="flex items-center justify-between gap-3 lg:flex-1">
                <div>
                  <p className="text-sm text-ink-muted">Nous sommes</p>
                  <p aria-live="polite" className="whitespace-nowrap text-lg font-bold">{groupSize} colocataires</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" aria-label="Une personne de moins" disabled={groupSize <= MIN_GROUP_SIZE} onClick={() => onGroupSize(groupSize - 1)} className={ROUND_BUTTON}>−</button>
                  <button type="button" aria-label="Une personne de plus" disabled={groupSize >= MAX_GROUP_SIZE} onClick={() => onGroupSize(groupSize + 1)} className={ROUND_BUTTON}>+</button>
                </div>
              </div>

              <div className={DIVIDER} />
            </>
          )}

          <div className="min-w-0 lg:flex-1">
            <p id="libelle-villes" className="text-sm text-ink-muted">Villes</p>
            <button
              ref={cityButtonRef}
              type="button"
              aria-expanded={pickerOpen}
              aria-controls="choix-villes"
              aria-describedby="libelle-villes"
              onClick={() => setPickerOpen((o) => !o)}
              className="flex min-h-[44px] w-full items-center justify-between gap-2 text-left text-lg font-bold"
            >
              <span className="truncate">{selectionLabel(selection)}</span>
              <svg aria-hidden="true" viewBox="0 0 18 18" className={`h-[18px] w-[18px] shrink-0 fill-none stroke-brand-500 transition-transform ${pickerOpen ? "rotate-180" : ""}`} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 7l5 5 5-5" />
              </svg>
            </button>
          </div>

          <div className={DIVIDER} />

          <div className="min-w-0 lg:flex-[1.25]">
            <div className="flex items-baseline justify-between gap-2 text-sm text-ink-muted">
              <label htmlFor="loyer-max">{alone ? "Mon loyer maximum" : "Loyer maximum chacun"}</label>
              <span>{amount === 0 ? "sans limite" : alone ? "par mois" : `soit ${(amount * groupSize).toLocaleString("fr-FR")} € à ${groupSize}`}</span>
            </div>
            <div className="mt-1 flex items-center gap-3">
              <span className="flex shrink-0 items-center gap-1 text-lg font-bold">
                <input
                  id="loyer-max"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={budget}
                  onChange={(e) => onBudget(e.target.value.replace(/\D/g, "").slice(0, 4))}
                  className="min-h-[44px] w-[72px] rounded-xl border-2 border-brand-200 bg-surface px-2"
                />
                €
              </span>
              <input
                type="range"
                aria-label={`${alone ? "Mon loyer maximum" : "Loyer maximum chacun"}, curseur`}
                min={SLIDER_MIN}
                max={SLIDER_MAX}
                step={1}
                value={amount > 0 ? Math.min(SLIDER_MAX, Math.max(SLIDER_MIN, amount)) : SLIDER_MAX}
                onChange={(e) => onBudget(e.target.value)}
                className="h-7 w-full min-w-0 cursor-pointer accent-brand-500"
              />
            </div>
          </div>

          <button type="submit" className="btn-accent shrink-0">Voir</button>
        </div>
      </form>

      {pickerOpen && <CityPicker selection={selection} onChange={onSelection} onClose={closePicker} />}
    </section>
  );
}
