import type { PopularityInfo } from "@/lib/popularity";
import type { Amenity, AmenityFlags } from "@/lib/amenities";
export type PropertyType = "APARTMENT" | "HOUSE" | "EXISTING_ROOMMATE_SHARE" | "SINGLE_ROOM";
export type FourthRoomStatus = "UNKNOWN" | "COMPATIBLE" | "NOT_COMPATIBLE";
export type SourcePlatform =
  | "LEBONCOIN"
  | "SELOGER"
  | "BIENICI"
  | "PAP"
  | "STUDAPART"
  | "CARTE_DES_COLOCS"
  | "LOCSERVICE"
  | "JINKA"
  | "LOGIC_IMMO"
  | "AGENCY"
  | "STUDENT_RESIDENCE"
  | "OTHER";

export interface ListingDTO {
  id: string;
  title: string;
  description: string;
  propertyType: PropertyType;
  totalRentEuros: number;
  pricePerPersonEuros: number; // calculé côté serveur, dépend de numberOfRooms
  chargesIncluded: boolean;
  surfaceM2: number | null;
  numberOfRooms: number;
  numberOfBathrooms: number | null;
  floor: string | null;
  furnished: boolean | null;
  dpeRating: string | null;
  fourthRoomStatus: FourthRoomStatus;
  fourthRoomNote: string | null;
  address: string;
  city: string;
  neighborhood: string | null;
  latitude: number;
  longitude: number;
  distanceMetroM: number | null;
  distanceTramM: number | null;
  distanceShopsM: number | null;
  distanceSchoolsM: number | null;
  centerCommuteMin: number | null;
  mainPhotoUrl: string | null;
  photos: string[];
  contact: {
    name: string | null;
    phone: string | null;
    email: string | null;
    whatsapp: string | null;
    formUrl: string | null;
    agencyName: string | null;
    openingHours: string | null;
  };
  source: SourcePlatform;
  sourceUrl: string;
  publishedAt: string | null;
  isSuspicious: boolean;
  popularity: PopularityInfo | null;
  amenities: AmenityFlags;
}

export type SortOption =
  | "price_asc"
  | "price_desc"
  | "surface_desc"
  | "rooms_desc"
  | "date_desc"
  | "distance_school_asc"
  | "commute_asc";

export interface SearchFilters {
  cities: string[];
  groupSize: number; // taille du groupe recherché (2 à 8), ou 1 pour une recherche seul
  maxTotalRentEuros: number;
  maxPricePerPersonEuros: number;
  numberOfRooms: number[];
  propertyTypes: PropertyType[];
    onlyFourCompatible?: boolean;
  amenities?: Amenity[]; // équipements exigés (balcon, parking...)
  sort: SortOption;
  page: number;
  pageSize: number;
  query?: string; // recherche en langage naturel brute, avant parsing NLP
}

// Villes de départ suggérées (bassin lyonnais) — n'importe quelle autre
// ville en France peut être ajoutée librement dans les filtres et le
// formulaire admin, ce n'est plus une liste fermée.
export const LYON_METRO_CITIES = [
  "Lyon",
  "Villeurbanne",
  "Bron",
  "Vénissieux",
  "Caluire-et-Cuire",
  "Oullins",
  "Tassin-la-Demi-Lune"
] as const;

export const MIN_GROUP_SIZE = 2;
export const MAX_GROUP_SIZE = 8;

/** Toutes les tailles acceptées par le formulaire d'ajout. */
export const ALL_ROOM_COUNTS = Array.from({ length: 10 }, (_, i) => i + 1);

/** Une personne seule cherche une chambre ou une place, un groupe cherche un logement à partager. */
export function defaultTypesForGroupSize(groupSize: number): PropertyType[] {
  return groupSize === 1 ? ["SINGLE_ROOM", "EXISTING_ROOMMATE_SHARE"] : ["APARTMENT", "HOUSE", "EXISTING_ROOMMATE_SHARE"];
}

function defaultRoomsForGroupSize(groupSize: number): number[] {
  // Seul, la taille du logement partagé n'a pas d'importance.
  if (groupSize === 1) return ALL_ROOM_COUNTS;
  // Priorité : logements avec exactement la taille du groupe, puis un de
  // moins (chambre en moins compensée par un salon convertible par ex).
  return groupSize > MIN_GROUP_SIZE ? [groupSize, groupSize - 1] : [groupSize];
}

export const DEFAULT_FILTERS: SearchFilters = {
  cities: [], // toute la France
  groupSize: 4,
  maxTotalRentEuros: 1800, // 450 € x 4
  maxPricePerPersonEuros: 450,
  numberOfRooms: defaultRoomsForGroupSize(4),
  propertyTypes: defaultTypesForGroupSize(4),
  amenities: [],
  sort: "price_asc",
  page: 1,
  pageSize: 24
};

export { defaultRoomsForGroupSize };

// Ordre de priorité utilisé pour le tri secondaire (après le critère de tri choisi)
export const PROPERTY_TYPE_PRIORITY: Record<PropertyType, number> = {
  HOUSE: 0,
  APARTMENT: 1,
  EXISTING_ROOMMATE_SHARE: 2,
  SINGLE_ROOM: 3
};
