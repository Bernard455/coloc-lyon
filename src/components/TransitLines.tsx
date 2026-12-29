import { distanceLabel, searchedModes, transitLabel, type NearbyTransit } from "@/lib/transit";

/** Transports en commun les plus proches d'un logement. `wide` met chaque ligne sur une seule rangée. */
export function TransitLines({ transit, wide = false }: { transit: NearbyTransit; wide?: boolean }) {
  if (transit.areas.length === 0) return <p className="text-ink-muted dark:text-gray-400">Pas encore disponible dans cette ville</p>;
  if (transit.lines.length === 0) return <p className="text-ink-muted dark:text-gray-400">Pas de {searchedModes(transit.areas)} à proximité</p>;

  return (
    <ul className={wide ? "space-y-3" : "space-y-2"}>
      {transit.lines.map((l) => (
        <li key={`${l.mode}-${l.line}`}>
          <span className="inline-block whitespace-nowrap rounded-lg bg-brand-500 px-2 py-0.5 font-bold text-white">{transitLabel(l)}</span>{" "}
          <span className="whitespace-nowrap font-semibold">à {distanceLabel(l.distanceM)}</span>
          <span className={`text-ink-muted dark:text-gray-400 ${wide ? "ml-1" : "block"}`}>{l.stop}</span>
        </li>
      ))}
    </ul>
  );
}

/** Source des données, demandée par leur licence, à placer une fois sous les résultats. */
export function TransitCredit({ transits }: { transits: NearbyTransit[] }) {
  const areas = Array.from(new Map(transits.flatMap((t) => t.areas.map((a) => [a.source, a] as const))).values());
  if (areas.length === 0) return null;
  return (
    <p className="mt-3 text-sm text-ink-muted dark:text-gray-400">
      Distances à vol d'oiseau : le trajet à pied est un peu plus long. {areas.length > 1 ? "Sources" : "Source"} :{" "}
      {areas.map((a, i) => (
        <span key={a.source}>
          {i > 0 && " ; "}
          <a href={a.url} target="_blank" rel="noopener noreferrer" className="underline">{a.source}</a> ({a.licence}, {new Date(a.updatedAt).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })})
        </span>
      ))}
    </p>
  );
}
