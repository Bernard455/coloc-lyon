import { describe, it, expect } from "vitest";
import { displayName, hideEmail, initials, inviteLink, readInviteCode, sortSelection } from "./groupView";

describe("groupView", () => {
  it("n'affiche jamais l'email complet", () => {
    expect(displayName({ name: null, email: "lea.martin@exemple.fr" })).toBe("lea.martin");
    expect(hideEmail({ id: "u", email: "lea.martin@exemple.fr" })).toEqual({ id: "u", email: "lea.martin" });
    expect(initials({ name: null, email: "lea.martin@exemple.fr" })).toBe("LM");
    expect(initials({ name: "Paul", email: "p@x.fr" })).toBe("P");
  });

  it("relit un code seul ou un lien d'invitation", () => {
    expect(readInviteCode(inviteLink("https://exemple.fr", "ab c"))).toBe("ab c");
    expect(readInviteCode("  abc123 ")).toBe("abc123");
  });

  it("trie et garde les logements indisponibles à la fin", () => {
    const item = (id: string, pricePerPersonEuros: number, surfaceM2: number | null, available = true) => ({ id, available, listing: { pricePerPersonEuros, surfaceM2 } });
    const items = [item("cher", 2000, 120), item("loue", 500, 200, false), item("bas", 1000, null), { id: "retire", available: false, listing: null }];
    const ids = (sort: "recent" | "price" | "surface") => sortSelection(items, sort).map((i) => i.id);
    expect(ids("recent")).toEqual(["cher", "bas", "loue", "retire"]);
    expect(ids("price")).toEqual(["bas", "cher", "loue", "retire"]);
    expect(ids("surface")).toEqual(["cher", "bas", "loue", "retire"]);
    expect(items[0].id).toBe("cher");
  });
});
