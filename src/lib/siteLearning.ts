/**
 * Apprentissage du remplissage, site par site. Pour chaque annonce publiée,
 * on compare ce que chaque façon de lire le texte avait trouvé avec la valeur
 * validée par la personne. Une façon de lire souvent juste sur un site sert
 * ensuite à remplir les cases que la lecture stricte laisse vides ; une
 * lecture souvent corrigée n'est plus utilisée sur ce site.
 *
 * On ne garde que des noms de méthodes (juste / faux), jamais le texte copié.
 * Logique pure ; les résultats vivent dans ListingEvent.metadata.reading.
 */
import { z } from "zod";

export const LEARNED_FIELDS = ["surfaceM2", "totalRentEuros", "numberOfRooms"] as const;
export type LearnedField = (typeof LEARNED_FIELDS)[number];

/** sure = lecture stricte ; les autres ne servent qu'après avoir fait leurs preuves. */
export const READING_METHODS = ["sure", "title", "first", "most", "largest"] as const;
export type ReadingMethod = (typeof READING_METHODS)[number];

export type Readings = Partial<Record<LearnedField, Partial<Record<ReadingMethod, number>>>>;
export type UsedMethods = Partial<Record<LearnedField, ReadingMethod>>;

/** Justes nécessaires avant d'utiliser une méthode, et part de justes exigée. */
export const MIN_CONFIRMATIONS = 3;
export const MIN_ACCURACY = 0.9;
/** Corrections nécessaires avant de ne plus croire la lecture stricte. */
export const MIN_CORRECTIONS = 2;
/** Dernières annonces d'un site prises en compte : un site peut changer de présentation. */
export const LEARNING_WINDOW = 100;

const perField = <T extends z.ZodTypeAny>(value: T) =>
  z.object({ surfaceM2: value, totalRentEuros: value, numberOfRooms: value }).partial();
const reading = z.number().positive().max(100_000);

/** Envoyé avec l'annonce ; c'est le serveur qui compare avec les valeurs publiées. */
export const readingSchema = z.object({
  readings: perField(z.object({ sure: reading, title: reading, first: reading, most: reading, largest: reading }).partial()).default({}),
  used: perField(z.enum(READING_METHODS)).default({})
});

const methods = z.array(z.enum(READING_METHODS));
const recordSchema = z.object({ site: z.string(), fields: perField(z.object({ right: methods, wrong: methods })) });
export type ReadingRecord = z.infer<typeof recordSchema>;

/** Nom du site, sans « www. » ; null si le lien est invalide. */
export function siteOf(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "") || null;
  } catch {
    return null;
  }
}

function sameValue(field: LearnedField, a: number, b: number): boolean {
  // 86,51 m² arrondi à 87 par la personne reste une bonne lecture.
  return field === "numberOfRooms" ? a === b : Math.abs(a - b) < 1;
}

/** Bilan d'une annonce publiée, ou null s'il n'y a rien à apprendre. */
export function gradeReadings(
  sourceUrl: string,
  { readings, used }: { readings: Readings; used: UsedMethods },
  final: Partial<Record<LearnedField, number>>
): ReadingRecord | null {
  const site = siteOf(sourceUrl);
  if (!site) return null;
  const fields: ReadingRecord["fields"] = {};
  for (const field of LEARNED_FIELDS) {
    const value = final[field];
    const read = readings[field];
    if (value === undefined || !read) continue;
    const right: ReadingMethod[] = [];
    const wrong: ReadingMethod[] = [];
    // Case déjà remplie par une méthode apprise et laissée telle quelle : la
    // personne n'a peut-être pas vérifié, donc cela ne prouve rien de plus.
    const usedMethod = used[field];
    const usedValue = usedMethod ? read[usedMethod] : undefined;
    const selfConfirmed = usedMethod !== undefined && usedMethod !== "sure" && usedValue !== undefined && sameValue(field, usedValue, value);
    for (const method of READING_METHODS) {
      const found = read[method];
      if (found === undefined) continue;
      if (!sameValue(field, found, value)) wrong.push(method);
      else if (!selfConfirmed) right.push(method);
    }
    if (right.length + wrong.length > 0) fields[field] = { right, wrong };
  }
  return Object.keys(fields).length > 0 ? { site, fields } : null;
}

export interface SiteTrust {
  /** Annonces de ce site déjà prises en compte. */
  count: number;
  /** Méthodes fiables, la meilleure en premier. */
  trusted: Partial<Record<LearnedField, ReadingMethod[]>>;
  /** Cases où la lecture stricte se trompe trop souvent sur ce site. */
  distrusted: LearnedField[];
}

export const NO_TRUST: SiteTrust = { count: 0, trusted: {}, distrusted: [] };

/** Règles d'un site à partir de ses derniers bilans ; ignore ce qui est illisible. */
export function learnSite(records: unknown[]): SiteTrust {
  const valid = records.flatMap((r) => {
    const parsed = recordSchema.safeParse(r);
    return parsed.success ? [parsed.data] : [];
  });
  const trust: SiteTrust = { count: valid.length, trusted: {}, distrusted: [] };
  for (const field of LEARNED_FIELDS) {
    const scores = READING_METHODS.map((method) => {
      const right = valid.filter((r) => r.fields[field]?.right.includes(method)).length;
      const wrong = valid.filter((r) => r.fields[field]?.wrong.includes(method)).length;
      return { method, right, wrong, accuracy: right + wrong > 0 ? right / (right + wrong) : 0 };
    });
    const sure = scores[0];
    if (sure.wrong >= MIN_CORRECTIONS && sure.accuracy < MIN_ACCURACY) trust.distrusted.push(field);
    const good = scores
      .filter((s) => s.method !== "sure" && s.right >= MIN_CONFIRMATIONS && s.accuracy >= MIN_ACCURACY)
      .sort((a, b) => b.accuracy - a.accuracy || b.right - a.right);
    if (good.length > 0) trust.trusted[field] = good.map((s) => s.method);
  }
  return trust;
}

/** Valeur à proposer. Deux méthodes fiables qui se contredisent : case vide. */
export function chooseReading(field: LearnedField, readings: Readings, trust: SiteTrust): { value: number; method: ReadingMethod } | null {
  const read = readings[field] ?? {};
  if (read.sure !== undefined && !trust.distrusted.includes(field)) return { value: read.sure, method: "sure" };
  const found = (trust.trusted[field] ?? []).flatMap((method) => {
    const value = read[method];
    return value === undefined ? [] : [{ value, method }];
  });
  if (found.length === 0 || found.some((f) => !sameValue(field, f.value, found[0].value))) return null;
  return found[0];
}

/** Lectures possibles d'une suite de valeurs, dans l'ordre du texte. */
export function readingsOf(sure: number | undefined, values: number[], titleValues: number[]): Partial<Record<ReadingMethod, number>> {
  const counts = new Map<number, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  const ranked = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  const most = ranked.length > 0 && ranked[0][1] >= 2 && ranked[0][1] > (ranked[1]?.[1] ?? 0) ? ranked[0][0] : undefined;
  const all: Partial<Record<ReadingMethod, number>> = {
    sure,
    title: new Set(titleValues).size === 1 ? titleValues[0] : undefined,
    first: values[0],
    most,
    largest: values.length > 0 ? Math.max(...values) : undefined
  };
  return Object.fromEntries(Object.entries(all).filter(([, v]) => v !== undefined));
}
