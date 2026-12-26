"use client";

import { SELECTION_SORT_LABELS, type SelectionSort } from "@/lib/groupView";
import { MAX_GROUP_SIZE } from "@/types/listing";

const STEP = "grid h-11 w-11 place-items-center rounded-full border-2 border-brand-500 text-xl font-bold text-brand-500 disabled:opacity-40 dark:text-brand-300";

/** Barre au-dessus d'une sélection (groupe, favoris) : nombre de colocataires et tri. */
export function SelectionToolbar({
  people,
  minPeople,
  onPeople,
  sort,
  onSort
}: {
  people: number;
  minPeople: number;
  onPeople: (people: number) => void;
  sort: SelectionSort;
  onSort: (sort: SelectionSort) => void;
}) {
  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl2 bg-brand-50 px-5 py-4 text-ink dark:bg-gray-800 dark:text-gray-100">
      <div className="flex items-center gap-3">
        <span className="font-semibold" aria-live="polite">{people === 1 ? "Loyer pour toi seul(e)" : `Loyer pour ${people} colocataires`}</span>
        <button type="button" aria-label="Un colocataire de moins" disabled={people <= minPeople} onClick={() => onPeople(people - 1)} className={STEP}>−</button>
        <button type="button" aria-label="Un colocataire de plus" disabled={people >= MAX_GROUP_SIZE} onClick={() => onPeople(people + 1)} className={STEP}>+</button>
      </div>
      <label className="flex items-center gap-3 font-semibold">
        Trier
        <select value={sort} onChange={(e) => onSort(e.target.value as SelectionSort)} className="min-h-[44px] rounded-full border-2 border-brand-200 bg-white px-4 text-ink">
          {Object.entries(SELECTION_SORT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
    </div>
  );
}
