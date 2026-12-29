import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ADS_ENABLED, AD_SLOTS, hasAdAfter } from "./adSlots";

const after = (total: number) => Array.from({ length: total }, (_, i) => i).filter((i) => hasAdAfter(i, total)).map((i) => i + 1);

describe("emplacements publicitaires", () => {
  it("restent éteints tant que Bernard n'a pas donné son accord", () => {
    expect(ADS_ENABLED).toBe(false);
  });

  it("sont trois au maximum", () => {
    expect(AD_SLOTS.length).toBeLessThanOrEqual(3);
  });

  it("reviennent toutes les 8 annonces, jamais en fin de liste", () => {
    expect(after(3)).toEqual([]);
    expect(after(8)).toEqual([]);
    expect(after(9)).toEqual([8]);
    expect(after(24)).toEqual([8, 16]);
  });

  it("ne sont que sur l'accueil et la page d'une annonce", () => {
    const users = readdirSync("src", { recursive: true, encoding: "utf8" })
      .filter((f) => f.endsWith(".tsx") && readFileSync(join("src", f), "utf8").match(/<AdSlot\s/))
      .map((f) => f.replace(/\\/g, "/"))
      .sort();
    expect(users).toEqual(["app/listing/[id]/page.tsx", "app/page.tsx"]);
  });
});
