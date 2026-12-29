/**
 * Met à jour src/data/transit/gares.json : les gares de France où des trains
 * s'arrêtent tous les jours ou presque, hors Île-de-France (déjà dans sa liste).
 * 1. Télécharger « Export_OpenData_SNCF_GTFS » depuis la page ci-dessous et le décompresser.
 * 2. node scripts/transit-sncf.mjs chemin/du/dossier
 */
import { createReadStream } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline";
import { writeArea } from "./transit-area.mjs";

const PAGE = "https://www.data.gouv.fr/datasets/horaires-sncf";
/** Trains un jour ordinaire, les deux sens réunis (2 allers-retours). */
const MIN_TRAINS_PER_DAY = 4;
/** Jours avec au moins un train, sur les 6 mois du fichier : écarte les gares de saison. */
const MIN_DAYS = 60;
/** Trams de Mulhouse : ce ne sont pas des trains, ils iront avec le réseau de la ville. */
const CITY_TRAMS = /^(T3|T14)$/;
/** Tous les départements desservis. Manquent la Corse et l'outre-mer (autres compagnies). */
const PREFIXES = Array.from({ length: 95 }, (_, i) => String(i + 1).padStart(2, "0"))
  .filter((p) => !["20", "75", "77", "78", "91", "92", "93", "94", "95"].includes(p));

const folder = process.argv[2];
if (!folder) throw new Error("Usage : node scripts/transit-sncf.mjs <dossier>");

/** Les colonnes lues ici ne contiennent jamais de virgule ; seul le nom long des lignes en a. */
async function each(file, columns, use) {
  let indexes = null;
  for await (const text of createInterface({ input: createReadStream(path.join(folder, file)), crlfDelay: Infinity })) {
    const cells = text.split(",");
    if (indexes) use(...indexes.map((i) => cells[i] ?? ""));
    else {
      indexes = columns.map((c) => cells.indexOf(c));
      if (indexes.includes(-1)) throw new Error(`Colonnes inattendues dans ${file}`);
    }
  }
}

/** « Gare de Rodez », « Gare d'Angers », « Gare du Mans ». */
function stationName(fullName) {
  const name = fullName.replace(/ Gare$/, "");
  if (/^Le /.test(name)) return `Gare du ${name.slice(3)}`;
  if (/^Les /.test(name)) return `Gare des ${name.slice(4)}`;
  return /^[AEIOUÂÉÈÊÎÔŒ]/.test(name) ? `Gare d'${name}` : `Gare de ${name}`;
}

const skipped = new Set();
await each("routes.txt", ["route_id", "route_short_name"], (id, name) => CITY_TRAMS.test(name) && skipped.add(id));

const days = new Map();
await each("calendar_dates.txt", ["service_id", "date", "exception_type"], (service, day, type) => {
  if (type === "1") days.set(service, [...(days.get(service) ?? []), day]);
});

const trips = new Map();
await each("trips.txt", ["trip_id", "route_id", "service_id"], (trip, route, service) => {
  if (!skipped.has(route)) trips.set(trip, days.get(service) ?? []);
});

// « StopPoint:OCETrain TER-87713040 » : le véhicule, puis le code de la gare (87 = France).
const trains = new Map();
await each("stop_times.txt", ["trip_id", "stop_id"], (trip, stop) => {
  const [, vehicle, code] = stop.match(/^StopPoint:OCE(.+)-(\d+)$/) ?? [];
  if (!code?.startsWith("87") || /^(Car|Navette)/.test(vehicle)) return;
  const perDay = trains.get(code) ?? new Map();
  for (const day of trips.get(trip) ?? []) perDay.set(day, (perDay.get(day) ?? 0) + 1);
  trains.set(code, perDay);
});

const { stops: known } = JSON.parse(await readFile(new URL("../src/data/transit/ile-de-france.json", import.meta.url), "utf8"));
const inIleDeFrance = (lat, lon) =>
  known.some(([mode, , , la, lo]) => (mode === "TRAIN" || mode === "RER") && Math.hypot(la - lat, (lo - lon) * Math.cos((lat * Math.PI) / 180)) * 111_195 < 700);

const rows = [];
const dropped = [];
await each("stops.txt", ["stop_id", "stop_name", "stop_lat", "stop_lon"], (id, name, lat, lon) => {
  const perDay = trains.get(id.match(/^StopArea:OCE(\d+)$/)?.[1]);
  if (!perDay?.size || inIleDeFrance(Number(lat), Number(lon))) return;
  const counts = [...perDay.values()].sort((a, b) => a - b);
  const usual = counts[Math.floor(counts.length / 2)];
  if (usual < MIN_TRAINS_PER_DAY || counts.length < MIN_DAYS) dropped.push(`${name} (${usual}/jour, ${counts.length} jours)`);
  else rows.push(["TRAIN", "", stationName(name), Number(lat), Number(lon)]);
});

await writeArea("gares", { source: "SNCF Voyageurs", url: PAGE, licence: "ODbL", postalPrefixes: PREFIXES, modes: ["train régulier"] }, rows, 1500);
console.log(`  gares écartées (trop peu de trains) : ${dropped.length}\n  ${dropped.join(" ; ")}`);
