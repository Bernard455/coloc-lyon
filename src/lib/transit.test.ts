import { describe, it, expect } from "vitest";
import { distanceLabel, findTransit, metersBetween, nearestLines, searchedModes, transitLabel, type TransitArea, type TransitLine, type TransitStop } from "./transit";
import { nearbyTransit, TRANSIT_AREAS } from "./transitAreas";

const line = (mode: TransitLine["mode"], name: string, distanceM: number): TransitLine => ({ mode, line: name, stop: "Arrêt", distanceM });

describe("transports proches, données réelles", () => {
  it("trouve les métros 13 et 14, le RER D puis le RER B à Saint-Denis Pleyel", () => {
    const { lines, areas } = nearbyTransit({ latitude: 48.918, longitude: 2.3464, postalCode: "93200" });
    expect(lines.map(transitLabel)).toEqual(["Métro 14", "RER D", "Métro 13", "RER B"]);
    expect(lines[0]).toMatchObject({ stop: "Saint-Denis Pleyel" });
    expect(lines[0].distanceM).toBeLessThan(100);
    expect(areas.map((a) => a.source)).toEqual(["Île-de-France Mobilités"]);
  });

  it("trouve les réseaux des grandes villes, et les bus autour", () => {
    const near = (latitude: number, longitude: number) => nearbyTransit({ latitude, longitude, postalCode: "00000" }).lines.map(transitLabel);
    expect(near(50.631, 3.0605)).toEqual(["Métro 1", "Métro 2", "Tram"]);
    expect(near(48.1098, -1.6795)).toEqual(["Métro a", "Métro b"]);
    expect(near(48.5836, 7.7446).sort()).toEqual(["Tram A", "Tram B", "Tram C", "Tram D", "Tram F"]);
    expect(near(48.024, -1.746)).toContain("Bus C7");
    expect(near(43.6057, 1.4487)).toEqual(["Métro A", "Métro B"]);
    expect(near(43.5622, 1.4631)).toContain("Câble Téléo");
    expect(near(44.8449, -0.5733)).toEqual(expect.arrayContaining(["Tram B", "Tram C", "Tram D"]));
    expect(near(47.2133, -1.558).sort()).toEqual(["Tram 1", "Tram 2", "Tram 3"]);
    expect(near(43.2858, 5.3838)).toEqual(expect.arrayContaining(["Métro 1", "Métro 2", "Tram T3"]));
    const lyon = near(45.7537, 4.847);
    expect(lyon).toEqual(expect.arrayContaining(["Métro B", "Métro D", "Tram T1"]));
  });

  it("dit « pas encore » hors des villes couvertes, au lieu de « rien »", () => {
    expect(nearbyTransit({ latitude: 44.35, longitude: 2.57, postalCode: "12000" })).toEqual({ lines: [], areas: [] });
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
  const area = (stops: TransitStop[]): TransitArea => ({ source: "Test", url: "", licence: "", updatedAt: "", modes: ["tram", "bus"], stops });
  const home = { latitude: LAT, longitude: 4, postalCode: "01000" };

  it("garde l'arrêt le plus proche de chaque ligne", () => {
    const { lines } = findTransit(home, [area([at("TRAM", "T1", 900), at("TRAM", "T1", 300), at("METRO", "B", 2000)])]);
    expect(lines.map((l) => [l.line, l.stop])).toEqual([["T1", "T1 300"]]);
  });

  it("propose les bus quand rien sur rails n'est tout près", () => {
    expect(findTransit(home, [area([at("BUS", "35", 120), at("TRAIN", "", 900), at("BUS", "9", 800)])]).lines.map(transitLabel)).toEqual(["Train", "Bus 35"]);
    expect(findTransit(home, [area([at("BUS", "35", 120), at("METRO", "B", 300)])]).lines.map(transitLabel)).toEqual(["Métro B"]);
  });

  it("reconnaît une commune couverte même sans arrêt tout près", () => {
    const far = findTransit(home, [area([at("BUS", "35", 2500)])]);
    expect(far.lines).toEqual([]);
    expect(searchedModes(far.areas)).toBe("tram ni bus");
    expect(findTransit(home, [area([at("BUS", "35", 4000)])]).areas).toEqual([]);
  });

  it("limite le nombre de lignes affichées", () => {
    expect(nearestLines(["1", "2", "3", "4", "5", "6"].map((n) => line("METRO", n, 200))).map((l) => l.line)).toEqual(["1", "2", "3", "4", "5"]);
    expect(nearestLines(["1", "2", "3", "4"].map((n) => line("BUS", n, 200)))).toHaveLength(3);
  });

  it("écrit les distances simplement", () => {
    expect([3, 84, 446, 997, 1120].map(distanceLabel)).toEqual(["10 m", "80 m", "450 m", "1 km", "1,1 km"]);
    expect(metersBetween(LAT, 4, LAT, 4)).toBe(0);
  });
});
