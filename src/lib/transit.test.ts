import { describe, it, expect } from "vitest";
import { distanceLabel, findTransit, metersBetween, nearestLines, transitLabel, type TransitArea, type TransitLine, type TransitStop } from "./transit";
import { nearbyTransit, TRANSIT_AREAS } from "./transitAreas";

const line = (mode: TransitLine["mode"], name: string, distanceM: number): TransitLine => ({ mode, line: name, stop: "Arrêt", distanceM });

describe("transports proches, données réelles", () => {
  it("trouve les métros 13 et 14, le RER D puis le RER B à Saint-Denis Pleyel", () => {
    const { lines, area } = nearbyTransit({ latitude: 48.918, longitude: 2.3464, postalCode: "93200" });
    expect(lines.map(transitLabel)).toEqual(["Métro 14", "RER D", "Métro 13", "RER B"]);
    expect(lines[0]).toMatchObject({ stop: "Saint-Denis Pleyel" });
    expect(lines[0].distanceM).toBeLessThan(100);
    expect(area?.source).toBe("Île-de-France Mobilités");
  });

  it("dit « pas encore » hors des villes couvertes, au lieu de « rien »", () => {
    expect(nearbyTransit({ latitude: 45.755, longitude: 4.842, postalCode: "69003" })).toEqual({ lines: [], area: null });
  });

  it("ne contient que des arrêts bien formés", () => {
    for (const area of TRANSIT_AREAS) {
      expect(area.stops.length).toBeGreaterThan(100);
      for (const [mode, , stop, latitude, longitude] of area.stops) {
        expect(transitLabel({ mode, line: "" })).not.toContain("undefined");
        expect(stop.length).toBeGreaterThan(0);
        expect(latitude > 41 && latitude < 52 && longitude > -6 && longitude < 10).toBe(true);
      }
    }
  });
});

describe("choix des lignes", () => {
  const LAT = 45;
  const at = (mode: TransitStop[0], name: string, meters: number): TransitStop => [mode, name, `${name} ${meters}`, LAT + meters / 111_195, 4];
  const area = (stops: TransitStop[]): TransitArea => ({ source: "Test", url: "", updatedAt: "", postalPrefixes: ["01"], modes: "", stops });
  const home = { latitude: LAT, longitude: 4, postalCode: "01000" };

  it("garde l'arrêt le plus proche de chaque ligne", () => {
    const { lines } = findTransit(home, [area([at("TRAM", "T1", 900), at("TRAM", "T1", 300), at("METRO", "B", 2000)])]);
    expect(lines.map((l) => [l.line, l.stop])).toEqual([["T1", "T1 300"]]);
  });

  it("propose les bus quand rien sur rails n'est tout près", () => {
    expect(findTransit(home, [area([at("BUS", "35", 120), at("TRAIN", "", 900), at("BUS", "9", 800)])]).lines.map(transitLabel)).toEqual(["Train", "Bus 35"]);
    expect(findTransit(home, [area([at("BUS", "35", 120), at("METRO", "B", 300)])]).lines.map(transitLabel)).toEqual(["Métro B"]);
  });

  it("limite le nombre de lignes affichées", () => {
    expect(nearestLines(["1", "2", "3", "4", "5"].map((n) => line("METRO", n, 200))).map((l) => l.line)).toEqual(["1", "2", "3", "4"]);
    expect(nearestLines(["1", "2", "3", "4"].map((n) => line("BUS", n, 200)))).toHaveLength(3);
  });

  it("écrit les distances simplement", () => {
    expect([3, 84, 446, 997, 1120].map(distanceLabel)).toEqual(["10 m", "80 m", "450 m", "1 km", "1,1 km"]);
    expect(metersBetween(LAT, 4, LAT, 4)).toBe(0);
  });
});
