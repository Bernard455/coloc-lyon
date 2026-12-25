import { describe, it, expect } from "vitest";
import {
  compareListings,
  fitsBudget,
  parsePeople,
  parsePositiveNumber,
  personalRentEuros,
  pricePerPersonEuros,
  rentCaption,
  roomVerdict,
  surfacePerPerson
} from "./groupRent";
import type { FourthRoomStatus, PropertyType } from "@/types/listing";

const flat = { propertyType: "APARTMENT" as PropertyType, numberOfRooms: 4, totalRent: 155000, surfaceM2: 95 as number | null };
const room = { ...flat, propertyType: "SINGLE_ROOM" as PropertyType, totalRent: 54000 };
const share = { ...flat, propertyType: "EXISTING_ROOMMATE_SHARE" as PropertyType, totalRent: 160000, surfaceM2: 80 };

describe("loyer par personne", () => {
  it("divise par le nombre réel de colocataires", () => {
    expect(pricePerPersonEuros(155000, 4)).toBe(388);
    expect(pricePerPersonEuros(160000, 4)).toBe(400);
    expect(pricePerPersonEuros(140000, 2)).toBe(700);
    expect(pricePerPersonEuros(140000, 0)).toBe(1400);
  });

  it("reste cohérent avec le plafond, à l'euro près", () => {
    expect(fitsBudget(flat, 4, 388)).toBe(true);
    expect(fitsBudget(flat, 4, 387)).toBe(false);
  });

  it("applique le plafond le plus bas, ou aucun", () => {
    expect(fitsBudget(flat, 4, 500, 1550)).toBe(true);
    expect(fitsBudget(flat, 4, 500, 1549)).toBe(false);
    expect(fitsBudget(flat, 4, undefined, 1549)).toBe(false);
    expect(fitsBudget(flat, 4)).toBe(true);
  });

  it("ne divise jamais le loyer d'une chambre", () => {
    for (const people of [1, 2, 4]) expect(personalRentEuros(room, people)).toBe(540);
    expect(fitsBudget(room, 4, 450)).toBe(false);
    expect(fitsBudget(room, 1, 540)).toBe(true);
  });

  it("partage une colocation formée entre ses chambres, même pour une personne seule", () => {
    for (const people of [1, 2, 6]) expect(personalRentEuros(share, people)).toBe(400);
  });

  it("explique le loyer affiché", () => {
    const euros = (l: typeof flat) => ({ ...l, totalRentEuros: l.totalRent / 100 });
    expect(rentCaption(euros(room), 4)).toBe("par mois, pour la chambre");
    expect(rentCaption(euros(share), 1)).toMatch(/^par personne, 1.600 € en tout$/);
    expect(rentCaption(euros(flat), 4)).toMatch(/^chacun, 1.550 € en tout$/);
    expect(rentCaption(euros(flat), 1)).toBe("par mois");
    expect(rentCaption(euros(flat))).toMatch(/^par chambre/);
  });

  it("donne la surface de chacun seulement quand elle a un sens", () => {
    expect(surfacePerPerson(flat, 4)).toBe(24);
    expect(surfacePerPerson(share, 1)).toBe(20);
    expect(surfacePerPerson(flat, 1)).toBeNull();
    expect(surfacePerPerson(room, 4)).toBeNull();
    expect(surfacePerPerson({ ...flat, surfaceM2: null }, 4)).toBeNull();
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
    const verdict = (numberOfRooms: number, people: number, fourthRoomStatus: FourthRoomStatus) =>
      roomVerdict({ propertyType: "APARTMENT", numberOfRooms, fourthRoomStatus }, people);
    expect(verdict(4, 4, "UNKNOWN")).toBe("Une chambre pour chacun");
    expect(verdict(3, 4, "COMPATIBLE")).toBe("Une pièce peut servir de chambre en plus");
    expect(verdict(3, 4, "UNKNOWN")).toContain("à voir avec le propriétaire");
    expect(verdict(3, 4, "NOT_COMPATIBLE")).toBe("Il manque une chambre");
    expect(verdict(3, 6, "COMPATIBLE")).toBe("Il manque 3 chambres");
    expect(verdict(2, 1, "UNKNOWN")).toBe("Tout le logement pour toi");
  });

  it("ne promet pas une chambre à chacun quand une seule est à louer", () => {
    expect(roomVerdict({ ...room, fourthRoomStatus: "UNKNOWN" }, 4)).toBe("Une seule chambre à louer");
    expect(roomVerdict({ ...share, fourthRoomStatus: "UNKNOWN" }, 1)).toBe("Une colocation déjà formée");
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
