import { describe, it, expect } from "vitest";
import { extractListingUrl, parseListingText, readListing, sourceFromUrl } from "./listingTextParser";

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
    expect(parseListingText("", "Loyer : 1.450,50 € CC").totalRentEuros).toBe(1450.5);
  });

  it("ne prend jamais la surface d'une pièce pour celle du logement", () => {
    const surface = (text: string) => parseListingText("", text).surfaceM2;
    expect(surface("Chambre de 12 m², séjour 30 m², terrasse : 15 m²")).toBeUndefined();
    expect(surface("Appartement de 82,5 m² avec une chambre de 12 m² et 15 m² de terrasse")).toBe(82.5);
    expect(surface("Surface habitable : 95 m²\nTerrain 300 m²\nCuisine (10 m²)")).toBe(95);
    expect(surface("T4 avec 3 chambres, 95 m2")).toBe(95);
    expect(surface("3 chambres de 11 m² chacune")).toBeUndefined();
    expect(surface("Maison 110 m² sur un terrain de 400 m²")).toBe(110);
  });

  it("laisse vide quand deux valeurs sont possibles (autres annonces copiées avec)", () => {
    const p = parseListingText(
      "",
      "Appartement 95 m² 4 chambres 1550 € 69007 Lyon\nAnnonces similaires\nAppartement 60 m² 2 chambres 980 € 69100 Villeurbanne"
    );
    for (const key of ["surfaceM2", "numberOfRooms", "totalRentEuros", "postalCode"] as const) expect(p[key]).toBeUndefined();
  });

  it("ne confond pas les chambres avec le nombre de la ligne suivante", () => {
    expect(parseListingText("", "4 chambres\n2 salles de bain\n1 rue Alsace Lorraine")).toMatchObject({ numberOfRooms: 4, numberOfBathrooms: 2 });
    expect(parseListingText("", "Chambres : 3").numberOfRooms).toBe(3);
  });

  it("ne devine pas les chambres d'un T4 ni un total de salles d'eau", () => {
    const p = parseListingText("", "Appartement T4 vide de 80m2, 1 salle de bain et 1 salle d'eau");
    expect(p.numberOfRooms).toBeUndefined();
    expect(p.numberOfBathrooms).toBeUndefined();
    expect(p.furnished).toBe(false);
  });

  it("lit les formes courantes du loyer", () => {
    const rent = (text: string) => parseListingText("", text);
    expect(rent("Loyer charges comprises : 1 550 €")).toMatchObject({ totalRentEuros: 1550, chargesIncluded: true });
    expect(rent("1 400 € HC, 1 550 € CC")).toMatchObject({ totalRentEuros: 1550, chargesIncluded: true });
    expect(rent("Loyer 1400 € hors charges, dont 100 € de charges")).toMatchObject({ totalRentEuros: 1400, chargesIncluded: false });
    expect(rent("Loyer 1550 €/mois dont 150 € de charges\nDépôt de garantie\n3 100 €").totalRentEuros).toBe(1550);
    expect(rent("400 € par personne").totalRentEuros).toBeUndefined();
  });

  it("lit une annonce d'agence avec complément de loyer et centimes au point", () => {
    const p = parseListingText("https://www.bienici.com/annonce/1", `T4 86.51m² à louer - Quartier calme.
Cet appartement de type T4 de 86.51m² se compose d'une entrée, de trois chambre, d'une salle de bain et d'un WC.
Loyer initial : 1 141.93 €
Complément de loyer (justifié par la cuisine) : 96.19 €
Provisions sur charges : 34.75€
Loyer finale comprenant le complément de loyer et les charges : 1272.87€
Le loyer de référence est de 11 € par m², soit pour 86.51m², un loyer de 951.61 € hors charges et complément.
Dépôt de garantie : 1 238.12€
Honoraires : 1 135.01 € TTC`);
    expect(p).toMatchObject({ surfaceM2: 86.51, totalRentEuros: 1272.87, chargesIncluded: true, numberOfRooms: 3 });
  });

  it("n'annonce pas un équipement incertain", () => {
    expect(parseListingText("", "Parking public à proximité, garage à vélos").hasParking).toBeUndefined();
    expect(parseListingText("", "Parking en option").hasParking).toBeUndefined();
    expect(parseListingText("", "Bel appartement proche de Lyon").city).toBeUndefined();
    expect(parseListingText("", "DPE : A B C D E F G").dpeRating).toBeUndefined();
    expect(parseListingText("", "Agence du Parc, 5 rue Victor Hugo").address).toBeUndefined();
  });

  it("lit une ville avant ou après le code postal", () => {
    expect(parseListingText("", "Maison à louer 21000 Dijon")).toMatchObject({ city: "Dijon", postalCode: "21000" });
    expect(parseListingText("", "Maison située à Villeurbanne (69100)")).toMatchObject({ city: "Villeurbanne", postalCode: "69100" });
  });

  it("retire un téléphone placé dans le titre", () => {
    expect(parseListingText("", "Bel appartement calme 06.12.34.56.78").title).toBe("Bel appartement calme");
  });

  it("ne prend ni référence ni menu pour titre, et préfère le nom recopié", () => {
    const text = "Se connecter\nREF : 45BLANCHET\nAppartement meublé quartier Blanchet\n64 m²";
    expect(parseListingText("", text).title).toBe("Appartement meublé quartier Blanchet");
    expect(readListing("", text, undefined, "GRAND T3 PLACE BLANCHET").parsed.title).toBe("Grand T3 place blanchet");
    expect(readListing("", text, undefined, "REF : 45BLANCHET").parsed.title).toBe("Appartement meublé quartier Blanchet");
  });

  it("supporte un texte vide", () => {
    expect(parseListingText("", "")).toEqual({});
  });
});
