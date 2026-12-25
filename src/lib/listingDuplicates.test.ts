import { describe, it, expect } from "vitest";
import { duplicateReason, settleDuplicates, type DuplicateCandidate } from "./listingDuplicates";

const now = new Date("2026-12-25T12:00:00Z");
const inHours = (h: number) => new Date(now.getTime() + h * 3_600_000);
const base: DuplicateCandidate = {
  id: "a", latitude: 45.75, longitude: 4.84, totalRentEuros: 1200, surfaceM2: 80, numberOfRooms: 3,
  title: "Appartement lumineux", description: "Appartement à Lyon", sourceUrl: "https://a.fr/1", photoHashes: ["0".repeat(32)]
};
const far = { latitude: 45.9, sourceUrl: "https://b.fr/9", photoHashes: ["f".repeat(32)] };

describe("reconnaître le même logement", () => {
  it("par le lien, la photo ou les caractéristiques", () => {
    expect(duplicateReason(base, { ...base, ...far, sourceUrl: base.sourceUrl })).toBe("link");
    expect(duplicateReason(base, { ...base, ...far, photoHashes: base.photoHashes })).toBe("photo");
    expect(duplicateReason(base, { ...base, sourceUrl: "https://b.fr/9", photoHashes: [] })).toBe("similar");
    expect(duplicateReason(base, { ...base, ...far })).toBeNull();
  });

  it("une photo commune ne suffit pas si tout le reste change", () => {
    expect(duplicateReason(base, { ...base, ...far, photoHashes: base.photoHashes, totalRentEuros: 600, numberOfRooms: 1 })).toBeNull();
  });
});

describe("une seule annonce publique par logement", () => {
  it("déjà publique : la nouvelle ne paraît pas", () => {
    expect(settleDuplicates(now, [{ id: "a", publicAt: inHours(-1) }], now).taken).toBe(true);
  });

  it("la première à devenir publique gagne", () => {
    expect(settleDuplicates(now, [{ id: "a", publicAt: inHours(5) }], now)).toEqual({ taken: false, publicAt: now, demote: ["a"] });
    expect(settleDuplicates(inHours(24), [{ id: "a", publicAt: inHours(5) }], now)).toEqual({ taken: false, publicAt: null, demote: [] });
  });

  it("une annonce déjà écartée ne bloque personne", () => {
    expect(settleDuplicates(now, [{ id: "a", publicAt: null }], now)).toEqual({ taken: false, publicAt: now, demote: [] });
  });
});
