import { describe, it, expect } from "vitest";
import { hashFromUrl, hashGrid, HASH_GRID, HASH_PATTERN, isSamePhoto, newPhotoIndexes, photoFileName } from "./photoHash";

const grid = (f: (x: number, y: number) => number) => Array.from({ length: HASH_GRID ** 2 }, (_, i) => f(i % HASH_GRID, Math.floor(i / HASH_GRID)));
const room = grid((x, y) => 128 + 90 * Math.sin(x * 1.3 + y * 0.7));
const kitchen = grid((x, y) => 128 + 90 * Math.cos(x * 0.6 - y * 1.9));

describe("empreinte de photo", () => {
  it("reconnaît la même photo réenregistrée, pas une autre", () => {
    const a = hashGrid(room);
    expect(a).toMatch(HASH_PATTERN);
    expect(isSamePhoto(a, hashGrid(room.map((v, i) => v + (i % 3) - 1)))).toBe(true);
    expect(isSamePhoto(a, hashGrid(kitchen))).toBe(false);
  });

  it("garde l'empreinte dans le nom du fichier", () => {
    const h = hashGrid(room);
    expect(hashFromUrl(`https://x.public.blob.vercel-storage.com/annonces/local/photo-${h}-Ab12.jpg`)).toBe(h);
    expect(hashFromUrl("https://x/annonces/local/photo-Ab12.jpg")).toBeNull();
    expect(photoFileName("../x")).toBe("photo.jpg");
  });

  it("ne garde que les photos nouvelles, dans la limite de place", () => {
    const [a, b] = [hashGrid(room), hashGrid(kitchen)];
    expect(newPhotoIndexes([a], [a, b, b], 5)).toEqual([1]);
    expect(newPhotoIndexes([], [a, b], 1)).toEqual([0]);
  });
});
