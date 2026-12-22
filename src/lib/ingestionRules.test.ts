import { describe, it, expect } from "vitest";
import { listingsToExpire, statusAfterSync } from "./ingestionRules";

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
