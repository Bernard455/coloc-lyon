/**
 * Extrait les arrêts et lignes utiles d'un fichier officiel GTFS (métro, tram, bus).
 * 1. Télécharger le fichier depuis la page indiquée plus bas et le décompresser.
 * 2. node scripts/transit-gtfs.mjs lille chemin/du/dossier
 */
import { createReadStream, existsSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import { writeArea } from "./transit-area.mjs";

const NETWORKS = {
  bordeaux: {
    source: "TBM, Bordeaux Métropole",
    url: "https://transport.data.gouv.fr/datasets/offres-de-services-bus-tram-et-scolaire-au-format-gtfs-netex-gtfs-rt-siri-lite",
    licence: "Licence Ouverte",
    // Nuit, scolaires, remplacement du tram, navettes de spectacle.
    skip: /^(N\d+|S\d+|Bus [A-F]|Arena)$/
  },
  marseille: {
    source: "RTM, Métropole Aix-Marseille-Provence",
    url: "https://transport.data.gouv.fr/datasets/reseaux-de-transports-en-commun-de-la-metropole-daix-marseille-provence-et-des-bouches-du-rhone",
    licence: "Licence Ouverte 2.0",
    // Nuit et soirée (500), scolaires, remplacement du métro.
    skip: /^(N\d+|S\d+|5\d\d|BM\d\w?)$/,
    rename: (mode, line) => (mode === "METRO" ? line.replace(/^M/, "") : line)
  },
  nantes: {
    source: "Naolib, Nantes Métropole",
    url: "https://transport.data.gouv.fr/datasets/reseau-de-transports-collectifs-naolib",
    licence: "Licence Ouverte 2.0",
    // Nuit et remplacement du tram 1. « NA », la navette de l'aéroport, est gardée.
    skip: /^(N[CNOS]|1B)$/,
    rename: (mode, line) => (line === "NA" ? "Aéroport" : line)
  },
  toulouse: {
    source: "Tisséo, Toulouse",
    url: "https://transport.data.gouv.fr/datasets/tisseo-reseau-transport-urbain-toulousain",
    licence: "ODbL",
    skip: /^CIMTR$/,
    rename: (mode, line) => ({ AERO: "Aéroport", VILLE: "Centre-ville", TELEO: "Téléo" })[line] ?? line
  },
  lille: {
    source: "ilévia, Métropole Européenne de Lille",
    url: "https://transport.data.gouv.fr/datasets/ilevia-localisation-des-arrets-bus-metro-et-tram-gtfs",
    licence: "Licence Ouverte 2.0",
    // MWR : bus de remplacement du métro.
    skip: /^(N\d+|MWR)$/,
    rename: (mode, line) => (mode === "METRO" ? line.replace(/^M/, "") : line === "TRAM" ? "" : line)
  },
  rennes: {
    source: "STAR, Rennes Métropole",
    url: "https://transport.data.gouv.fr/datasets/versions-des-horaires-theoriques-des-lignes-de-bus-et-de-metro-du-reseau-star-dans-les-formats-gtfs-et-netex-ainsi-que-les-urls-dacces-au-gtfs-rt-1",
    licence: "ODbL",
    skip: /^(N\d+|E\d+|La Navette|a relais|TTZ)$/
  },
  strasbourg: {
    source: "CTS, Compagnie des Transports Strasbourgeois",
    url: "https://transport.data.gouv.fr/datasets/donnees-theoriques-gtfs-et-temps-reel-siri-lite-du-reseau-cts",
    licence: "Licence Ouverte 2.0",
    skip: /^N\d+$/
  }
};

/** Passages dans la meilleure journée, les deux sens réunis : écarte les lignes scolaires. */
const MIN_TRIPS_PER_DAY = 16;
/** Part des trajets de la ligne qui doivent passer à l'arrêt : écarte les variantes rares. */
const MIN_SHARE = 0.1;

const MODES = { 0: "TRAM", 1: "METRO", 2: "TRAIN", 3: "BUS", 6: "CABLE", 7: "FUNICULAR", 11: "BUS" };
const MODE_NAMES = { METRO: "métro", TRAIN: "train", TRAM: "tram", FUNICULAR: "funiculaire", CABLE: "câble", BUS: "bus" };

function parseLine(text) {
  if (!text.includes('"')) return text.split(",");
  const cells = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted && c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
    else if (c === '"') quoted = !quoted;
    else if (c === "," && !quoted) { cells.push(cell); cell = ""; }
    else cell += c;
  }
  return [...cells, cell];
}

