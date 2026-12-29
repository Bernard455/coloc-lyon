import { describe, expect, it } from "vitest";
import type { PropertyType } from "@/types/listing";
import { closestFirst, othersIntro } from "./otherListings";

const home = (id: string, propertyType: PropertyType, numberOfRooms: number, euros: number) => ({ id, propertyType, numberOfRooms, totalRent: euros * 100 });
const ids = (list: { id: string }[]) => list.map((h) => h.id);

describe("closestFirst", () => {
  it("met d'abord les logements qui ont assez de chambres, même plus chers", () => {
    const homes = [home("deux", "APARTMENT", 2, 900), home("quatre", "APARTMENT", 4, 3000), home("trois", "HOUSE", 3, 1000)];
    expect(ids(closestFirst(homes, 4))).toEqual(["quatre", "trois", "deux"]);
  });

  it("départage par le loyer de chacun", () => {
    expect(ids(closestFirst([home("cher", "APARTMENT", 2, 1200), home("moins", "APARTMENT", 2, 1000)], 4))).toEqual(["moins", "cher"]);
  });

  it("met une chambre ou une colocation déjà formée en dernier pour un groupe", () => {
    const homes = [home("chambre", "SINGLE_ROOM", 4, 400), home("coloc", "EXISTING_ROOMMATE_SHARE", 5, 2500), home("t3", "APARTMENT", 2, 1500)];
    expect(ids(closestFirst(homes, 4))).toEqual(["t3", "chambre", "coloc"]);
  });

  it("ne regarde que le loyer pour une personne seule", () => {
    expect(ids(closestFirst([home("t3", "APARTMENT", 2, 1500), home("chambre", "SINGLE_ROOM", 4, 400)], 1))).toEqual(["chambre", "t3"]);
  });

  it("ne modifie pas la liste reçue", () => {
    const homes = [home("a", "APARTMENT", 1, 900), home("b", "APARTMENT", 4, 900)];
    closestFirst(homes, 4);
    expect(ids(homes)).toEqual(["a", "b"]);
  });
});

describe("othersIntro", () => {
  it("accorde la phrase au nombre et à la personne", () => {
    expect(othersIntro(1, 1)).toBe("Voici le logement le plus proche de ta recherche. Il ne correspond pas à tous tes critères.");
    expect(othersIntro(3, 4)).toBe("Voici les 3 logements les plus proches de votre recherche. Ils ne correspondent pas à tous vos critères.");
  });
});
