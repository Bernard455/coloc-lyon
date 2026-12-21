import { describe, it, expect } from "vitest";
import { clientIp, reporterFingerprint } from "./reporterFingerprint";

describe("clientIp", () => {
  it("lit l'IP de l'hébergeur, sinon la première IP transmise, sinon local", () => {
    expect(clientIp(new Headers({ "x-real-ip": "1.2.3.4", "x-forwarded-for": "9.9.9.9" }))).toBe("1.2.3.4");
    expect(clientIp(new Headers({ "x-forwarded-for": "5.6.7.8, 10.0.0.1" }))).toBe("5.6.7.8");
    expect(clientIp(new Headers())).toBe("local");
  });
});

describe("reporterFingerprint", () => {
  it("est stable, distincte par IP et par secret, et ne contient pas l'IP", () => {
    const a = reporterFingerprint("1.2.3.4", "s1");
    expect(a).toBe(reporterFingerprint("1.2.3.4", "s1"));
    expect(a).not.toBe(reporterFingerprint("1.2.3.5", "s1"));
    expect(a).not.toBe(reporterFingerprint("1.2.3.4", "s2"));
    expect(a).not.toContain("1.2.3.4");
  });

  it("refuse de fonctionner sans secret", () => {
    expect(() => reporterFingerprint("1.2.3.4", "")).toThrow();
  });
});
