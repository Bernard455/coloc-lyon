/**
 * Limite d'utilisation par personne, gardée en mémoire : rien n'est enregistré.
 * Chaque serveur Vercel a son propre compteur, donc c'est un frein contre les
 * robots, pas un mur. Ce qui coûte (emails) est aussi limité par la base.
 */
import { NextResponse } from "next/server";

const MAX_KEYS = 5000;

export interface RateRule {
  max: number;
  windowMs: number;
}

const MINUTE = 60 * 1000;

export const RATE_RULES = {
  contact: { max: 5, windowMs: 60 * MINUTE },
  geocode: { max: 30, windowMs: 10 * MINUTE },
  views: { max: 120, windowMs: 10 * MINUTE },
  joinGroup: { max: 20, windowMs: 60 * MINUTE }
} satisfies Record<string, RateRule>;

export class RateLimiter {
  private hits = new Map<string, number[]>();

  /** Vrai si la demande est acceptée (et comptée). */
  allow(key: string, rule: RateRule, now = Date.now()): boolean {
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < rule.windowMs);
    const accepted = recent.length < rule.max;
    if (accepted) recent.push(now);
    this.hits.delete(key);
    this.hits.set(key, recent);
    // Mémoire bornée : les plus anciens visiteurs sont oubliés d'abord.
    if (this.hits.size > MAX_KEYS) this.hits.delete(this.hits.keys().next().value as string);
    return accepted;
  }

  get size(): number {
    return this.hits.size;
  }
}

const limiter = new RateLimiter();

export function isAllowed(name: keyof typeof RATE_RULES, who: string): boolean {
  return limiter.allow(`${name}:${who}`, RATE_RULES[name]);
}

export function tooManyRequests(error = "Trop de demandes en peu de temps. Réessaie un peu plus tard."): NextResponse {
  return NextResponse.json({ error }, { status: 429 });
}
