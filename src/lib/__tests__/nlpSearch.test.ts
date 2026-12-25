import { describe, it, expect } from "vitest";
import { mergeIntentIntoFilters, parseSearchQuery } from "../nlpSearch";
import { DEFAULT_FILTERS } from "@/types/listing";

describe("parseSearchQuery", () => {
  it("extrait le budget par personne et le nombre d'étudiants", () => {
    const intent = parseSearchQuery("Je cherche un appartement pour 4 étudiants à moins de 400 € par personne.");
    expect(intent.propertyTypes).toContain("APARTMENT");
    expect(intent.maxPricePerPersonEuros).toBe(400);
    expect(intent.groupSizeHint).toBe(4);
    expect(intent.numberOfRoomsHint).toEqual([4, 3]);
  });

  it("généralise à d'autres tailles de groupe (pas seulement 4)", () => {
    const intent = parseSearchQuery("Colocation pour 6 personnes à Marseille");
    expect(intent.groupSizeHint).toBe(6);
    expect(intent.numberOfRoomsHint).toEqual([6, 5]);
    expect(intent.cityHint).toEqual({ city: "Marseille", parent: null });
  });

  it("détecte une recherche de maison proche du métro", () => {
    const intent = parseSearchQuery("Maison proche du métro.");
    expect(intent.propertyTypes).toContain("HOUSE");
    expect(intent.nearMetro).toBe(true);
  });

  it("détecte un quartier connu", () => {
    const intent = parseSearchQuery("Appartement entier près de Bellecour.");
    expect(intent.neighborhoodHint).toBe("Bellecour");
    expect(intent.propertyTypes).toContain("APARTMENT");
  });

  it("reconnaît une recherche seul", () => {
    for (const q of ["Je cherche seule à Lyon", "chambre individuelle à Lyon", "logement pour une personne", "je suis tout seul"]) {
      expect(parseSearchQuery(q).groupSizeHint, q).toBe(1);
    }
    for (const q of ["appartement à Lyon", "maison pour 3 personnes", "une seule salle de bain"]) {
      expect(parseSearchQuery(q).groupSizeHint, q).not.toBe(1);
    }
  });

  it("adapte les types de logement en passant de groupe à seul, et inversement", () => {
    const alone = mergeIntentIntoFilters(DEFAULT_FILTERS, parseSearchQuery("je cherche seul"));
    expect(alone.propertyTypes).toEqual(["SINGLE_ROOM", "EXISTING_ROOMMATE_SHARE"]);
    expect(alone.numberOfRooms).toContain(6);
    const group = mergeIntentIntoFilters(alone, parseSearchQuery("pour 3 personnes"));
    expect(group.propertyTypes).toEqual(DEFAULT_FILTERS.propertyTypes);
    expect(group.numberOfRooms).toEqual([3, 2]);
  });

  it("retourne un objet vide pour une requête vide", () => {
    expect(parseSearchQuery("")).toEqual({});
  });
});
