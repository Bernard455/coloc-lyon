import { describe, it, expect } from "vitest";
import { cleanTitle, titleProblem } from "./listingTitle";

describe("nom de l'annonce", () => {
  it("retire référence, téléphone, nom du site et majuscules", () => {
    expect(cleanTitle("CHAMBRE EN COLOCATION REF 949.")).toBe("Chambre en colocation");
    expect(cleanTitle("Bel appartement calme 06.12.34.56.78")).toBe("Bel appartement calme");
    expect(cleanTitle("Location appartement 3 pièces 71 m² - SeLoger")).toBe("Location appartement 3 pièces 71 m²");
    expect(cleanTitle("GRAND T4 MEUBLÉ LYON 7")).toBe("Grand T4 meublé Lyon 7");
    expect(cleanTitle("T4 86.51m² à louer - Gorge de loup.")).toBe("T4 86.51m² à louer - Gorge de loup");
    expect(cleanTitle("Appartement refait à neuf 2024")).toBe("Appartement refait à neuf 2024");
  });

  it("refuse ce qui ne décrit pas un logement", () => {
    expect(titleProblem("REF : 45BLANCHET")).toContain("référence");
    expect(titleProblem("Se connecter ou créer un compte")).toContain("menu");
    expect(titleProblem("Voir les 12 photos")).toContain("menu");
    expect(titleProblem("1 250 € / mois")).toContain("trop court");
    expect(titleProblem("T4")).toContain("trop court");
    expect(titleProblem("")).toContain("trop court");
  });

  it("accepte les vrais titres", () => {
    for (const title of ["CHAMBRE EN COLOCATION REF 949.", "T4 86.51m² à louer", "Coup de coeur Guillotière", "Location appartement meublé 3 pièces 71 m²"]) {
      expect(titleProblem(title)).toBeNull();
    }
  });
});
