import { describe, it, expect } from "vitest";
import { canShareInGroup, isListingPublic, publicListingWhere, visibilityColumns, visibilityNotice, visibilitySchema } from "./listingVisibility";

const now = new Date("2026-12-25T12:00:00Z");
const later = (hours: number) => new Date(now.getTime() + hours * 3_600_000);

describe("visibilité d'une annonce", () => {
  it("le groupe a 24 h d'avance, puis l'annonce devient publique toute seule", () => {
    const l = visibilityColumns("GROUP_FIRST", "g1", now);
    expect(l.exclusiveGroupId).toBe("g1");
    expect(isListingPublic(l, later(23.9))).toBe(false);
    expect(isListingPublic(l, later(24))).toBe(true);
  });

  it("« groupe seulement » n'existe pas ; un doublon écarté ne devient jamais public", () => {
    expect(visibilitySchema.safeParse({ visibility: "GROUP_ONLY", groupId: "g1" }).success).toBe(false);
    expect(isListingPublic({ publicAt: null }, later(9999))).toBe(false);
  });

  it("tout le monde : publique tout de suite, sans groupe", () => {
    expect(visibilityColumns("PUBLIC", "g1", now)).toEqual({ publicAt: now, exclusiveGroupId: null });
    expect(isListingPublic({ publicAt: now }, now)).toBe(true);
  });

  it("refuse un choix de groupe sans groupe", () => {
    expect(visibilitySchema.safeParse({ visibility: "GROUP_FIRST" }).success).toBe(false);
    expect(visibilitySchema.parse({})).toEqual({ visibility: "PUBLIC" });
    expect(() => visibilityColumns("GROUP_FIRST", undefined, now)).toThrow();
  });

  it("une annonce réservée ne part pas dans un autre groupe", () => {
    const l = visibilityColumns("GROUP_FIRST", "g1", now);
    expect(canShareInGroup(l, "g1", now)).toBe(true);
    expect(canShareInGroup(l, "g2", now)).toBe(false);
    expect(canShareInGroup(l, "g2", later(25))).toBe(true);
  });

  it("filtre et textes", () => {
    expect(publicListingWhere(now)).toEqual({ status: "ACTIVE", publicAt: { lte: now } });
    expect(visibilityNotice({ publicAt: now }, now)).toBeNull();
    expect(visibilityNotice({ publicAt: null }, now)).toBe("Réservé au groupe");
    expect(visibilityNotice({ publicAt: later(24).toISOString() }, now)).toContain("26 décembre");
  });
});
