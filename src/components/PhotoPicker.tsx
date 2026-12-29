"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_PHOTOS, MAX_PHOTO_BYTES, MAX_PHOTO_SIDE } from "@/lib/listingPhotos";

export interface PhotoSelection {
  /** Photos déjà en ligne, gardées. */
  kept: string[];
  /** Nouvelles photos réduites, en base64 (JPEG). */
  added: string[];
}

/** Réduit l'image et retire ses données cachées (lieu, appareil) en la redessinant. */
async function shrink(file: Blob): Promise<string> {
  const image = await createImageBitmap(file);
  let side = MAX_PHOTO_SIDE;
  try {
    for (;;) {
      const scale = Math.min(1, side / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("canvas indisponible");
      context.fillStyle = "white"; // une image transparente deviendrait noire en JPEG
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const base64 = canvas.toDataURL("image/jpeg", 0.75).split(",")[1];
      if (base64.length * 0.75 <= MAX_PHOTO_BYTES) return base64;
      if (side < 400) throw new Error("image trop lourde");
      side = Math.round(side * 0.8);
    }
  } finally {
    image.close();
  }
}

/** Choix des photos : fichier, appareil photo ou capture d'écran collée. */
export function PhotoPicker({
  value,
  onChange,
  allowLinks = false
}: {
  value: PhotoSelection;
  onChange: (update: (prev: PhotoSelection) => PhotoSelection) => void;
  /** Équipe : ajouter aussi une photo par son adresse web. */
  allowLinks?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const total = value.kept.length + value.added.length;
  const full = total >= MAX_PHOTOS;

  const add = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      setBusy(true);
      setError(null);
      const results = await Promise.allSettled(files.slice(0, MAX_PHOTOS).map(shrink));
      const images = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
      if (images.length < results.length) setError("Une image n'a pas pu être lue. Essaie une capture d'écran.");
      else if (files.length > MAX_PHOTOS) setError(`${MAX_PHOTOS} photos au maximum.`);
      onChange((prev) => ({ ...prev, added: [...prev.added, ...images].slice(0, Math.max(0, MAX_PHOTOS - prev.kept.length)) }));
      setBusy(false);
    },
    [onChange]
  );

  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      const files = Array.from(e.clipboardData?.files ?? []).filter((f) => f.type.startsWith("image/"));
      if (files.length === 0) return; // texte : collage normal
      e.preventDefault();
      add(files);
    }
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [add]);

  function addLink() {
    if (!/^https:\/\/\S+$/i.test(link.trim())) {
      setError("L'adresse de la photo doit commencer par https://");
      return;
    }
    setError(null);
    onChange((prev) => ({ ...prev, kept: Array.from(new Set([...prev.kept, link.trim()])) }));
    setLink("");
  }

  const previews = [
    ...value.kept.map((url) => ({ key: url, src: url, remove: () => onChange((p) => ({ ...p, kept: p.kept.filter((u) => u !== url) })) })),
    ...value.added.map((data, i) => ({
      key: `${i}-${data.length}`,
      src: `data:image/jpeg;base64,${data}`,
      remove: () => onChange((p) => ({ ...p, added: p.added.filter((_, j) => j !== i) }))
    }))
  ];

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        add(Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith("image/")));
      }}
      className="rounded-xl2 bg-brand-50 p-5 text-ink"
    >
      <p className="font-semibold">Photos du logement * (1 au minimum, {MAX_PHOTOS} au maximum)</p>
      <p className="mt-1 text-sm text-ink-muted">
        Choisis une image, ou fais une capture d'écran et colle-la ici avec Ctrl + V. La première photo sera la plus visible.
        N'ajoute que des photos que tu as le droit de partager, sans personne ni numéro de téléphone visible.
      </p>

      {previews.length > 0 && (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {previews.map((p, i) => (
            <li key={p.key}>
              {/* Aperçu local : inutile de passer par l'optimiseur d'images. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.src} alt={`Photo ${i + 1}`} className="aspect-[4/3] w-full rounded-2xl bg-surface object-cover" />
              <button type="button" onClick={p.remove} aria-label={`Retirer la photo ${i + 1}`} className="min-h-[44px] text-sm font-semibold underline underline-offset-4">Retirer</button>
            </li>
          ))}
        </ul>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          add(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
      {!full && (
        <button type="button" disabled={busy} onClick={() => inputRef.current?.click()} className="btn-outline mt-4 disabled:opacity-60">
          {busy ? "Préparation…" : total === 0 ? "Choisir des photos" : "Ajouter une photo"}
        </button>
      )}
      {allowLinks && !full && (
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="min-w-0 flex-1 basis-60 text-sm font-medium">
            Ou l'adresse web d'une photo
            <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" className="mt-1 min-h-[44px] w-full rounded-xl border-2 border-brand-200 bg-surface px-3" />
          </label>
          <button type="button" onClick={addLink} className="btn-outline">Ajouter</button>
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
    </div>
  );
}
