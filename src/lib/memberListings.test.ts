import { describe, it, expect } from "vitest";
import { addListingDecision, canChangeSourceUrl, MAX_LISTINGS_PER_DAY } from "./memberListings";
import { canManageListing } from "./listingPermissions";

describe("ajout par les membres", () => {
  it("exige un compte", () => {
    expect(addListingDecision({ userId: null, role: "USER" }, 0).allowed).toBe(false);
  });
  it("limite les membres, pas l'équipe", () => {
    const member = { userId: "u", role: "USER" as const };
    expect(addListingDecision(member, MAX_LISTINGS_PER_DAY - 1).allowed).toBe(true);
    expect(addListingDecision(member, MAX_LISTINGS_PER_DAY).allowed).toBe(false);
    expect(addListingDecision({ userId: "m", role: "MODERATOR" }, 500).allowed).toBe(true);
  });
  it("empêche l'auteur de retirer son annonce ou de cacher le vrai lien", () => {
    const author = { userId: "auteur", role: "USER" as const };
    const listing = { status: "ACTIVE" as const, createdById: "auteur", publicAt: new Date(0), exclusiveGroupId: null };
    expect(canManageListing(author, "markUnavailable", listing).allowed).toBe(false);
    expect(canManageListing(author, "archive", listing).allowed).toBe(false);
    expect(canManageListing({ userId: "m", role: "MODERATOR" }, "markUnavailable", listing).allowed).toBe(true);
    expect(canChangeSourceUrl(author, "https://a.fr/1?utm_source=x", "https://a.fr/1")).toBe(true);
    expect(canChangeSourceUrl(author, "https://a.fr/1", "https://a.fr/2")).toBe(false);
    expect(canChangeSourceUrl({ userId: "m", role: "MODERATOR" }, "https://a.fr/1", "https://a.fr/2")).toBe(true);
  });
  it("réserve la modification à l'auteur et à l'équipe", () => {
    const listing = { status: "ACTIVE" as const, createdById: "auteur", publicAt: new Date(0), exclusiveGroupId: null };
    const can = (userId: string, role: "USER" | "MODERATOR" | "ADMIN") => canManageListing({ userId, role }, "edit", listing).allowed;
    expect(can("auteur", "USER")).toBe(true);
    expect(can("autre", "USER")).toBe(false);
    expect(can("autre", "MODERATOR")).toBe(true);
    expect(can("autre", "ADMIN")).toBe(true);
  });
});
