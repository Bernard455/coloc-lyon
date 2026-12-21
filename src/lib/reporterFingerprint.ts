/**
 * Empreinte d'un visiteur qui signale une annonce (serveur uniquement :
 * utilise node:crypto). L'adresse IP est hachée avec un secret et n'est
 * jamais enregistrée ni journalisée.
 */
import { createHmac } from "node:crypto";

/** IP transmise par l'hébergeur (Vercel remplit ces en-têtes lui-même) ; "local" en développement. */
export function clientIp(headers: Headers): string {
  return headers.get("x-real-ip")?.trim() || headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

export function reporterFingerprint(ip: string, secret: string): string {
  if (!secret) throw new Error("Secret manquant pour l'empreinte des signalements");
  // Préfixe : cette empreinte ne peut pas être confondue avec un autre usage du secret.
  return createHmac("sha256", secret).update(`listing-report:${ip}`).digest("hex");
}
