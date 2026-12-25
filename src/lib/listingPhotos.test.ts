import { describe, it, expect } from "vitest";
import { decodeJpeg, isOptimizable, isStoredPhoto, MAX_PHOTO_BYTES, MAX_PHOTOS, newPhotosSchema, photoCountError } from "./listingPhotos";

const jpeg = (size: number) => {
  const b = Buffer.alloc(size, 1);
  b.set([0xff, 0xd8, 0xff, 0xe0]);
  return b.toString("base64");
};

describe("photos d'annonce", () => {
  it("exige une photo, sauf pour une ancienne annonce qui n'en avait pas", () => {
    expect(photoCountError(0)).toContain("au moins une photo");
    expect(photoCountError(0, 2)).toContain("au moins une photo");
    expect(photoCountError(0, 0)).toBeNull();
    expect(photoCountError(1)).toBeNull();
    expect(photoCountError(MAX_PHOTOS + 1)).toContain("maximum");
    expect(photoCountError(9, 9)).toBeNull();
    expect(photoCountError(8, 5, 10)).toBeNull();
  });

  it("n'accepte que de vraies images JPEG légères", () => {
    expect(decodeJpeg(jpeg(1000))).not.toBeNull();
    expect(decodeJpeg(jpeg(MAX_PHOTO_BYTES + 1))).toBeNull();
    expect(decodeJpeg(Buffer.from("<script>alert(1)</script>").toString("base64"))).toBeNull();
    expect(newPhotosSchema.safeParse({ newPhotos: ["data:image/jpeg;base64,xx"] }).success).toBe(false);
    expect(newPhotosSchema.safeParse({ newPhotos: Array(MAX_PHOTOS + 1).fill(jpeg(10)) }).success).toBe(false);
    expect(newPhotosSchema.parse({})).toEqual({ newPhotos: [], photoHashes: [] });
    expect(newPhotosSchema.safeParse({ newPhotos: [jpeg(10)], photoHashes: ["../../x"] }).success).toBe(false);
    expect(newPhotosSchema.safeParse({ newPhotos: [jpeg(10)], photoHashes: ["0".repeat(32), "1".repeat(32)] }).success).toBe(false);
  });

  it("ne supprime que nos photos, dans le bon environnement", () => {
    const url = "https://abc.public.blob.vercel-storage.com/annonces/production/x.jpg";
    expect(isStoredPhoto(url, "production")).toBe(true);
    expect(isStoredPhoto(url, undefined)).toBe(false);
    expect(isStoredPhoto("https://exemple.fr/annonces/production/x.jpg", "production")).toBe(false);
    expect(isStoredPhoto("pas une url", "production")).toBe(false);
  });
});

describe("optimiseur d'images", () => {
  it("n'accepte que nos photos", () => {
    const host = "abc.public.blob.vercel-storage.com";
    expect(isOptimizable(`https://${host}/annonces/production/a.jpg`, host)).toBe(true);
    for (const url of [`http://${host}/annonces/a.jpg`, `https://${host}/autre/a.svg`, "https://xyz.public.blob.vercel-storage.com/annonces/a.jpg", "https://pirate.fr/a.avif", "x"]) {
      expect(isOptimizable(url, host), url).toBe(false);
    }
    expect(isOptimizable(`https://${host}/annonces/a.jpg`, undefined)).toBe(false);
  });
});
