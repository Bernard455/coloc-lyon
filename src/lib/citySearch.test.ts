import { describe, it, expect } from "vitest";
import {
  ALL_FRANCE,
  BIG_CITIES,
  expandSelection,
  findCityInText,
  resetCommunes,
  searchCities,
  selectionLabel,
  suggestedCommunes,
  toggleCity,
  toggleCommune,
  toggleOption
} from "./citySearch";

const lyon = toggleCity(ALL_FRANCE, "Lyon");

describe("choix des villes", () => {
  it("cherche dans toute la France par défaut", () => {
    expect(expandSelection(ALL_FRANCE)).toEqual([]);
    expect(selectionLabel(ALL_FRANCE)).toBe("Toute la France");
  });

  it("inclut les alentours d'une grande ville", () => {
    expect(expandSelection(lyon)).toEqual(expect.arrayContaining(["Lyon", "Villeurbanne", "Bron", "Oullins"]));
    expect(selectionLabel(lyon)).toBe("Lyon et alentours");
  });

  it("se limite aux communes précisées", () => {
    const bron = toggleCommune(lyon, "Lyon", "Bron");
    expect(expandSelection(bron)).toEqual(["Bron"]);
    expect(expandSelection(toggleCommune(bron, "Lyon", "Lyon"))).toEqual(["Bron", "Lyon"]);
    expect(selectionLabel(bron)).toBe("Bron");
  });

  it("revient à toute la zone quand on retire la dernière commune", () => {
    const bron = toggleCommune(lyon, "Lyon", "Bron");
    expect(toggleCommune(bron, "Lyon", "Bron")).toEqual(lyon);
    expect(resetCommunes(bron, "Lyon")).toEqual(lyon);
  });

  it("oublie les communes quand on retire la ville", () => {
    expect(toggleCity(toggleCommune(lyon, "Lyon", "Bron"), "Lyon")).toEqual(ALL_FRANCE);
  });

  it("garde une ville ajoutée librement", () => {
    const vienne = toggleCity(ALL_FRANCE, "Vienne");
    expect(expandSelection(vienne)).toEqual(["Vienne"]);
    expect(selectionLabel(toggleCity(toggleCity(vienne, "Lyon"), "Paris"))).toBe("Vienne et 2 autres");
  });

  it("propose quelques communes et celles déjà choisies", () => {
    const paris = toggleCommune(ALL_FRANCE, "Paris", "Sarcelles");
    expect(suggestedCommunes(paris, "Paris")).toContain("Sarcelles");
    expect(suggestedCommunes(paris, "Paris").length).toBeLessThanOrEqual(13);
    expect(suggestedCommunes(paris, "Vienne")).toEqual([]);
  });
});

describe("recherche d'une ville", () => {
  it("ignore les accents, tirets et majuscules", () => {
    expect(searchCities("saint etienne")[0]).toEqual({ city: "Saint-Étienne", parent: null });
    expect(searchCities("SARCEL")).toEqual([{ city: "Sarcelles", parent: "Paris" }]);
    expect(searchCities("  ")).toEqual([]);
  });

  it("rattache une commune à sa grande ville", () => {
    const [option] = searchCities("bron");
    expect(option).toEqual({ city: "Bron", parent: "Lyon" });
    expect(expandSelection(toggleOption(ALL_FRANCE, option))).toEqual(["Bron"]);
  });

  it("ne reconnaît que des mots entiers dans une phrase", () => {
    expect(findCityInText("Colocation pour 6 personnes à Marseille.")).toEqual({ city: "Marseille", parent: null });
    expect(findCityInText("un appart à Saint-Denis")).toEqual({ city: "Saint-Denis", parent: "Paris" });
    expect(findCityInText("un pauvre studio")).toBeNull();
  });

  it("propose les grandes villes", () => {
    expect(BIG_CITIES).toEqual(expect.arrayContaining(["Paris", "Marseille", "Lyon", "Toulouse", "Lille"]));
  });
});
