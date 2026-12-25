import { describe, it, expect } from "vitest";
import { MAX_COMPARED, readComparedIds, summarizeComparison, toggleCompared } from "./comparison";

const home = (title: string, pricePerPersonEuros: number) => ({ title, pricePerPersonEuros, surfaceM2: 80, numberOfRooms: 4 });
const items = Array.from({ length: MAX_COMPARED + 1 }, (_, i) => ({ id: `l${i}` }));

describe("choix des logements", () => {
  it("ajoute puis retire", () => {
    const one = toggleCompared([], items[0])!;
    expect(one).toEqual([items[0]]);
    expect(toggleCompared(one, items[0])).toEqual([]);
  });

  it("refuse un logement de trop, sans remplacer un choix", () => {
    const full = items.slice(0, MAX_COMPARED);
    expect(toggleCompared(full, items[MAX_COMPARED])).toBeNull();
    expect(toggleCompared(full, items[1])).toHaveLength(MAX_COMPARED - 1);
  });

  it("nettoie l'adresse du comparateur", () => {
    expect(readComparedIds("a,b,,a,c,d,e")).toEqual(["a", "b", "c", "d"]);
    expect(readComparedIds(null)).toEqual([]);
  });
});

describe("résumé", () => {
  it("attend au moins deux logements", () => {
    expect(summarizeComparison([home("A", 300)], 4)).toBeNull();
    expect(summarizeComparison([home("A", 300), home("B", 350)], 4)!.title).toBe("« A » coûte 50 € de moins chacun");
  });

  it("désigne le moins cher parmi plusieurs", () => {
    expect(summarizeComparison([home("A", 400), home("B", 350), home("C", 388)], 4)).toEqual({
      title: "« B » est le moins cher",
      detail: "3 logements choisis. Le loyer le plus bas est de 350 € chacun, les autres coûtent 38 à 50 € de plus."
    });
  });

  it("gère les égalités", () => {
    expect(summarizeComparison([home("A", 350), home("B", 350), home("C", 400)], 1)).toEqual({
      title: "2 logements sont les moins chers",
      detail: "3 logements choisis. Le loyer le plus bas est de 350 € par mois, l'autre coûte 50 € de plus."
    });
    expect(summarizeComparison([home("A", 350), home("B", 350), home("C", 350)], 4)!.detail).toBe("Ils coûtent tous 350 € chacun.");
  });
});
