import Link from "next/link";
import { COMPARE_FULL, MAX_COMPARED } from "@/lib/comparison";

/** Barre fixe en bas d'écran, visible dès qu'un logement est choisi pour être comparé. */
export function CompareBar({ ids, people }: { ids: string[]; people: number }) {
  if (ids.length === 0) return null;
  return (
    <div className="fixed inset-x-4 bottom-4 z-30 mx-auto flex max-w-xl flex-wrap items-center justify-between gap-3 rounded-xl2 bg-ink px-6 py-4 text-white shadow-search">
      <p role="status" className="font-semibold">{ids.length === 1 ? "Choisis un deuxième logement" : ids.length === MAX_COMPARED ? COMPARE_FULL : `${ids.length} logements choisis`}</p>
      {ids.length > 1 && <Link href={`/comparateur?ids=${ids.join(",")}&colocs=${people}`} className="btn-accent">Comparer</Link>}
    </div>
  );
}
