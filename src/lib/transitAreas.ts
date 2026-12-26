/**
 * Listes officielles d'arrêts gardées dans le dépôt, une par réseau. À n'importer
 * que côté serveur (fichiers lourds). Pour ajouter une ville : un fichier dans
 * src/data/transit (scripts/transit-gtfs.mjs), puis une ligne ici.
 */
import ileDeFrance from "@/data/transit/ile-de-france.json";
import lille from "@/data/transit/lille.json";
import rennes from "@/data/transit/rennes.json";
import strasbourg from "@/data/transit/strasbourg.json";
import { findTransit, type NearbyTransit, type TransitArea } from "@/lib/transit";

export const TRANSIT_AREAS = [ileDeFrance, lille, rennes, strasbourg] as unknown as TransitArea[];

export function nearbyTransit(home: { latitude: number; longitude: number; postalCode: string }): NearbyTransit {
  return findTransit(home, TRANSIT_AREAS);
}
