/** Lecture d'une photo dans le navigateur pour en tirer l'empreinte (voir photoHash.ts). */
import { hashFromUrl, hashGrid, HASH_GRID } from "@/lib/photoHash";

const CELL = 8;

async function hashBlob(blob: Blob): Promise<string> {
  const image = await createImageBitmap(blob);
  try {
    const side = HASH_GRID * CELL;
    const canvas = document.createElement("canvas");
    canvas.width = side;
    canvas.height = side;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("canvas indisponible");
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, side, side);
    const { data } = context.getImageData(0, 0, side, side);
    const grid = new Array<number>(HASH_GRID ** 2).fill(0);
    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) {
        const i = (y * side + x) * 4;
        const light = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        grid[Math.floor(y / CELL) * HASH_GRID + Math.floor(x / CELL)] += light / CELL ** 2;
      }
    }
    return hashGrid(grid);
  } finally {
    image.close();
  }
}

/** Photo du formulaire (JPEG en base64). */
export async function hashAddedPhoto(base64: string): Promise<string> {
  return hashBlob(await (await fetch(`data:image/jpeg;base64,${base64}`)).blob());
}

/**
 * Photo déjà en ligne : empreinte de son nom, sinon lue par l'optimiseur
 * d'images de notre site. null si elle est illisible.
 */
export async function hashOnlinePhoto(url: string): Promise<string | null> {
  const known = hashFromUrl(url);
  if (known) return known;
  try {
    const res = await fetch(`/_next/image?url=${encodeURIComponent(url)}&w=256&q=75`);
    return res.ok ? await hashBlob(await res.blob()) : null;
  } catch {
    return null;
  }
}
