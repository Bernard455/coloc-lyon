/**
 * Empreinte d'une photo : décrit l'image par ses variations de lumière, donc
 * elle change très peu si la photo est réduite ou réenregistrée. Elle est
 * calculée dans le navigateur (readPhoto.ts) puis gardée dans le nom du
 * fichier : pas de service payant ni de colonne en base. Une photo recadrée
 * ou prise sous un autre angle n'est pas reconnue. Logique pure.
 */

/** Grille de luminosité lue dans l'image : HASH_GRID x HASH_GRID cases. */
export const HASH_GRID = 9;
export const HASH_PATTERN = /^[0-9a-f]{32}$/;
/** Différences tolérées, sur 128, entre deux copies de la même photo. */
export const SAME_PHOTO_DISTANCE = 14;
/** Écart de lumière ignoré : évite qu'un mur uni change d'empreinte. */
const NOISE = 2;

/** grid : luminosité moyenne (0 à 255) de chaque case, ligne par ligne. */
export function hashGrid(grid: number[]): string {
  if (grid.length !== HASH_GRID * HASH_GRID) throw new Error("Grille invalide");
  const at = (x: number, y: number) => grid[y * HASH_GRID + x];
  let bits = "";
  for (let y = 0; y < HASH_GRID - 1; y++) for (let x = 0; x < HASH_GRID - 1; x++) bits += at(x, y) > at(x + 1, y) + NOISE ? "1" : "0";
  for (let y = 0; y < HASH_GRID - 1; y++) for (let x = 0; x < HASH_GRID - 1; x++) bits += at(x, y) > at(x, y + 1) + NOISE ? "1" : "0";
  return (bits.match(/.{4}/g) ?? []).map((b) => parseInt(b, 2).toString(16)).join("");
}

export function isSamePhoto(a: string, b: string): boolean {
  let distance = 0;
  for (let i = 0; i < a.length; i++) {
    let diff = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    for (; diff; diff >>= 1) distance += diff & 1;
  }
  return a.length === b.length && distance <= SAME_PHOTO_DISTANCE;
}

export function photoFileName(hash: string | undefined): string {
  return hash && HASH_PATTERN.test(hash) ? `photo-${hash}.jpg` : "photo.jpg";
}

/** Empreinte gardée dans l'adresse d'une photo de notre stockage, ou null. */
export function hashFromUrl(url: string): string | null {
  return url.match(/\/photo-([0-9a-f]{32})(?:-[^/]*)?\.jpg$/)?.[1] ?? null;
}

/** Positions des photos ajoutées absentes de l'annonce, sans doublon entre elles. */
export function newPhotoIndexes(existing: string[], added: string[], room: number): number[] {
  const known = existing.slice();
  const picked: number[] = [];
  added.forEach((hash, i) => {
    if (picked.length >= room || known.some((k) => isSamePhoto(k, hash))) return;
    known.push(hash);
    picked.push(i);
  });
  return picked;
}
