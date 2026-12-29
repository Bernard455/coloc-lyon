"use client";

import Link from "next/link";
import { VISIBILITIES, VISIBILITY_LABELS, type Visibility } from "@/lib/listingVisibility";

export interface VisibilityChoice {
  visibility: Visibility;
  groupId?: string;
}

interface Props {
  groups: { id: string; name: string }[];
  value: VisibilityChoice;
  onChange: (value: VisibilityChoice) => void;
}

/** Qui voit le logement en premier : son groupe, ou tout le monde. */
export function VisibilityPicker({ groups, value, onChange }: Props) {
  const noGroup = groups.length === 0;
  return (
    <fieldset className="rounded-xl2 bg-brand-50 p-5 text-ink">
      <legend className="sr-only">Qui voit ce logement ?</legend>
      <p aria-hidden="true" className="mb-3 font-bold">Qui voit ce logement ?</p>
      {noGroup && (
        <p className="mb-3">
          Tu n'as pas encore de groupe, il sera visible par tout le monde. <Link href="/groupes" target="_blank" className="font-semibold text-brand-500 underline">Créer un groupe</Link>
        </p>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        {VISIBILITIES.map((v) => {
          const checked = value.visibility === v;
          const disabled = noGroup && v !== "PUBLIC";
          return (
            <label key={v} className={`rounded-2xl border-2 bg-surface p-4 ${checked ? "border-brand-500" : "border-brand-200"} ${disabled ? "opacity-50" : "cursor-pointer"}`}>
              <span className="flex items-center gap-2 font-bold">
                <input
                  type="radio"
                  name="visibility"
                  value={v}
                  checked={checked}
                  disabled={disabled}
                  onChange={() => onChange({ visibility: v, groupId: v === "PUBLIC" ? undefined : value.groupId ?? groups[0]?.id })}
                  className="h-5 w-5 accent-brand-500"
                />
                {VISIBILITY_LABELS[v].label}
              </span>
              <span className="mt-1 block text-sm text-ink-muted">{VISIBILITY_LABELS[v].help}</span>
            </label>
          );
        })}
      </div>
      {value.visibility !== "PUBLIC" && groups.length > 1 && (
        <label className="mt-4 block font-semibold">
          Quel groupe ?
          <select value={value.groupId} onChange={(e) => onChange({ ...value, groupId: e.target.value })} className="mt-1 min-h-[44px] w-full rounded-2xl border-2 border-brand-200 bg-surface px-4">
            {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </label>
      )}
    </fieldset>
  );
}
