import { describe, it, expect } from "vitest";
import {
  checkReportLimits,
  countDistinctReporters,
  fingerprintCutoff,
  groupReportsByListing,
  isHoneypotFilled,
  isPriorityReport,
  reportInputSchema,
  type PastReport
} from "./listingReports";

const now = new Date("2026-12-22T12:00:00Z");
const HOUR = 60 * 60 * 1000;
const report = (listingId: string, hoursAgo: number, reporterHash: string | null = "a"): PastReport => ({
  listingId,
  reporterHash,
  createdAt: new Date(now.getTime() - hoursAgo * HOUR)
});

describe("reportInputSchema", () => {
  it("accepte un motif connu, avec ou sans commentaire", () => {
    expect(reportInputSchema.safeParse({ reason: "ALREADY_RENTED" }).success).toBe(true);
    expect(reportInputSchema.safeParse({ reason: "OTHER", comment: "a".repeat(500) }).success).toBe(true);
  });

  it("refuse un motif inconnu, un commentaire trop long ou un corps vide", () => {
    expect(reportInputSchema.safeParse({ reason: "SPAM" }).success).toBe(false);
    expect(reportInputSchema.safeParse({ reason: "OTHER", comment: "a".repeat(501) }).success).toBe(false);
    expect(reportInputSchema.safeParse(null).success).toBe(false);
  });
});

describe("isHoneypotFilled", () => {
  it("détecte un robot seulement si le champ piège est rempli", () => {
    expect(isHoneypotFilled({ website: "http://spam" })).toBe(true);
    expect(isHoneypotFilled({ website: "  " })).toBe(false);
    expect(isHoneypotFilled({})).toBe(false);
  });
});

describe("checkReportLimits", () => {
  it("autorise un premier signalement", () => {
    expect(checkReportLimits([], "l1", now)).toBe("OK");
  });

  it("une seule fois par annonce et par 24 h", () => {
    expect(checkReportLimits([report("l1", 23.9)], "l1", now)).toBe("ALREADY_REPORTED");
    expect(checkReportLimits([report("l1", 24)], "l1", now)).toBe("OK");
    expect(checkReportLimits([report("l2", 1)], "l1", now)).toBe("OK");
  });

  it("5 signalements par heure au maximum", () => {
    const four = ["a", "b", "c", "d"].map((id) => report(id, 0.5));
    expect(checkReportLimits(four, "l1", now)).toBe("OK");
    expect(checkReportLimits([...four, report("e", 0.5)], "l1", now)).toBe("TOO_MANY");
    expect(checkReportLimits([...four, report("e", 1)], "l1", now)).toBe("OK");
  });
});

describe("seuil prioritaire (3 personnes en 7 jours)", () => {
  it("compte les personnes, pas les signalements", () => {
    const same = [report("l1", 1), report("l1", 30), report("l1", 60)];
    expect(countDistinctReporters(same, now)).toBe(1);
    expect(isPriorityReport(same, now)).toBe(false);
  });

  it("atteint le seuil à 3 personnes distinctes récentes", () => {
    const two = [report("l1", 1, "a"), report("l1", 2, "b")];
    expect(isPriorityReport(two, now)).toBe(false);
    expect(isPriorityReport([...two, report("l1", 167, "c")], now)).toBe(true);
    expect(isPriorityReport([...two, report("l1", 168, "c")], now)).toBe(false);
  });

  it("ignore les empreintes effacées", () => {
    expect(countDistinctReporters([report("l1", 1, null)], now)).toBe(0);
  });
});

describe("fingerprintCutoff", () => {
  it("efface après 30 jours", () => {
    expect(fingerprintCutoff(now).toISOString()).toBe("2026-11-22T12:00:00.000Z");
  });
});

describe("groupReportsByListing", () => {
  it("regroupe par annonce : prioritaires d'abord, puis les plus anciens", () => {
    const q = (id: string, listingId: string, hoursAgo: number, hash: string) => ({ id, ...report(listingId, hoursAgo, hash) });
    const groups = groupReportsByListing(
      [q("1", "recent", 1, "a"), q("2", "ancien", 100, "a"), q("3", "urgent", 1, "a"), q("4", "urgent", 1, "b"), q("5", "urgent", 1, "c")],
      now
    );
    expect(groups.map((g) => g.listingId)).toEqual(["urgent", "ancien", "recent"]);
    expect(groups[0]).toMatchObject({ priority: true, distinctReporters: 3 });
    expect(groups[1].priority).toBe(false);
  });
});
