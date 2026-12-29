/**
 * Listes officielles d'arrêts gardées dans le dépôt, une par réseau. À n'importer
 * que côté serveur (fichiers lourds). Pour ajouter une ville : un fichier dans
 * src/data/transit (scripts/transit-*.mjs), puis une ligne ici.
 * « gares » couvre toute la France sauf la Corse et l'outre-mer.
 */
import bordeaux from "@/data/transit/bordeaux.json";
import gares from "@/data/transit/gares.json";
import ileDeFrance from "@/data/transit/ile-de-france.json";
import ileDeFranceBus from "@/data/transit/ile-de-france-bus.json";
import lille from "@/data/transit/lille.json";
import lyon from "@/data/transit/lyon.json";
import marseille from "@/data/transit/marseille.json";
import nantes from "@/data/transit/nantes.json";
import rennes from "@/data/transit/rennes.json";
import strasbourg from "@/data/transit/strasbourg.json";
import toulouse from "@/data/transit/toulouse.json";
import { findTransit, type NearbyTransit, type TransitArea } from "@/lib/transit";

export const TRANSIT_AREAS = [ileDeFrance, ileDeFranceBus, lille, lyon, marseille, toulouse, bordeaux, nantes, rennes, strasbourg, gares] as unknown as TransitArea[];

export function nearbyTransit(home: { latitude: number; longitude: number; postalCode: string }): NearbyTransit {
  return findTransit(home, TRANSIT_AREAS);
}
