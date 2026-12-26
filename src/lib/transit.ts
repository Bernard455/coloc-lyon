/**
 * Transports en commun autour d'un logement. Logique pure : les listes d'arrêts
 * sont dans src/lib/transitAreas.ts (côté serveur seulement).
 */
export type TransitMode = "METRO" | "RER" | "TRAIN" | "TRAM" | "FUNICULAR" | "CABLE" | "BUS";

/** [mode, ligne, nom de l'arrêt, latitude, longitude] */
export type TransitStop = [TransitMode, string, string, number, number];

export interface TransitArea {
  source: string;
  url: string;
  updatedAt: string;
  /** Débuts de code postal couverts, par exemple « 93 » ou « 69001 ». */
  postalPrefixes: string[];
  /** Ce que la liste contient, pour ne pas laisser croire qu'il n'y a pas de bus. */
  modes: string;
  stops: TransitStop[];
}

export interface TransitLine {
  mode: TransitMode;
  /** « 14 », « D », « T1 »... Vide pour un train sans lettre. */
  line: string;
  stop: string;
  /** À vol d'oiseau. */
  distanceM: number;
}

export interface NearbyTransit {
  lines: TransitLine[];
  /** null = cette commune n'a pas encore de liste : on ne sait pas, ce n'est pas « rien ». */
  area: Pick<TransitArea, "source" | "url" | "updatedAt" | "modes"> | null;
}

/** Métro, RER, train, tram : on accepte de marcher un quart d'heure. */
export const RAIL_RADIUS_M = 1200;
export const BUS_RADIUS_M = 500;
const MAX_RAIL_LINES = 4;
const MAX_BUS_LINES = 3;

const MODE_LABELS: Record<TransitMode, string> = {
  METRO: "Métro",
  RER: "RER",
  TRAIN: "Train",
  TRAM: "Tram",
  FUNICULAR: "Funiculaire",
  CABLE: "Câble",
  BUS: "Bus"
};

/** « Métro 14 », « RER D », « Train ». */
export function transitLabel(line: Pick<TransitLine, "mode" | "line">): string {
  return `${MODE_LABELS[line.mode]} ${line.line}`.trim();
}

/** « 80 m », « 450 m », « 1,1 km ». */
export function distanceLabel(meters: number): string {
  const rounded = Math.max(10, Math.round(meters / 10) * 10);
  if (rounded >= 1000) return `${(rounded / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} km`;
  return `${rounded} m`;
}

export function metersBetween(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2;
  return Math.round(2 * 6_371_000 * Math.asin(Math.sqrt(h)));
}

/** Les lignes sur rails d'abord ; les bus seulement s'il n'y a rien de plus rapide tout près. */
export function nearestLines(lines: TransitLine[]): TransitLine[] {
  const sorted = lines.slice().sort((a, b) => a.distanceM - b.distanceM || a.line.localeCompare(b.line, "fr", { numeric: true }));
  const rail = sorted.filter((l) => l.mode !== "BUS" && l.distanceM <= RAIL_RADIUS_M).slice(0, MAX_RAIL_LINES);
  if (rail.some((l) => l.distanceM <= BUS_RADIUS_M)) return rail;
  return [...rail, ...sorted.filter((l) => l.mode === "BUS" && l.distanceM <= BUS_RADIUS_M).slice(0, MAX_BUS_LINES)];
}

/** Pour chaque ligne, son arrêt le plus proche du logement. */
export function findTransit(home: { latitude: number; longitude: number; postalCode: string }, areas: TransitArea[]): NearbyTransit {
  const area = areas.find((a) => a.postalPrefixes.some((p) => home.postalCode.trim().startsWith(p)));
  if (!area) return { lines: [], area: null };

  const nearest = new Map<string, TransitLine>();
  for (const [mode, line, stop, latitude, longitude] of area.stops) {
    const distanceM = metersBetween(home.latitude, home.longitude, latitude, longitude);
    if (distanceM > RAIL_RADIUS_M) continue;
    const key = `${mode}:${line}`;
    const known = nearest.get(key);
    if (!known || distanceM < known.distanceM) nearest.set(key, { mode, line, stop, distanceM });
  }
  const { source, url, updatedAt, modes } = area;
  return { lines: nearestLines(Array.from(nearest.values())), area: { source, url, updatedAt, modes } };
}
