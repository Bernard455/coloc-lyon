/**
 * Extrait les arrêts TCL de Lyon. Leur liste donne les lignes de chaque arrêt, sans horaires.
 * 1. Télécharger le fichier GeoJSON depuis la page PAGE.
 * 2. node scripts/transit-lyon.mjs chemin/du/fichier.json
 */
import { readFile } from "node:fs/promises";
import { writeArea } from "./transit-area.mjs";

const PAGE = "https://www.data.gouv.fr/datasets/points-darret-du-reseau-transports-en-commun-lyonnais";

/**
 * Seules les lignes régulières reconnues sont gardées. Écartées : scolaires (JD), nuit (PL),
 * remplacement (BR), renforts des heures de pointe (EX), navette fluviale et codes inconnus.
 */
function classify(code) {
  if (/^[A-D]$/.test(code)) return ["METRO", code];
  if (/^F[12]$/.test(code)) return ["FUNICULAR", code];
  if (/^T[1-7]$/.test(code)) return ["TRAM", code];
  if (code === "RX") return ["TRAM", "Rhônexpress"];
  if (/^(C?\d{1,3}[AB]?|TB\d+)$/.test(code)) return ["BUS", code];
  return null;
}

const { features } = JSON.parse(await readFile(process.argv[2], "utf8"));
const stopsByCode = new Map();
for (const { properties, geometry } of features) {
  const codes = new Set(properties.desserte.split(",").map((d) => d.split(":")[0].trim()).filter(Boolean));
  for (const code of codes) stopsByCode.set(code, [...(stopsByCode.get(code) ?? []), { id: properties.id, name: properties.nom, at: geometry.coordinates }]);
}

const ids = (code) => (stopsByCode.get(code) ?? []).map((s) => s.id).sort().join();
const rows = [];
const dropped = [];
for (const [code, stops] of stopsByCode) {
  const found = classify(code);
  // Une même ligne peut figurer sous deux noms, par exemple « 204 » et « C204 ».
  if (!found || ids(`C${code}`) === ids(code)) dropped.push(code);
  else for (const { name, at: [lon, lat] } of stops) rows.push([...found, name, lat, lon]);
}

await writeArea("lyon", {
  source: "SYTRAL Mobilités (TCL)",
  url: PAGE,
  licence: "Licence Ouverte 2.0",
  modes: ["métro", "tram", "funiculaire", "bus"]
}, rows, 3000);
console.log(`  lignes écartées hors JD : ${dropped.filter((c) => !c.startsWith("JD")).join(" ")}`);
