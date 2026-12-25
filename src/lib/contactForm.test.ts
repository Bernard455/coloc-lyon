import { describe, it, expect } from "vitest";
import { contactDecision, contactSchema, MAX_CONTACT_EMAILS_PER_DAY, MAX_CONTACT_PER_DAY, MAX_CONTACT_PER_EMAIL } from "./contactForm";

const valid = { firstName: "Léa", lastName: "Martin", email: "lea@test.fr", subject: "Autre", message: "Bonjour, une question." };

describe("formulaire de contact", () => {
  it("accepte un message normal et refuse les données anormales", () => {
    expect(contactSchema.safeParse(valid).success).toBe(true);
    for (const bad of [null, {}, { ...valid, email: "x" }, { ...valid, subject: "a\nBcc: b@c.fr" }, { ...valid, subject: "x".repeat(101) }]) {
      expect(contactSchema.safeParse(bad).success).toBe(false);
    }
  });

  it("limite par adresse, puis les emails, puis le total", () => {
    expect(contactDecision({ total: 0, sameEmail: 0 })).toBe("accept");
    expect(contactDecision({ total: 10, sameEmail: MAX_CONTACT_PER_EMAIL })).toBe("refuse");
    expect(contactDecision({ total: MAX_CONTACT_EMAILS_PER_DAY, sameEmail: 0 })).toBe("accept_without_email");
    expect(contactDecision({ total: MAX_CONTACT_PER_DAY, sameEmail: 0 })).toBe("refuse");
  });
});
