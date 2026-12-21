import { describe, it, expect } from "vitest";
import {
  actorKindFor,
  buildListingEvent,
  eventRetentionCutoff,
  eventTypeForAction,
  isEventExpired,
  MAX_REASON_LENGTH
} from "./listingEvents";

describe("actorKindFor", () => {
  it("déduit le type d'acteur du rôle, SYSTEM sans acteur", () => {
    expect(actorKindFor(null)).toBe("SYSTEM");
    expect(actorKindFor({ role: "USER" })).toBe("USER");
    expect(actorKindFor({ role: "MODERATOR" })).toBe("MODERATOR");
    expect(actorKindFor({ role: "ADMIN" })).toBe("ADMIN");
  });
});

describe("eventTypeForAction", () => {
  it("associe chaque action d'écriture à un événement, pas les lectures", () => {
    expect(eventTypeForAction("hide")).toBe("HIDDEN");
    expect(eventTypeForAction("archive")).toBe("ARCHIVED");
    expect(eventTypeForAction("restore")).toBe("RESTORED");
    expect(eventTypeForAction("deletePermanently")).toBe("DELETED");
    expect(eventTypeForAction("view")).toBeNull();
    expect(eventTypeForAction("viewHistory")).toBeNull();
  });
});

describe("buildListingEvent", () => {
  it("garde un instantané du titre et l'identité de l'acteur", () => {
    const e = buildListingEvent({
      listing: { id: "l1", title: "  T3 Croix-Rousse  " },
      type: "HIDDEN",
      actor: { userId: "u-mod", role: "MODERATOR" },
      reason: "  Doublon  ",
      metadata: { from: "ACTIVE", to: "HIDDEN" }
    });
    expect(e).toEqual({
      listingId: "l1",
      listingTitle: "T3 Croix-Rousse",
      type: "HIDDEN",
      actorId: "u-mod",
      actorKind: "MODERATOR",
      reason: "Doublon",
      metadata: { from: "ACTIVE", to: "HIDDEN" }
    });
  });

  it("action automatique : acteur SYSTEM, motif vide → null, métadonnées vides", () => {
    const e = buildListingEvent({ listing: { id: "l1", title: "" }, type: "STATUS_CHANGED", actor: null, reason: "   " });
    expect(e.actorId).toBeNull();
    expect(e.actorKind).toBe("SYSTEM");
    expect(e.reason).toBeNull();
    expect(e.listingTitle).toBe("(sans titre)");
    expect(e.metadata).toEqual({});
  });

  it("tronque un motif trop long", () => {
    const e = buildListingEvent({
      listing: { id: "l1", title: "x" },
      type: "REPORTED",
      actor: { userId: null, role: "USER" },
      reason: "a".repeat(MAX_REASON_LENGTH + 50)
    });
    expect(e.reason).toHaveLength(MAX_REASON_LENGTH);
  });
});

describe("conservation du journal (12 mois)", () => {
  const now = new Date("2026-12-21T12:00:00Z");

  it("calcule la date limite à 12 mois", () => {
    expect(eventRetentionCutoff(now).toISOString()).toBe("2025-12-21T12:00:00.000Z");
  });

  it("un événement de plus de 12 mois est expiré, pas un récent", () => {
    expect(isEventExpired(new Date("2025-12-20T12:00:00Z"), now)).toBe(true);
    expect(isEventExpired(new Date("2026-06-01T00:00:00Z"), now)).toBe(false);
  });
});
