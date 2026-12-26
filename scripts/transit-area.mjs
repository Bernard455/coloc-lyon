/** Écrit une liste d'arrêts dans src/data/transit, au format lu par src/lib/transit.ts. */
import { writeFile } from "node:fs/promises";

function meters(lat1, lon1, lat2, lon2) {
  const x = (lon2 - lon1) * Math.cos((lat1 * Math.PI) / 180);
  return Math.hypot(lat2 - lat1, x) * 111_195;
}

/** Les deux quais d'un même arrêt ne comptent qu'une fois. */
function mergePlatforms(stops) {
  const kept = new Map();
  for (const stop of stops) {
    const key = stop.slice(0, 3).join("|");
    const same = kept.get(key) ?? [];
    if (!same.some((s) => meters(s[3], s[4], stop[3], stop[4]) < 150)) kept.set(key, [...same, stop]);
  }
  return [...kept.values()].flat();
}

export async function writeArea(name, head, rows, minimum) {
  const stops = mergePlatforms(rows.map(([mode, line, stop, lat, lon]) => [mode, line, stop, Number(lat.toFixed(5)), Number(lon.toFixed(5))]))
    .sort((a, b) => a.join().localeCompare(b.join(), "fr"));
  if (stops.length < minimum) throw new Error(`Liste trop courte (${stops.length}), fichier non remplacé`);
  const text = JSON.stringify({ ...head, updatedAt: new Date().toISOString().slice(0, 10) }, null, 2).slice(0, -2);
  await writeFile(
    new URL(`../src/data/transit/${name}.json`, import.meta.url),
    `${text},\n  "stops": [\n${stops.map((s) => `    ${JSON.stringify(s)}`).join(",\n")}\n  ]\n}\n`
  );
  console.log(`${name} : ${stops.length} arrêts, ${new Set(stops.map((s) => `${s[0]} ${s[1]}`)).size} lignes`);
}
