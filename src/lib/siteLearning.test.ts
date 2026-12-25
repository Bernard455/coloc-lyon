import { describe, it, expect } from "vitest";
import { chooseReading, gradeReadings, learnSite, NO_TRUST, readingsOf, siteOf } from "./siteLearning";
import { readListing } from "./listingTextParser";

const URL = "https://www.bienici.com/annonce/1";
// Page copiée en entier : l'annonce, puis une autre annonce du même site.
const page = (surface: number, other: number) => `Appartement ${surface} m² à louer\nRue calme\nAnnonces similaires\nAppartement ${other} m²`;

function publish(surface: number, other: number, final = surface, trust = NO_TRUST) {
  const { readings, used } = readListing(URL, page(surface, other), trust);
  return gradeReadings(URL, { readings, used }, { surfaceM2: final });
}

describe("apprentissage par site", () => {
  it("laisse vide au début, puis remplit après 3 annonces confirmées", () => {
    const read = (trust = NO_TRUST) => readListing(URL, page(72, 110), trust).parsed.surfaceM2;
    expect(read()).toBeUndefined();
    const records = [publish(95, 60), publish(80, 120)];
    expect(read(learnSite(records))).toBeUndefined();
    records.push(publish(64, 90));
    const trust = learnSite(records);
    expect(trust.count).toBe(3);
    expect(trust.trusted.surfaceM2).toContain("title");
    expect(trust.trusted.surfaceM2).not.toContain("largest");
    expect(read(trust)).toBe(72);
  });

  it("arrête d'utiliser une méthode qui se trompe", () => {
    const good = [publish(95, 60), publish(80, 120), publish(64, 90)];
    expect(learnSite([...good, publish(70, 50, 50)]).trusted.surfaceM2).toBeUndefined();
  });

  it("ne se confirme pas lui-même quand la personne ne touche à rien", () => {
    const trust = learnSite([publish(95, 60), publish(80, 120), publish(64, 90)]);
    expect(publish(72, 110, 72, trust)?.fields.surfaceM2).toEqual({ right: [], wrong: ["largest"] });
    expect(publish(72, 110, 40, trust)?.fields.surfaceM2?.right).toEqual([]);
  });

  it("ne croit plus la lecture stricte si elle est corrigée plusieurs fois", () => {
    const wrong = { site: "x.fr", fields: { surfaceM2: { right: [], wrong: ["sure"] } } };
    expect(learnSite([wrong]).distrusted).toEqual([]);
    const trust = learnSite([wrong, wrong]);
    expect(chooseReading("surfaceM2", { surfaceM2: { sure: 50 } }, trust)).toBeNull();
    expect(chooseReading("numberOfRooms", { numberOfRooms: { sure: 3 } }, trust)?.value).toBe(3);
  });

  it("deux méthodes fiables en désaccord : case vide", () => {
    const trust = { count: 5, trusted: { surfaceM2: ["title" as const, "first" as const] }, distrusted: [] };
    expect(chooseReading("surfaceM2", { surfaceM2: { title: 70, first: 90 } }, trust)).toBeNull();
    expect(chooseReading("surfaceM2", { surfaceM2: { title: 70, first: 70 } }, trust)?.value).toBe(70);
  });

  it("un arrondi compte comme juste, pas une autre valeur", () => {
    const grade = (final: number) => gradeReadings(URL, { readings: { surfaceM2: { sure: 86.51 } }, used: {} }, { surfaceM2: final });
    expect(grade(87)?.fields.surfaceM2?.right).toEqual(["sure"]);
    expect(grade(80)?.fields.surfaceM2?.wrong).toEqual(["sure"]);
    expect(gradeReadings(URL, { readings: {}, used: {} }, { surfaceM2: 80 })).toBeNull();
  });

  it("chaque site est séparé et les données illisibles sont ignorées", () => {
    expect(siteOf(URL)).toBe("bienici.com");
    expect(siteOf("pas un lien")).toBeNull();
    expect(learnSite([null, { site: 3 }, "x", { site: "a.fr", fields: { surfaceM2: { right: ["autre"], wrong: [] } } }])).toEqual(NO_TRUST);
  });

  it("propose les lectures dans l'ordre du texte", () => {
    expect(readingsOf(undefined, [80, 60, 60], [80])).toEqual({ title: 80, first: 80, most: 60, largest: 80 });
    expect(readingsOf(undefined, [], [])).toEqual({});
  });
});
