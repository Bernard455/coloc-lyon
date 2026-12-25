import { describe, it, expect } from "vitest";
import {
  ACTION_TARGET_STATUS,
  canManageListing,
  canViewListing,
  favoriteListingView,
  isListingIndexable,
  isListingOwner,
  listingPageAccess,
  listingStatusNotice,
  parseListingStatus,
  type ListingAccessInfo,
  type ListingAction,
  type ListingActor,
  type ListingVisibilityStatus
} from "./listingPermissions";

const visitor: ListingActor = { userId: null, role: "USER" };
const owner: ListingActor = { userId: "u-owner", role: "USER" };
const otherUser: ListingActor = { userId: "u-other", role: "USER" };
const moderator: ListingActor = { userId: "u-mod", role: "MODERATOR" };
const admin: ListingActor = { userId: "u-admin", role: "ADMIN" };

const listing = (status: ListingVisibilityStatus, createdById: string | null = "u-owner"): ListingAccessInfo => ({
  status,
  createdById,
  publicAt: new Date(0),
  exclusiveGroupId: null
});

const can = (actor: ListingActor, action: ListingAction, l: ListingAccessInfo) =>
  canManageListing(actor, action, l).allowed;

describe("parseListingStatus / isListingOwner", () => {
  it("reconnaît les statuts valides, y compris HIDDEN et ARCHIVED", () => {
    expect(parseListingStatus("HIDDEN")).toBe("HIDDEN");
    expect(parseListingStatus("ARCHIVED")).toBe("ARCHIVED");
    expect(parseListingStatus("DELETED")).toBeNull();
    expect(parseListingStatus(undefined)).toBeNull();
  });

  it("un visiteur n'est jamais propriétaire, même d'une annonce sans propriétaire", () => {
    expect(isListingOwner(visitor, listing("ACTIVE", null))).toBe(false);
    expect(isListingOwner(owner, listing("ACTIVE"))).toBe(true);
    expect(isListingOwner(otherUser, listing("ACTIVE"))).toBe(false);
  });
});

describe("canViewListing", () => {
  it("une annonce ACTIVE est visible par tous", () => {
    for (const a of [visitor, owner, otherUser, moderator, admin]) {
      expect(canViewListing(a, listing("ACTIVE"))).toBe(true);
    }
  });

  it("une annonce non ACTIVE est invisible pour un visiteur ou un autre utilisateur", () => {
    for (const s of ["HIDDEN", "ARCHIVED", "EXPIRED", "RENTED", "SUSPICIOUS", "PENDING_REVIEW"] as const) {
      expect(canViewListing(visitor, listing(s))).toBe(false);
      expect(canViewListing(otherUser, listing(s))).toBe(false);
      expect(canViewListing(owner, listing(s))).toBe(true);
      expect(canViewListing(moderator, listing(s))).toBe(true);
      expect(canViewListing(admin, listing(s))).toBe(true);
    }
  });

  it("une annonce sans propriétaire n'est visible hors ACTIVE que par l'équipe", () => {
    expect(canViewListing(owner, listing("HIDDEN", null))).toBe(false);
    expect(canViewListing(moderator, listing("HIDDEN", null))).toBe(true);
  });
});

describe("matrice des droits sur une annonce ACTIVE", () => {
  const l = listing("ACTIVE");
  // [action, visiteur, propriétaire, autre utilisateur, modérateur, admin]
  const matrix: [ListingAction, boolean, boolean, boolean, boolean, boolean][] = [
    ["view", true, true, true, true, true],
    ["report", true, true, true, true, true],
    ["edit", false, true, false, true, true],
    ["markUnavailable", false, false, false, true, true],
    ["archive", false, false, false, true, true],
    ["hide", false, false, false, true, true],
    ["restore", false, false, false, false, false], // déjà en ligne
    ["handleReports", false, false, false, true, true],
    ["deletePermanently", false, false, false, false, true],
    ["viewHistory", false, true, false, true, true]
  ];

  for (const [action, v, o, u, m, a] of matrix) {
    it(`${action}`, () => {
      expect(can(visitor, action, l)).toBe(v);
      expect(can(owner, action, l)).toBe(o);
      expect(can(otherUser, action, l)).toBe(u);
      expect(can(moderator, action, l)).toBe(m);
      expect(can(admin, action, l)).toBe(a);
    });
  }
});

