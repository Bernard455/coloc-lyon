/** Formulaire de contact : validation et limites contre les robots. Logique pure. */
import { z } from "zod";

const oneLine = (max: number) => z.string().trim().min(1).max(max).regex(/^[^\r\n]*$/);

export const contactSchema = z.object({
  firstName: oneLine(80),
  lastName: oneLine(80),
  email: z.string().trim().email().max(200),
  subject: oneLine(100),
  message: z.string().trim().min(10).max(5000),
  /** Champ piège, invisible pour un humain : rempli = robot. */
  website: z.string().max(500).optional()
});

const HOUR = 60 * 60 * 1000;
export const CONTACT_DAY_MS = 24 * HOUR;
/** Messages par jour pour une même adresse email. */
export const MAX_CONTACT_PER_EMAIL = 5;
/** Au-delà, le message est gardé dans l'admin mais n'envoie plus d'email (offre gratuite limitée). */
export const MAX_CONTACT_EMAILS_PER_DAY = 40;
/** Au-delà, le formulaire est fermé jusqu'au lendemain. */
export const MAX_CONTACT_PER_DAY = 300;

export type ContactDecision = "accept" | "accept_without_email" | "refuse";

export function contactDecision(lastDay: { total: number; sameEmail: number }): ContactDecision {
  if (lastDay.sameEmail >= MAX_CONTACT_PER_EMAIL || lastDay.total >= MAX_CONTACT_PER_DAY) return "refuse";
  return lastDay.total >= MAX_CONTACT_EMAILS_PER_DAY ? "accept_without_email" : "accept";
}
