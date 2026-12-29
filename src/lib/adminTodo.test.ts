import { describe, expect, it } from "vitest";
import { buildTodo, type TodoSources } from "./adminTodo";

const home = (id: string, status: "ACTIVE" | "SUSPICIOUS" | "RENTED" = "ACTIVE") => ({ id, title: id, city: "Lyon", status, sourceUrl: "https://example.com" });
const empty: TodoSources = { reportGroups: [], reviews: [], messages: [], stale: [] };
const message = { id: "m", firstName: "A", lastName: "B", email: "a@test.fr", subject: "question", message: "Bonjour", createdAt: new Date(0) };
const group = (id: string, reason: "ALREADY_RENTED" | "WRONG_INFO", status: "ACTIVE" | "RENTED" = "ACTIVE") => ({
  listing: home(id, status), priority: false, distinctReporters: 1,
  reports: [{ id: `${id}-1`, reason, comment: null }, { id: `${id}-2`, reason, comment: "vu hier" }]
});

describe("buildTodo", () => {
  it("met les signalements d'abord et les annonces à reconfirmer en dernier", () => {
    const items = buildTodo({
      reportGroups: [group("a", "WRONG_INFO")], reviews: [home("b", "SUSPICIOUS")],
      messages: [message], stale: [{ ...home("c"), freshness: "TO_VERIFY" }]
    });
    expect(items.map((i) => i.kind)).toEqual(["report", "review", "message", "stale"]);
  });

  it("ne montre qu'une fois une annonce signalée", () => {
    const items = buildTodo({ ...empty, reportGroups: [group("a", "WRONG_INFO")], reviews: [home("a", "SUSPICIOUS")], stale: [{ ...home("a"), freshness: "TO_VERIFY" }] });
    expect(items).toHaveLength(1);
  });

  it("regroupe les signalements d'une même annonce", () => {
    expect(buildTodo({ ...empty, reportGroups: [group("a", "ALREADY_RENTED")] })[0]).toMatchObject({
      reportIds: ["a-1", "a-2"], reasons: ["ALREADY_RENTED"], comments: ["vu hier"]
    });
  });

  it("ne propose « plus disponible » que si le logement semble loué et est encore en ligne", () => {
    const suggest = (g: ReturnType<typeof group>) => {
      const item = buildTodo({ ...empty, reportGroups: [g] })[0];
      return item.kind === "report" && item.suggestUnavailable;
    };
    expect(suggest(group("a", "ALREADY_RENTED"))).toBe(true);
    expect(suggest(group("a", "WRONG_INFO"))).toBe(false);
    expect(suggest(group("a", "ALREADY_RENTED", "RENTED"))).toBe(false);
  });

  it("est vide quand tout est fait", () => {
    expect(buildTodo(empty)).toEqual([]);
  });
});