describe("transitions de statut", () => {
  it("un modérateur ne peut supprimer définitivement qu'une annonce archivée", () => {
    expect(can(moderator, "deletePermanently", listing("ACTIVE"))).toBe(false);
    expect(can(moderator, "deletePermanently", listing("HIDDEN"))).toBe(false);
    expect(can(moderator, "deletePermanently", listing("ARCHIVED"))).toBe(true);
    expect(canManageListing(moderator, "deletePermanently", listing("HIDDEN")).reason).toMatch(/archivée/);
  });

  it("un admin peut supprimer définitivement quel que soit le statut ; jamais un propriétaire", () => {
    expect(can(admin, "deletePermanently", listing("ACTIVE"))).toBe(true);
    expect(can(owner, "deletePermanently", listing("ARCHIVED"))).toBe(false);
  });

  it("l'équipe peut restaurer toute annonce non ACTIVE, pas le propriétaire", () => {
    for (const s of ["HIDDEN", "ARCHIVED", "RENTED", "EXPIRED", "SUSPICIOUS", "PENDING_REVIEW"] as const) {
      expect(can(moderator, "restore", listing(s))).toBe(true);
      expect(can(owner, "restore", listing(s))).toBe(false);
    }
  });

  it("le propriétaire ne peut plus modifier une annonce masquée, archivée ou suspecte", () => {
    expect(can(owner, "edit", listing("HIDDEN"))).toBe(false);
    expect(can(owner, "edit", listing("ARCHIVED"))).toBe(false);
    expect(can(owner, "edit", listing("SUSPICIOUS"))).toBe(false);
    expect(can(owner, "edit", listing("RENTED"))).toBe(true);
    expect(can(moderator, "edit", listing("HIDDEN"))).toBe(true);
  });

  it("refuse les actions sans effet (déjà dans le statut cible)", () => {
    expect(can(admin, "hide", listing("HIDDEN"))).toBe(false);
    expect(can(admin, "archive", listing("ARCHIVED"))).toBe(false);
    expect(can(admin, "markUnavailable", listing("RENTED"))).toBe(false);
    expect(can(admin, "hide", listing("ARCHIVED"))).toBe(false);
  });

  it("on ne peut pas signaler une annonce retirée, même en la voyant", () => {
    expect(can(owner, "report", listing("RENTED"))).toBe(false);
    expect(can(moderator, "report", listing("HIDDEN"))).toBe(false);
  });

  it("aucune action sur une annonce invisible : refus « introuvable »", () => {
    const r = canManageListing(otherUser, "report", listing("HIDDEN"));
    expect(r.allowed).toBe(false);
    expect(r.reason).toBe("Annonce introuvable");
  });

  it("les annonces existantes sans propriétaire ne sont gérables que par l'équipe", () => {
    const orphan = listing("ACTIVE", null);
    expect(can(owner, "edit", orphan)).toBe(false);
    expect(can(owner, "archive", orphan)).toBe(false);
    expect(can(moderator, "edit", orphan)).toBe(true);
  });

  it("chaque action de visibilité a un statut cible", () => {
    expect(ACTION_TARGET_STATUS.markUnavailable).toBe("RENTED");
    expect(ACTION_TARGET_STATUS.archive).toBe("ARCHIVED");
    expect(ACTION_TARGET_STATUS.hide).toBe("HIDDEN");
    expect(ACTION_TARGET_STATUS.restore).toBe("ACTIVE");
  });
});

describe("listingPageAccess (page détail et API détail)", () => {
  it("annonce en ligne : accès complet pour tous", () => {
    expect(listingPageAccess(visitor, listing("ACTIVE"))).toBe("full");
  });

  it("louée ou expirée : visible par un visiteur avec bandeau « plus disponible »", () => {
    expect(listingPageAccess(visitor, listing("RENTED"))).toBe("unavailable");
    expect(listingPageAccess(otherUser, listing("EXPIRED"))).toBe("unavailable");
  });

  it("masquée, archivée, suspecte, en attente : introuvable pour un visiteur", () => {
    for (const s of ["HIDDEN", "ARCHIVED", "SUSPICIOUS", "PENDING_REVIEW"] as const) {
      expect(listingPageAccess(visitor, listing(s))).toBe("notFound");
      expect(listingPageAccess(otherUser, listing(s))).toBe("notFound");
    }
  });

  it("l'équipe et le propriétaire voient tout", () => {
    expect(listingPageAccess(moderator, listing("HIDDEN"))).toBe("full");
    expect(listingPageAccess(admin, listing("ARCHIVED", null))).toBe("full");
    expect(listingPageAccess(owner, listing("HIDDEN"))).toBe("full");
  });
});

