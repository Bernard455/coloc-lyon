import { describe, it, expect } from "vitest";
import { evaluateFreshness, freshnessNotice, parseFreshness } from "./listingFreshness";

const now = new Date("2026-12-22T12:00:00Z");
const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (n: number) => new Date(now.getTime() - n * DAY);
const evaluate = (created: number, verified: number | null = null, priorityReports = false) =>
  evaluateFreshness(
    { createdAt: daysAgo(created), lastVerifiedAt: verified === null ? null : daysAgo(verified), priorityReports },
    now
  );

describe("evaluateFreshness", () => {
  it("à vérifier à partir de 45 jours, probablement obsolète à partir de 90", () => {
    expect(evaluate(44.9).freshness).toBe("OK");
    expect(evaluate(45).freshness).toBe("TO_VERIFY");
    expect(evaluate(89.9).freshness).toBe("TO_VERIFY");
    expect(evaluate(90).freshness).toBe("LIKELY_OBSOLETE");
  });

  it("une confirmation récente remet une vieille annonce à jour", () => {
    expect(evaluate(200, 1).freshness).toBe("OK");
    expect(evaluate(200, 50).freshness).toBe("TO_VERIFY");
  });

  it("les signalements rendent « à vérifier » sans jamais améliorer une annonce obsolète", () => {
    expect(evaluate(2, null, true).freshness).toBe("TO_VERIFY");
    expect(evaluate(100, null, true).freshness).toBe("LIKELY_OBSOLETE");
  });

  it("programme le prochain examen au seuil suivant, toujours dans le futur", () => {
    expect(evaluate(10).nextCheckAt).toEqual(new Date(now.getTime() + 35 * DAY));
    expect(evaluate(45).nextCheckAt).toEqual(new Date(now.getTime() + 45 * DAY));
    expect(evaluate(400).nextCheckAt).toEqual(new Date(now.getTime() + 30 * DAY));
  });
});

describe("freshnessNotice", () => {
  it("n'avertit les visiteurs que si l'annonce est probablement obsolète", () => {
    expect(freshnessNotice("OK")).toBeNull();
    expect(freshnessNotice("TO_VERIFY")).toBeNull();
    expect(freshnessNotice("LIKELY_OBSOLETE")).toContain("90 jours");
  });
});

describe("parseFreshness", () => {
  it("n'accepte que les valeurs connues", () => {
    expect(parseFreshness("TO_VERIFY")).toBe("TO_VERIFY");
    expect(parseFreshness("toString")).toBeNull();
    expect(parseFreshness(null)).toBeNull();
  });
});
