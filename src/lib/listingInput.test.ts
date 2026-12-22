import { describe, it, expect } from "vitest";
import { listingColumnsFromInput, listingInputSchema, photosChanged } from "./listingInput";

const valid = {
  title: "T4 Croix-Rousse",
  description: "Grand T4 lumineux proche métro.",
  propertyType: "APARTMENT",
  totalRentEuros: 1600,
  chargesIncluded: false,
  numberOfRooms: 4,
  address: "12 rue Dumenge",
  postalCode: "69004",
  city: "Lyon",
  latitude: 45.77,
  longitude: 4.83,
  sourceUrl: "https://example.org/annonce/1"
};

describe("listingInputSchema", () => {
  it("accepte une saisie minimale valide (source OTHER par défaut, aucune photo)", () => {
    const r = listingInputSchema.safeParse(valid);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.originalSource).toBe("OTHER");
      expect(r.data.photos).toEqual([]);
    }
  });

  it("enregistre le lien sans suivi publicitaire, à la création comme à la modification", () => {
    const r = listingInputSchema.parse({ ...valid, sourceUrl: "https://example.org/annonce/1?utm_source=x&id=2#photos" });
    expect(r.sourceUrl).toBe("https://example.org/annonce/1?id=2");
    expect(listingInputSchema.parse({ ...valid, sourceUrl: "https://example.org/#/annonce/1" }).sourceUrl).toBe("https://example.org/#/annonce/1");
  });

  it("refuse les entrées invalides sans lever d'exception (→ 400)", () => {
    expect(listingInputSchema.safeParse({ ...valid, totalRentEuros: -5 }).success).toBe(false);
    expect(listingInputSchema.safeParse({ ...valid, sourceUrl: "pas une url" }).success).toBe(false);
    expect(listingInputSchema.safeParse({ ...valid, numberOfRooms: 0 }).success).toBe(false);
    expect(listingInputSchema.safeParse({ ...valid, sourceUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(listingInputSchema.safeParse({ ...valid, photos: ["data:text/html,x"] }).success).toBe(false);
    expect(listingInputSchema.safeParse(null).success).toBe(false);
  });
});

describe("listingColumnsFromInput", () => {
  it("convertit en centimes et met les équipements inconnus à null", () => {
    const cols = listingColumnsFromInput(listingInputSchema.parse({ ...valid, totalRentEuros: 1234.56, hasParking: true }));
    expect(cols.totalRent).toBe(123456);
    expect(cols.hasParking).toBe(true);
    expect(cols.hasBalcony).toBeNull();
    expect(cols.petsAllowed).toBeNull();
    expect(cols.mainPhotoUrl).toBeNull();
  });

  it("4 chambres ou plus : compatible par défaut ; sinon à vérifier", () => {
    expect(listingColumnsFromInput(listingInputSchema.parse(valid)).fourthRoomStatus).toBe("COMPATIBLE");
    expect(listingColumnsFromInput(listingInputSchema.parse({ ...valid, numberOfRooms: 3 })).fourthRoomStatus).toBe("UNKNOWN");
  });
});

describe("photosChanged", () => {
  it("détecte ajout, retrait et changement d'ordre", () => {
    expect(photosChanged(["a", "b"], ["a", "b"])).toBe(false);
    expect(photosChanged(["a"], ["a", "b"])).toBe(true);
    expect(photosChanged(["a", "b"], ["b", "a"])).toBe(true);
  });
});
