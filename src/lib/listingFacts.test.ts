import { describe, expect, it } from "vitest";
import { floorLabel, listingFacts, rentLines, type FactsInput } from "./listingFacts";

const home: FactsInput = {
  propertyType: "APARTMENT", numberOfRooms: 3, surfaceM2: 82.5, numberOfBathrooms: 1, floor: "3",
  dpeRating: "C", furnished: true, fourthRoomStatus: "UNKNOWN"
};
const flags = { balcony: true, parking: false, pets: null, elevator: null };

describe("listingFacts", () => {
  it("sépare ce qui est connu, absent et inconnu", () => {
    const facts = listingFacts(home, flags, 3);
    expect(facts.main.map((f) => f.value)).toEqual(["82,5 m²", "3 chambres", "1 salle de bain", "3e étage", "DPE C"]);
    expect(facts.main[0].detail).toBe("28 m² chacun");
    expect(facts.main[1].detail).toBe("Une chambre pour chacun");
    expect(facts.present).toEqual(["Meublé", "Balcon / terrasse"]);
    expect(facts.absent).toEqual(["parking / garage"]);
    expect(facts.unknown).toEqual(["animaux acceptés", "ascenseur"]);
  });

  it("ne présente jamais une information inconnue comme un non", () => {
    const facts = listingFacts({ ...home, surfaceM2: null, dpeRating: null, furnished: null, floor: " ", numberOfBathrooms: null }, flags, null);
    expect(facts.unknown).toEqual(["surface", "DPE", "meublé", "animaux acceptés", "ascenseur"]);
    expect(facts.main).toEqual([{ value: "3 chambres", detail: undefined }]);
  });

  it("décrit le logement autour d'une chambre à louer", () => {
    expect(listingFacts({ ...home, propertyType: "SINGLE_ROOM" }, flags, 1).main[1]).toEqual({ value: "1 chambre", detail: "dans un logement de 3 chambres" });
  });
});

describe("floorLabel", () => {
  it("écrit l'étage en toutes lettres", () => {
    expect(["0", "1", "2", "dernier étage"].map(floorLabel)).toEqual(["Rez-de-chaussée", "1er étage", "2e étage", "dernier étage"]);
  });
});

describe("rentLines", () => {
  const rent = { totalRent: 90000, chargesIncluded: true, numberOfRooms: 3 };
  it("adapte le texte à ce qui est partagé", () => {
    expect(rentLines({ ...rent, propertyType: "APARTMENT" }, 3)).toEqual({ caption: "chacun par mois, à 3", detail: "900 € au total, charges comprises" });
    expect(rentLines({ ...rent, propertyType: "APARTMENT" }, 1)).toEqual({ caption: "par mois", detail: "Charges comprises" });
    expect(rentLines({ ...rent, propertyType: "SINGLE_ROOM", chargesIncluded: false }, 3)).toEqual({ caption: "par mois, pour la chambre", detail: "Charges non comprises" });
  });
});
