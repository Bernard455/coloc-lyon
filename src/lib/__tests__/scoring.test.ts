import { describe, it, expect } from "vitest";
import { detectSuspicious } from "../scoring";

describe("detectSuspicious", () => {
  it("signale une annonce sans contact, sans photo et à prix anormalement bas", () => {
    const result = detectSuspicious({
      totalRentEuros: 500,
      marketMedianRentEuros: 1500,
      photosCount: 0,
      descriptionLength: 20,
      hasPhone: false,
      hasEmail: false,
      requestsUpfrontPaymentKeywords: false
    });
    expect(result.isSuspicious).toBe(true);
    expect(result.reasons.length).toBeGreaterThanOrEqual(2);
  });

  it("ne signale pas une annonce normale", () => {
    const result = detectSuspicious({
      totalRentEuros: 1400,
      marketMedianRentEuros: 1500,
      photosCount: 5,
      descriptionLength: 300,
      hasPhone: true,
      hasEmail: true,
      requestsUpfrontPaymentKeywords: false
    });
    expect(result.isSuspicious).toBe(false);
  });
});
