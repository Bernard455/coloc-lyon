import { describe, it, expect } from "vitest";
import { extractListingUrl, parseListingText, sourceFromUrl } from "./listingTextParser";

const LEBONCOIN = `Grand T4 lumineux proche métro Guillotière
1 550 € charges comprises
Lyon 69007 7e arrondissement
Critères
Type de bien
Appartement
Meublé / Non meublé
Meublé
Surface habitable
95 m²
Nombre de pièces
5
Nombre de chambres : 4
Classe énergie
C
Description
Bel appartement de 95 m2, 4 chambres, 2 salles de bain, balcon, sans ascenseur.
12 rue de la Guillotière. Dépôt de garantie : 3 100 €. Animaux acceptés.
Contact : 06 12 34 56 78`;

describe("lien de l'annonce", () => {
  it("retrouve le lien dans un message partagé et retire le suivi", () => {
    expect(extractListingUrl("Regarde ! https://www.leboncoin.fr/ad/locations/123?utm_source=x&a=1.")).toBe(
      "https://www.leboncoin.fr/ad/locations/123?a=1"
    );
    expect(extractListingUrl("javascript:alert(1)")).toBeNull();
    expect(extractListingUrl("pas de lien")).toBeNull();
  });

  it("reconnaît le site sans se faire tromper", () => {
    expect(sourceFromUrl("https://www.leboncoin.fr/ad/1")).toBe("LEBONCOIN");
    expect(sourceFromUrl("https://leboncoin.fr.exemple.com/ad/1")).toBe("OTHER");
    expect(sourceFromUrl("https://www.pap.fr/annonces/x")).toBe("PAP");
  });

  it("utilise l'adresse du lien quand le texte n'est pas collé", () => {
    const p = parseListingText("https://www.seloger.com/annonces/locations/appartement/toulouse-31/123.htm", "");
    expect(p).toMatchObject({ source: "SELOGER", city: "Toulouse", propertyType: "APARTMENT" });
    expect(p.title).toBeUndefined();
    expect(p.totalRentEuros).toBeUndefined();
  });
});

describe("texte de l'annonce", () => {
  const p = parseListingText("https://www.leboncoin.fr/ad/locations/123", LEBONCOIN);

  it("remplit les informations principales", () => {
    expect(p).toMatchObject({
      title: "Grand T4 lumineux proche métro Guillotière",
      propertyType: "APARTMENT",
      totalRentEuros: 1550,
      chargesIncluded: true,
      surfaceM2: 95,
      numberOfRooms: 4,
      numberOfBathrooms: 2,
      dpeRating: "C",
      city: "Lyon",
      postalCode: "69007",
      neighborhood: "Guillotière",
      address: "12 rue de la Guillotière",
      hasBalcony: true,
      hasElevator: false,
      furnished: true,
      petsAllowed: true
    });
  });

  it("n'invente rien et ne recopie ni le texte ni le téléphone", () => {
    expect(p.hasParking).toBeUndefined();
    expect(JSON.stringify(p)).not.toContain("06 12");
    expect(p.description).toContain("annonce d'origine");
    expect(p.description).not.toContain("Bel appartement");
  });

  it("ne confond pas loyer, caution, charges et prix par personne", () => {
    expect(parseListingText("", "Caution : 2 000 €\nCharges : 200 €\nLoyer 1200 € hors charges").totalRentEuros).toBe(1200);
    expect(parseListingText("", "Soit 400 € par personne, 1600 € par mois").totalRentEuros).toBe(1600);
    expect(parseListingText("", "Loyer : 1.450,50 € CC").totalRentEuros).toBe(1450);
  });

  it("déduit les chambres du nombre de pièces", () => {
    expect(parseListingText("", "Appartement T4 vide de 80m2").numberOfRooms).toBe(3);
    expect(parseListingText("", "Appartement T4 vide de 80m2").furnished).toBe(false);
    expect(parseListingText("", "Maison 6 pièces").numberOfRooms).toBe(5);
  });

  it("lit une ville avant ou après le code postal", () => {
    expect(parseListingText("", "Maison à louer 21000 Dijon")).toMatchObject({ city: "Dijon", postalCode: "21000" });
    expect(parseListingText("", "Maison située à Villeurbanne (69100)")).toMatchObject({ city: "Villeurbanne", postalCode: "69100" });
  });

  it("retire un téléphone placé dans le titre", () => {
    expect(parseListingText("", "Bel appartement calme 06.12.34.56.78").title).toBe("Bel appartement calme");
  });

  it("supporte un texte vide", () => {
    expect(parseListingText("", "")).toEqual({});
  });
});
