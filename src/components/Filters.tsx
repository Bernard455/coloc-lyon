"use client";

import {
  MAX_GROUP_SIZE,
  type PropertyType,
  type SearchFilters,
  type SortOption
} from "@/types/listing";
import { AMENITIES } from "@/lib/amenities";

const PROPERTY_TYPE_OPTIONS: { value: PropertyType; label: string }[] = [
  { value: "APARTMENT", label: "Appartement" },
  { value: "HOUSE", label: "Maison" },
  { value: "EXISTING_ROOMMATE_SHARE", label: "Colocation constituée" },
  { value: "SINGLE_ROOM", label: "Chambre seule" }
];

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "price_asc", label: "Prix croissant" },
  { value: "price_desc", label: "Prix décroissant" },
  { value: "surface_desc", label: "Surface" },
  { value: "rooms_desc", label: "Nombre de chambres" },
  { value: "date_desc", label: "Date de publication" },
  { value: "distance_school_asc", label: "Distance d'une école" },
  { value: "commute_asc", label: "Temps en transports" }
];

/** Filtres complémentaires : groupe, villes et loyer sont dans GroupSearchBar. */
export function Filters({ filters, onChange }: { filters: SearchFilters; onChange: (f: SearchFilters) => void }) {
  const toggleArrayValue = <T,>(arr: T[], value: T): T[] => (arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value]);

  return (
    <div className="card grid gap-6 p-6 md:grid-cols-2">
      <div>
        <p className="mb-2 text-sm font-semibold">Nombre de chambres</p>
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: MAX_GROUP_SIZE - 1 }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onChange({ ...filters, numberOfRooms: toggleArrayValue(filters.numberOfRooms, n) })}
              className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${
                filters.numberOfRooms.includes(n)
                  ? "bg-brand-500 text-white"
                  : "border border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-300"
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm font-semibold">Type de logement</p>
        <div className="flex flex-wrap gap-2">
          {PROPERTY_TYPE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange({ ...filters, propertyTypes: toggleArrayValue(filters.propertyTypes, opt.value) })}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                filters.propertyTypes.includes(opt.value)
                  ? "bg-brand-500 text-white"
                  : "border border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-300"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {filters.groupSize > 1 && (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={Boolean(filters.onlyFourCompatible)}
            onChange={(e) => onChange({ ...filters, onlyFourCompatible: e.target.checked })}
            className="h-4 w-4 accent-brand-500"
          />
          Uniquement les logements confirmés pour {filters.groupSize} colocataires
        </label>
      )}

      <div>
        <p className="mb-2 text-sm font-semibold">Équipements</p>
        <div className="flex flex-wrap gap-2">
          {AMENITIES.map((a) => {
            const selected = (filters.amenities ?? []).includes(a.key);
            return (
              <button
                key={a.key}
                type="button"
                onClick={() => onChange({ ...filters, amenities: toggleArrayValue(filters.amenities ?? [], a.key) })}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  selected
                    ? "bg-brand-500 text-white"
                    : "border border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-300"
                }`}
              >
                {a.label}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-gray-400">
          Seules les annonces où l'équipement est confirmé s'affichent.
        </p>
      </div>

      <div>
        <p className="mb-2 text-sm font-semibold">Trier par</p>
        <select
          value={filters.sort}
          onChange={(e) => onChange({ ...filters, sort: e.target.value as SortOption })}
          className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900"
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
