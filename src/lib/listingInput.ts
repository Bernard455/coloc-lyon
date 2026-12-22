/**
 * Saisie d'une annonce par un membre ou l'équipe (création et modification) : schéma
 * zod commun et conversion vers les colonnes Prisma. Logique pure, sans
 * dépendance serveur.
 */
import { z } from "zod";
import { extractListingUrl } from "@/lib/listingTextParser";

export const LISTING_SOURCES = [
  "LEBONCOIN", "SELOGER", "BIENICI", "PAP", "STUDAPART", "CARTE_DES_COLOCS",
  "LOCSERVICE", "JINKA", "LOGIC_IMMO", "AGENCY", "STUDENT_RESIDENCE", "OTHER"
] as const;

/** Lien web classique : refuse « javascript: » et autres, qui s'exécuteraient au clic. */
const webUrl = z
  .string()
  .url()
  .max(2000)
  .refine((u) => /^https?:\/\//i.test(u), "Le lien doit commencer par http:// ou https://");

export const listingInputSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(10).max(10_000),
  propertyType: z.enum(["APARTMENT", "HOUSE", "EXISTING_ROOMMATE_SHARE", "SINGLE_ROOM"]),
  totalRentEuros: z.number().positive().max(100_000),
  chargesIncluded: z.boolean(),
  surfaceM2: z.number().positive().max(10_000).optional(),
  numberOfRooms: z.number().int().min(1).max(10),
  numberOfBathrooms: z.number().int().min(0).max(20).optional(),
  furnished: z.boolean().optional(),
  dpeRating: z.enum(["A", "B", "C", "D", "E", "F", "G"]).optional(),
  hasBalcony: z.boolean().optional(),
  hasParking: z.boolean().optional(),
  petsAllowed: z.boolean().optional(),
  hasElevator: z.boolean().optional(),
  fourthRoomStatus: z.enum(["UNKNOWN", "COMPATIBLE", "NOT_COMPATIBLE"]).optional(),
  fourthRoomNote: z.string().max(1000).optional(),
  address: z.string().trim().min(3).max(200),
  postalCode: z.string().trim().min(4).max(10),
  city: z.string().trim().min(2).max(80),
  neighborhood: z.string().max(100).optional(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  photos: z.array(webUrl).max(30).default([]),
  contactName: z.string().max(120).optional(),
  contactPhone: z.string().max(40).optional(),
  contactEmail: z.string().email().max(200).optional(),
  contactWhatsapp: z.string().max(40).optional(),
  agencyName: z.string().max(120).optional(),
  // Sans paramètres de suivi, pour reconnaître une annonce déjà présente.
  sourceUrl: webUrl.transform((u) => extractListingUrl(u) ?? u),
  originalSource: z.enum(LISTING_SOURCES).default("OTHER")
});

export const SOURCE_LABELS: Record<(typeof LISTING_SOURCES)[number], string> = {
  LEBONCOIN: "Leboncoin",
  SELOGER: "SeLoger",
  BIENICI: "Bien'ici",
  PAP: "PAP",
  STUDAPART: "Studapart",
  CARTE_DES_COLOCS: "La Carte des Colocs",
  LOCSERVICE: "LocService",
  JINKA: "Jinka",
  LOGIC_IMMO: "Logic-Immo",
  AGENCY: "Agence",
  STUDENT_RESIDENCE: "Résidence étudiante",
  OTHER: "Autre"
};

export type ListingInput = z.infer<typeof listingInputSchema>;

/** Motif facultatif d'une action de modération. */
export const actionReasonSchema = z.string().trim().max(500).optional();

/**
 * Colonnes Prisma communes à la création et à la modification. Les
 * équipements non renseignés deviennent explicitement null (« inconnu »),
 * pour qu'une modification puisse aussi remettre un équipement à inconnu.
 */
export function listingColumnsFromInput(data: ListingInput) {
  return {
    title: data.title,
    description: data.description,
    propertyType: data.propertyType,
    totalRent: Math.round(data.totalRentEuros * 100),
    chargesIncluded: data.chargesIncluded,
    surfaceM2: data.surfaceM2 ?? null,
    numberOfRooms: data.numberOfRooms,
    numberOfBathrooms: data.numberOfBathrooms ?? null,
    furnished: data.furnished ?? null,
    dpeRating: data.dpeRating ?? null,
    hasBalcony: data.hasBalcony ?? null,
    hasParking: data.hasParking ?? null,
    petsAllowed: data.petsAllowed ?? null,
    hasElevator: data.hasElevator ?? null,
    fourthRoomStatus: data.fourthRoomStatus ?? (data.numberOfRooms >= 4 ? "COMPATIBLE" : "UNKNOWN"),
    fourthRoomNote: data.fourthRoomNote ?? null,
    address: data.address,
    postalCode: data.postalCode,
    city: data.city,
    neighborhood: data.neighborhood ?? null,
    latitude: data.latitude,
    longitude: data.longitude,
    mainPhotoUrl: data.photos[0] ?? null,
    contactName: data.contactName ?? null,
    contactPhone: data.contactPhone ?? null,
    contactEmail: data.contactEmail ?? null,
    contactWhatsapp: data.contactWhatsapp ?? null,
    agencyName: data.agencyName ?? null,
    source: data.originalSource,
    sourceUrl: data.sourceUrl
  } as const;
}

/** Vrai si la liste d'URLs de photos a changé (ordre compris). */
export function photosChanged(before: string[], after: string[]): boolean {
  return before.length !== after.length || before.some((url, i) => url !== after[i]);
}
