import { describe, expect, it } from "vitest";
import { addDays, dayColumn, isBot, lastDays, monthTotals, parisDay, viewedPage, viewSchema, viewSource } from "./pageViews";

describe("viewedPage", () => {
  it("reconnaît les pages du site", () => {
    expect(viewedPage("/")).toEqual({ page: "accueil" });
    expect(viewedPage("/listing/abc123")).toEqual({ page: "annonce", listingId: "abc123" });
    expect(viewedPage("/cgu")).toEqual({ page: "legal" });
  });
  it("ne garde jamais l'identifiant d'un groupe ou d'une annonce personnelle", () => {
    expect(viewedPage("/groupes/secret")).toEqual({ page: "groupes" });
    expect(viewedPage("/mes-annonces/abc")).toEqual({ page: "mes-annonces" });
  });
  it("ignore l'équipe et les adresses inconnues", () => {
    for (const path of ["/admin", "/admin/annonces/x", "/dashboard", "/nimporte", "/constructor", "/listing"]) expect(viewedPage(path)).toBeNull();
  });
});

describe("viewSource", () => {
  const from = (referrer: string) => viewSource(referrer, "coloc-lyon.vercel.app");
  it("range les sites par type, sans garder leur adresse", () => {
    expect(from("")).toBe("direct");
    expect(from("pas une adresse")).toBe("direct");
    expect(from("https://www.google.fr/")).toBe("recherche");
    expect(from("https://www.google.co.uk/")).toBe("recherche");
    expect(from("https://l.instagram.com/")).toBe("reseau");
    expect(from("https://t.co/abc")).toBe("reseau");
    expect(from("https://forum-etudiant.fr/sujet")).toBe("autre");
    expect(from("https://notgoogle.com.pirate.fr/")).toBe("autre");
  });
  it("ne compte pas une visite qui continue ou revient de la connexion", () => {
    expect(from("https://coloc-lyon.vercel.app/favoris")).toBeNull();
    expect(from("https://accounts.google.com/")).toBeNull();
  });
});

describe("viewSchema", () => {
  it("refuse tout ce qui n'est pas prévu", () => {
    expect(viewSchema.safeParse({ page: "accueil", source: "direct" }).success).toBe(true);
    expect(viewSchema.safeParse({ page: "inventee" }).success).toBe(false);
    expect(viewSchema.safeParse({ page: "annonce", listingId: "a/b" }).success).toBe(false);
    expect(viewSchema.safeParse({ page: "accueil", source: "https://x.fr" }).success).toBe(false);
  });
});

describe("robots et jours", () => {
  it("écarte les robots déclarés", () => {
    expect(isBot(null)).toBe(true);
    expect(isBot("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(isBot("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36")).toBe(false);
  });
  it("change de jour à minuit à Paris", () => {
    expect(parisDay(new Date("2026-12-30T22:59:00Z"))).toBe("2026-12-30");
    expect(parisDay(new Date("2026-12-30T23:01:00Z"))).toBe("2026-12-31");
    expect(parisDay(new Date("2026-07-01T22:30:00Z"))).toBe("2026-07-02");
    expect(dayColumn("2026-12-30").toISOString()).toBe("2026-12-30T00:00:00.000Z");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("totaux", () => {
  const totals = [{ day: "2026-11-30", count: 4 }, { day: "2026-12-01", count: 2 }, { day: "2026-12-03", count: 5 }];
  it("complète les jours vides", () => {
    expect(lastDays(totals, "2026-12-03", 3)).toEqual([{ day: "2026-12-01", count: 2 }, { day: "2026-12-02", count: 0 }, { day: "2026-12-03", count: 5 }]);
  });
  it("additionne par mois, le plus récent d'abord", () => {
    expect(monthTotals(totals)).toEqual([{ month: "2026-12", count: 7 }, { month: "2026-11", count: 4 }]);
  });
});
