import { describe, it, expect } from "vitest";
import {
  compareListings,
  maxTotalRentCents,
  parsePeople,
  parsePositiveNumber,
  pricePerPersonEuros,
  roomVerdict
} from "./groupRent";

describe("loyer par personne", () => {
  it("divise par le nombre réel de colocataires", () => {
    expect(pricePerPersonEuros(155000, 4)).toBe(388);
    expect(pricePerPersonEuros(160000, 4)).toBe(400);
    expect(pricePerPersonEuros(140000, 2)).toBe(700);
    expect(pricePerPersonEuros(140000, 0)).toBe(1400);
  });

  it("reste cohérent avec le plafond, à l'euro près", () => {
    expect(maxTotalRentCents(4, 388)! >= 155000).toBe(true);
    expect(maxTotalRentCents(4, 387)! >= 155000).toBe(false);
  });

  it("applique le plafond le plus bas, ou aucun", () => {
    expect(maxTotalRentCents(4, 500, 1600)).toBe(160000);
    expect(maxTotalRentCents(4, undefined, 1600)).toBe(160000);
    expect(maxTotalRentCents(4)).toBeUndefined();
  });
});

describe("lecture des nombres", () => {
  it("ignore les valeurs invalides", () => {
    expect(parsePositiveNumber("387")).toBe(387);
    for (const v of ["abc", "-5", "0", "", null, undefined]) expect(parsePositiveNumber(v)).toBeUndefined();
  });

  it("limite le nombre de colocataires", () => {
    expect(parsePeople("5", 4)).toBe(5);
    for (const v of ["99", "2.5", "x", null]) expect(parsePeople(v, 3)).toBe(3);
    expect(parsePeople(null, 0)).toBe(1);
  });
});

describe("chambres", () => {
  it("explique s'il manque des chambres", () => {
    expect(roomVerdict(4, 4, "UNKNOWN")).toBe("Une chambre pour chacun");
    expect(roomVerdict(3, 4, "COMPATIBLE")).toBe("Une pièce peut servir de chambre en plus");
    expect(roomVerdict(3, 4, "UNKNOWN")).toContain("à voir avec le propriétaire");
    expect(roomVerdict(3, 4, "NOT_COMPATIBLE")).toBe("Il manque une chambre");
    expect(roomVerdict(3, 6, "COMPATIBLE")).toBe("Il manque 3 chambres");
  });
});

describe("comparaison", () => {
  const t4 = { title: "T4", pricePerPersonEuros: 388, surfaceM2: 95, numberOfRooms: 4 };
  const t3 = { title: "T3", pricePerPersonEuros: 350, surfaceM2: 80, numberOfRooms: 3 };

  it("donne le même résultat dans les deux sens", () => {
    const expected = { title: "« T3 » coûte 38 € de moins chacun", detail: "« T4 » a 15 m² de plus et une chambre de plus." };
    expect(compareListings(t4, t3)).toEqual(expected);
    expect(compareListings(t3, t4)).toEqual(expected);
  });

  it("gère l'égalité et une surface inconnue", () => {
    expect(compareListings(t4, { ...t4, title: "B", surfaceM2: null })).toEqual({
      title: "Même loyer pour chacun",
      detail: "« B » a autant de chambres."
    });
  });
});
