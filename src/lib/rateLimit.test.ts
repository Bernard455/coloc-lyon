import { describe, it, expect } from "vitest";
import { RateLimiter } from "./rateLimit";

const rule = { max: 3, windowMs: 1000 };

describe("limite d'utilisation", () => {
  it("bloque après le maximum, puis accepte de nouveau", () => {
    const limiter = new RateLimiter();
    expect([0, 1, 2, 3].map((t) => limiter.allow("a", rule, t))).toEqual([true, true, true, false]);
    expect(limiter.allow("a", rule, 999)).toBe(false);
    expect(limiter.allow("a", rule, 1000)).toBe(true);
  });

  it("compte chaque personne séparément", () => {
    const limiter = new RateLimiter();
    for (let i = 0; i < 4; i++) limiter.allow("a", rule, i);
    expect(limiter.allow("b", rule, 5)).toBe(true);
  });

  it("garde une mémoire limitée", () => {
    const limiter = new RateLimiter();
    for (let i = 0; i < 6000; i++) limiter.allow(`ip${i}`, rule, i);
    expect(limiter.size).toBe(5000);
  });
});