/** Lit un fichier ligne par ligne : les horaires dépassent souvent 100 Mo. */
async function each(folder, file, columns, use) {
  const full = path.join(folder, file);
  if (!existsSync(full)) return;
  let indexes = null;
  for await (const text of createInterface({ input: createReadStream(full), crlfDelay: Infinity })) {
    if (!text) continue;
    const cells = parseLine(text);
    if (indexes) use(...indexes.map((i) => (cells[i] ?? "").trim()));
    else indexes = columns.map((c) => cells.map((h) => h.replace(/^\uFEFF/, "").trim()).indexOf(c));
  }
}

const [name, folder] = process.argv.slice(2);
const network = NETWORKS[name];
if (!network || !folder) throw new Error(`Usage : node scripts/transit-gtfs.mjs <${Object.keys(NETWORKS).join("|")}> <dossier>`);

const lines = new Map();
await each(folder, "routes.txt", ["route_id", "route_short_name", "route_type"], (id, shortName, type) => {
  // Les bateaux (4) ne sont pas affichés.
  if (type === "4") return;
  const mode = MODES[type];
  if (!mode) throw new Error(`Type de ligne inconnu : ${type}`);
  if (!network.skip.test(shortName)) lines.set(id, { mode, name: network.rename?.(mode, shortName) ?? shortName });
});

// Jours de circulation de chaque service.
const days = new Map();
const addDay = (service, day) => days.set(service, (days.get(service) ?? new Set()).add(day));
const WEEK = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
await each(folder, "calendar.txt", ["service_id", "start_date", "end_date", ...WEEK], (service, start, end, ...week) => {
  const at = (d) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(4, 6)) - 1, Number(d.slice(6)));
  for (let t = at(start); t <= at(end); t += 86_400_000) {
    const date = new Date(t);
    if (week[date.getUTCDay()] === "1") addDay(service, date.toISOString().slice(0, 10).replaceAll("-", ""));
  }
});
await each(folder, "calendar_dates.txt", ["service_id", "date", "exception_type"], (service, day, type) => {
  if (type === "1") addDay(service, day);
  else days.get(service)?.delete(day);
});

const trips = new Map();
const perDay = new Map();
const perLine = new Map();
await each(folder, "trips.txt", ["trip_id", "route_id", "service_id"], (trip, route, service) => {
  if (!lines.has(route)) return;
  trips.set(trip, route);
  perLine.set(route, (perLine.get(route) ?? 0) + 1);
  const counts = perDay.get(route) ?? new Map();
  for (const day of days.get(service) ?? []) counts.set(day, (counts.get(day) ?? 0) + 1);
  perDay.set(route, counts);
});
const regular = new Set([...perDay].filter(([, counts]) => Math.max(0, ...counts.values()) >= MIN_TRIPS_PER_DAY).map(([route]) => route));

const calls = new Map();
await each(folder, "stop_times.txt", ["trip_id", "stop_id"], (trip, stop) => {
  const route = trips.get(trip);
  if (route === undefined || !regular.has(route)) return;
  const key = `${route}\t${stop}`;
  calls.set(key, (calls.get(key) ?? 0) + 1);
});

const places = new Map();
await each(folder, "stops.txt", ["stop_id", "stop_name", "stop_lat", "stop_lon"], (id, stop, lat, lon) => places.set(id, [stop, Number(lat), Number(lon)]));

const rows = [];
for (const [key, count] of calls) {
  const [route, stop] = key.split("\t");
  const place = places.get(stop);
  if (!place || count < perLine.get(route) * MIN_SHARE) continue;
  rows.push([lines.get(route).mode, lines.get(route).name, ...place]);
}
const { source, url, licence } = network;
const used = new Set(rows.map((r) => r[0]));
await writeArea(name, { source, url, licence, modes: Object.keys(MODE_NAMES).filter((m) => used.has(m)).map((m) => MODE_NAMES[m]) }, rows, 200);
const dropped = [...lines].filter(([id]) => !regular.has(id)).map(([, l]) => l.name);
console.log(`  lignes écartées (trop peu de passages) : ${dropped.join(" ") || "aucune"}`);