describe("indexation et bandeau", () => {
  it("seule une annonce ACTIVE est indexable", () => {
    expect(isListingIndexable("ACTIVE")).toBe(true);
    expect(isListingIndexable("RENTED")).toBe(false);
    expect(isListingIndexable("HIDDEN")).toBe(false);
  });

  it("aucun bandeau pour une annonce en ligne, un bandeau adapté sinon", () => {
    expect(listingStatusNotice("ACTIVE")).toBeNull();
    expect(listingStatusNotice("RENTED")).toMatch(/plus disponible/);
    expect(listingStatusNotice("EXPIRED")).toMatch(/expiré/);
    expect(listingStatusNotice("HIDDEN")).toMatch(/Masquée/);
  });
});

describe("favoriteListingView (favoris et groupes)", () => {
  it("annonce en ligne : renvoyée et disponible", () => {
    const l = listing("ACTIVE");
    expect(favoriteListingView(otherUser, l)).toEqual({ listing: l, listingAvailable: true, listingRemoved: false });
  });

  it("louée : renvoyée mais « plus disponible »", () => {
    const l = listing("RENTED");
    expect(favoriteListingView(otherUser, l)).toEqual({ listing: l, listingAvailable: false, listingRemoved: false });
  });

  it("masquée : contenu retiré pour un utilisateur, visible par l'équipe", () => {
    expect(favoriteListingView(otherUser, listing("HIDDEN"))).toEqual({ listing: null, listingAvailable: false, listingRemoved: true });
    expect(favoriteListingView(moderator, listing("HIDDEN")).listingRemoved).toBe(false);
  });
});

describe("annonce réservée à un groupe", () => {
  const reserved = (status: ListingVisibilityStatus = "ACTIVE"): ListingAccessInfo => ({ status, createdById: "u-owner", publicAt: null, exclusiveGroupId: "g1" });
  const member: ListingActor = { userId: "u-other", role: "USER", groupIds: ["g1"] };
  const otherGroup: ListingActor = { userId: "u-other", role: "USER", groupIds: ["g2"] };

  it("visible par le groupe, l'auteur et l'équipe, introuvable pour les autres", () => {
    for (const actor of [member, owner, moderator]) expect(listingPageAccess(actor, reserved())).toBe("full");
    for (const actor of [visitor, otherUser, otherGroup]) {
      expect(listingPageAccess(actor, reserved())).toBe("notFound");
      expect(listingPageAccess(actor, reserved("RENTED"))).toBe("notFound");
      expect(can(actor, "report", reserved())).toBe(false);
      expect(favoriteListingView(actor, reserved()).listing).toBeNull();
    }
    expect(listingPageAccess(member, reserved("RENTED"))).toBe("unavailable");
    expect(listingPageAccess(member, reserved("HIDDEN"))).toBe("notFound");
  });

  it("devient visible par tous à l'heure prévue", () => {
    const publicAt = new Date("2026-12-26T12:00:00Z");
    const l = { ...reserved(), publicAt };
    expect(canViewListing(visitor, l, new Date(publicAt.getTime() - 1))).toBe(false);
    expect(canViewListing(visitor, l, publicAt)).toBe(true);
  });

  it("groupe supprimé : personne d'autre n'y accède", () => {
    expect(canViewListing(member, { ...reserved(), exclusiveGroupId: null })).toBe(false);
  });
});

describe("confirmAvailable", () => {
  it("réservé à l'équipe, sur une annonce en ligne", () => {
    expect(can(admin, "confirmAvailable", listing("ACTIVE"))).toBe(true);
    expect(can(admin, "confirmAvailable", listing("HIDDEN"))).toBe(false);
    expect(can({ userId: null, role: "USER" }, "confirmAvailable", listing("ACTIVE"))).toBe(false);
  });
});
