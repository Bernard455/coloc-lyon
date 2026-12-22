import { describe, it, expect } from "vitest";
import {
  changedFields,
  parseAdminListingQuery,
  parseStatusAction,
  statusUpdateForAction
} from "./listingAdmin";

const now = new Date("2026-12-21T10:00:00Z");

describe("statusUpdateForAction", () => {
  it("masquer date le masquage", () => {
    expect(statusUpdateForAction("hide", now)).toEqual({ status: "HIDDEN", hiddenAt: now });
  });

  it("archiver date l'archivage", () => {
    expect(statusUpdateForAction("archive", now)).toEqual({ status: "ARCHIVED", archivedAt: now });
  });

  it("restaurer remet en ligne et efface les dates", () => {
    expect(statusUpdateForAction("restore", now)).toEqual({ status: "ACTIVE", hiddenAt: null, archivedAt: null });
  });

  it("marquer indisponible passe en RENTED sans toucher aux dates", () => {
    expect(statusUpdateForAction("markUnavailable", now)).toEqual({ status: "RENTED" });
  });
});

describe("parseStatusAction", () => {
  it("n'accepte que les actions de statut", () => {
    expect(parseStatusAction("hide")).toBe("hide");
    expect(parseStatusAction("deletePermanently")).toBeNull();
    expect(parseStatusAction("edit")).toBeNull();
    expect(parseStatusAction(undefined)).toBeNull();
  });
});

describe("parseAdminListingQuery", () => {
  const sources = ["PAP", "OTHER"] as const;
  const parse = (qs: string) => parseAdminListingQuery(new URLSearchParams(qs), sources);

  it("valeurs par défaut", () => {
    expect(parse("")).toEqual({ status: null, source: null, freshness: null, q: null, page: 1 });
  });

  it("lit des filtres valides", () => {
    expect(parse("status=HIDDEN&source=PAP&freshness=TO_VERIFY&q=%20Croix-Rousse%20&page=3")).toEqual({
      status: "HIDDEN",
      source: "PAP",
      freshness: "TO_VERIFY",
      q: "Croix-Rousse",
      page: 3
    });
  });

  it("ignore les valeurs invalides", () => {
    expect(parse("status=DELETED&source=XXX&freshness=XXX&page=-2")).toEqual({ status: null, source: null, freshness: null, q: null, page: 1 });
    expect(parse("page=abc").page).toBe(1);
  });

  it("tronque une recherche trop longue", () => {
    expect(parse(`q=${"a".repeat(300)}`).q).toHaveLength(100);
  });
});

describe("changedFields", () => {
  it("ne liste que les champs réellement modifiés", () => {
    expect(
      changedFields(
        { title: "A", totalRent: 100000, hasParking: null, city: "Lyon" },
        { title: "B", totalRent: 100000, hasParking: true, city: undefined }
      )
    ).toEqual(["hasParking", "title"]);
  });

  it("compare les dates par valeur", () => {
    expect(
      changedFields({ d: new Date("2026-01-01T00:00:00Z") }, { d: new Date("2026-01-01T00:00:00Z") })
    ).toEqual([]);
  });
});
