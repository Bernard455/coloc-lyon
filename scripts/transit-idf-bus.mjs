/**
 * Met à jour src/data/transit/ile-de-france-bus.json à partir des listes
 * officielles des lignes et de leurs arrêts (ODbL). À lancer à la main, une ou
 * deux fois par an : node scripts/transit-idf-bus.mjs
 * Ces listes ne donnent pas le nombre de passages : quelques lignes rares peuvent rester.
 */
import { readFile } from "node:fs/promises";
import { writeArea } from "./transit-area.mjs";

const PAGE = "https://data.iledefrance-mobilites.fr/explore/dataset/arrets-lignes/";
const API = "https://data.iledefrance-mobilites.fr/api/explore/v2.1/catalog/datasets";
const STOPS = `${API}/arrets-lignes/exports/json?select=id,shortname,stop_name,stop_lat,stop_lon&where=${encodeURIComponent('mode="Bus"')}`;
const LINES = `${API}/referentiel-des-lignes/exports/json?where=${encodeURIComponent('transportmode="bus"')}`;

// Deux fichiers déjà téléchargés peuvent être donnés en arguments : arrêts, puis lignes.
const load = async (file, url) =>
  file ? JSON.parse(await readFile(file, "utf8")) : fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Erreur ${r.status}`))));
const [stops, lines] = await Promise.all([load(process.argv[2], STOPS), load(process.argv[3], LINES)]);

/** Pourquoi une ligne n'aide pas à choisir un logement ; null si elle est utile. */
function skipReason(line) {
  const name = line.shortname_line ?? "";
  if (line.status !== "active") return "pas encore ouverte";
  if (line.type) return "saison ou remplacement";
  if (line.transportsubmode === "nightBus" || /^(N\d\d|Soir)/.test(name)) return "nuit ou soirée";
  if (line.transportsubmode === "demandAndResponseBus" || /^TàD/i.test(name)) return "à la demande";
  if (/scolaire/i.test([line.name_line, line.shortname_groupoflines, line.notice_title, line.notice_text].join(" "))) return "scolaire";
  return name === "" || name === "Selected" ? "sans nom" : null;
}

const useful = new Set();
const skipped = {};
for (const line of lines) {
  const reason = skipReason(line);
  if (reason) (skipped[reason] ??= []).push(line.shortname_line);
  else useful.add(`IDFM:${line.id_line}`);
}

const rows = stops
  .filter((s) => useful.has(s.id))
  .map((s) => ["BUS", s.shortname, s.stop_name.trim(), Number(s.stop_lat), Number(s.stop_lon)]);
await writeArea(
  "ile-de-france-bus",
  { source: "Île-de-France Mobilités, bus", url: PAGE, licence: "ODbL", postalPrefixes: ["75", "77", "78", "91", "92", "93", "94", "95"], modes: ["bus"] },
  rows,
  20000
);
for (const [reason, names] of Object.entries(skipped)) console.log(`  ${reason} : ${names.length} lignes (${names.slice(0, 12).join(" ")})`);
