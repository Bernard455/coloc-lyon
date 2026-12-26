/**
 * Met à jour src/data/transit/ile-de-france.json à partir de la liste officielle
 * des gares et stations (Licence Ouverte 2.0). À lancer à la main, une ou deux
 * fois par an : node scripts/transit-idf.mjs
 */
import { readFile } from "node:fs/promises";
import { writeArea } from "./transit-area.mjs";

const PAGE = "https://data.iledefrance-mobilites.fr/explore/dataset/emplacement-des-gares-idf/";
const EXPORT = "https://data.iledefrance-mobilites.fr/api/explore/v2.1/catalog/datasets/emplacement-des-gares-idf/exports/json?select=nom_gares,mode,res_com,indice_lig,geo_point_2d";

/** [mode, ligne] ou null pour une navette d'aéroport. */
function line({ mode, res_com, indice_lig }) {
  if (/^FUNICULAIRE/.test(res_com)) return ["FUNICULAR", "Montmartre"];
  switch (mode) {
    case "METRO": return ["METRO", indice_lig];
    case "RER": return ["RER", indice_lig];
    case "TRAMWAY": return ["TRAM", `T${indice_lig}`];
    case "CABLE": return ["CABLE", `C${indice_lig}`];
    // Un TER n'a pas de lettre connue des voyageurs : « Train » suffit.
    case "TRAIN": return ["TRAIN", /^TRAIN /.test(res_com) ? indice_lig : ""];
    case "VAL": return null;
    default: throw new Error(`Mode inconnu : ${mode}`);
  }
}

// Un fichier déjà téléchargé peut être donné en argument.
const rows = process.argv[2]
  ? JSON.parse(await readFile(process.argv[2], "utf8"))
  : await fetch(EXPORT).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Erreur ${r.status}`))));

const stops = rows.flatMap((r) => {
  const found = line(r);
  return found && r.geo_point_2d ? [[...found, r.nom_gares, r.geo_point_2d.lat, r.geo_point_2d.lon]] : [];
});
await writeArea("ile-de-france", {
  source: "Île-de-France Mobilités",
  url: PAGE,
  licence: "Licence Ouverte 2.0",
  postalPrefixes: ["75", "77", "78", "91", "92", "93", "94", "95"],
  modes: ["métro", "RER", "train", "tram"]
}, stops, 1000);
