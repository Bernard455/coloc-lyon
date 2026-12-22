import { describe, it, expect } from "vitest";
import { editedFields, listingsToExpire, mergeSyncedContent, statusAfterSync, wasDeletedByTeam } from "./ingestionRules";

describe("statusAfterSync", () => {
  it("ne remet jamais en ligne une annonce retirée par l'équipe", () => {
    for (const s of ["HIDDEN", "ARCHIVED", "RENTED", "SUSPICIOUS", "PENDING_REVIEW"] as const) {
      expect(statusAfterSync(s)).toBe(s);
    }
  });

  it("remet en ligne une annonce expirée qui réapparaît", () => {
    expect(statusAfterSync("EXPIRED")).toBe("ACTIVE");
    expect(statusAfterSync("ACTIVE")).toBe("ACTIVE");
  });
});

describe("listingsToExpire", () => {
  const active = [
    { id: "vue", sourceListingId: "a" },
    { id: "disparue", sourceListingId: "b" },
    { id: "formulaire", sourceListingId: "manual-form-123" },
    { id: "confirmee", sourceListingId: "c" }
  ];

  it("ne garde que les annonces disparues de la source", () => {
    expect(listingsToExpire(active, ["a"], new Set(["confirmee"])).map((l) => l.id)).toEqual(["disparue"]);
  });

  it("ne fait rien expirer si la source n'a rien renvoyé", () => {
    expect(listingsToExpire(active, [], new Set())).toEqual([]);
  });
});

describe("editedFields", () => {
  it("réunit les champs de tous les événements et ignore les métadonnées inattendues", () => {
    const events = [{ metadata: { fields: ["title"] } }, { metadata: { fields: ["totalRent", 3] } }, { metadata: null }, { metadata: { fields: "x" } }];
    expect([...editedFields(events)].sort()).toEqual(["title", "totalRent"]);
  });
});

describe("mergeSyncedContent", () => {
  const current = { title: "Titre équipe", description: "D équipe", totalRent: 100000, photos: ["equipe.jpg"] };
  const incoming = { title: "Titre source", description: "D source", totalRent: 120000, photos: ["source.jpg"] };

  it("prend le contenu de la source si personne n'a modifié l'annonce", () => {
    expect(mergeSyncedContent(current, incoming, new Set())).toEqual(incoming);
  });

  it("conserve seulement les champs modifiés par l'équipe", () => {
    expect(mergeSyncedContent(current, incoming, new Set(["title", "photos"]))).toEqual({
      ...incoming,
      title: "Titre équipe",
      photos: ["equipe.jpg"]
    });
    expect(mergeSyncedContent(current, incoming, new Set(["mainPhotoUrl", "description", "totalRent"]))).toEqual({
      ...current,
      title: "Titre source"
    });
  });
});

describe("wasDeletedByTeam", () => {
  const item = { source: "PAP", sourceListingId: "42", sourceUrl: "https://exemple.test/42" };
  const deleted = (metadata: unknown) => wasDeletedByTeam(item, [{ metadata }]);

  it("reconnaît une annonce supprimée, même si sa source avait été corrigée", () => {
    expect(deleted({ ...item, from: "ACTIVE" })).toBe(true);
    expect(deleted({ ...item, source: "OTHER" })).toBe(true);
  });

  it("reconnaît une ancienne suppression par son adresse", () => {
    expect(deleted({ from: "ARCHIVED", sourceUrl: item.sourceUrl })).toBe(true);
  });

  it("ne bloque pas une autre annonce", () => {
    expect(deleted({ ...item, sourceListingId: "43" })).toBe(false);
    expect(deleted({ source: "OTHER", sourceListingId: "42", sourceUrl: "https://exemple.test/autre" })).toBe(false);
    expect(deleted(null)).toBe(false);
    expect(wasDeletedByTeam(item, [])).toBe(false);
  });
});
