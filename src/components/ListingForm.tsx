"use client";

import { useState } from "react";
import { PhotoPicker, type PhotoSelection } from "@/components/PhotoPicker";
import { hashAddedPhoto } from "@/lib/readPhoto";
import { photoCountError } from "@/lib/listingPhotos";
import { BIG_CITIES } from "@/lib/citySearch";
import { LISTING_SOURCES, SOURCE_LABELS } from "@/lib/listingInput";

const PROPERTY_TYPES = [
  { value: "APARTMENT", label: "Appartement entier" },
  { value: "HOUSE", label: "Maison" },
  { value: "EXISTING_ROOMMATE_SHARE", label: "Colocation constituée" },
  { value: "SINGLE_ROOM", label: "Chambre individuelle" }
];

const INPUT = "mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900";

// "" = inconnu (non envoyé), "yes" = oui, "no" = non
function triState(value: FormDataEntryValue | null): boolean | undefined {
  if (value === "yes") return true;
  if (value === "no") return false;
  return undefined;
}

function triStateDefault(value: boolean | null | undefined): string {
  if (value === true) return "yes";
  if (value === false) return "no";
  return "";
}

/** Valeurs initiales (modification d'une annonce existante). */
export interface ListingFormInitial {
  title: string;
  description: string;
  propertyType: string;
  source: string;
  totalRent: number; // en centimes
  chargesIncluded: boolean;
  surfaceM2: number | null;
  numberOfRooms: number;
  numberOfBathrooms: number | null;
  furnished: boolean | null;
  dpeRating: string | null;
  hasBalcony: boolean | null;
  hasParking: boolean | null;
  petsAllowed: boolean | null;
  hasElevator: boolean | null;
  fourthRoomStatus: string;
  fourthRoomNote: string | null;
  address: string;
  postalCode: string;
  city: string;
  neighborhood: string | null;
  latitude: number;
  longitude: number;
  photos: string[];
  contactName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  contactWhatsapp: string | null;
  agencyName: string | null;
  sourceUrl: string;
}

interface Props {
  initial?: ListingFormInitial;
  /** Valeurs proposées à la création, toutes modifiables (texte d'annonce collé). */
  suggested?: Partial<ListingFormInitial>;
  submitLabel: string;
  /** Choix supplémentaires affichés juste avant le bouton d'envoi. */
  children?: React.ReactNode;
  /** Le lien d'origine n'est plus modifiable (annonce déjà publiée par un membre). */
  lockSourceUrl?: boolean;
  /** Équipe : photos ajoutables aussi par adresse web. */
  allowPhotoLinks?: boolean;
  /** Envoie la saisie ; renvoie un message d'erreur à afficher, ou null si tout s'est bien passé. */
  onSubmit: (payload: Record<string, unknown>) => Promise<string | null>;
}

/**
 * Formulaire d'annonce partagé entre l'ajout (/ajouter, /admin/ajouter-annonce)
 * et la modification (/mes-annonces/[id], /admin/annonces/[id]). L'adresse est
 * localisée automatiquement à l'enregistrement si elle ne l'est pas encore ;
 * en modification, la position actuelle est gardée tant que l'adresse ne change pas.
 */
export function ListingForm({ initial, suggested, submitLabel, lockSourceUrl = false, allowPhotoLinks = false, children, onSubmit }: Props) {
  const values: Partial<ListingFormInitial> = initial ?? suggested ?? {};
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photos, setPhotos] = useState<PhotoSelection>({ kept: initial?.photos ?? [], added: [] });

  const [address, setAddress] = useState(values.address ?? "");
  const [postalCode, setPostalCode] = useState(values.postalCode ?? "");
  const [city, setCity] = useState<string>(values.city ?? "");
  const [geocoding, setGeocoding] = useState(false);
  const [geocodeResult, setGeocodeResult] = useState<{
    latitude: number;
    longitude: number;
    formattedAddress: string;
    confidence: "high" | "medium" | "low";
  } | null>(
    initial
      ? { latitude: initial.latitude, longitude: initial.longitude, formattedAddress: `${initial.address}, ${initial.postalCode} ${initial.city} (position actuelle)`, confidence: "high" }
      : null
  );
  const [geocodeError, setGeocodeError] = useState<string | null>(null);

  /** Localise l'adresse saisie ; renvoie la position, ou null (l'erreur est affichée). */
  async function handleGeocode() {
    if (!address.trim()) {
      setGeocodeError("Renseigne d'abord l'adresse ou le quartier.");
      return null;
    }
    setGeocoding(true);
    setGeocodeError(null);
    setGeocodeResult(null);
    try {
      const params = new URLSearchParams({ address, postalCode, city });
      const res = await fetch(`/api/geocode?${params.toString()}`);
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Adresse introuvable");
      }
      const found = await res.json();
      setGeocodeResult(found);
      return found as NonNullable<typeof geocodeResult>;
    } catch (err) {
      setGeocodeError(err instanceof Error ? err.message : "Erreur de géocodage");
      return null;
    } finally {
      setGeocoding(false);
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // Lu avant toute attente : e.currentTarget n'existe plus après un await.
    const form = new FormData(e.currentTarget);
    const photoError = photoCountError(photos.kept.length + photos.added.length, initial ? initial.photos.length : null);
    if (photoError) {
      setError(photoError);
      return;
    }
    setSubmitting(true);
    setError(null);
    const position = geocodeResult ?? (await handleGeocode());
    if (!position) {
      setError("L'adresse n'a pas été trouvée. Corrige-la, ou indique seulement le quartier.");
      setSubmitting(false);
      return;
    }

    // Empreintes : pour ne pas publier deux fois le même logement.
    const photoHashes = await Promise.all(photos.added.map(hashAddedPhoto)).catch(() => []);

    const payload = {
      title: String(form.get("title")),
      description: String(form.get("description")),
      propertyType: String(form.get("propertyType")),
      totalRentEuros: Number(form.get("totalRentEuros")),
      chargesIncluded: form.get("chargesIncluded") === "yes",
      surfaceM2: form.get("surfaceM2") ? Number(form.get("surfaceM2")) : undefined,
      numberOfRooms: Number(form.get("numberOfRooms")),
      numberOfBathrooms: form.get("numberOfBathrooms") ? Number(form.get("numberOfBathrooms")) : undefined,
      furnished: triState(form.get("furnished")),
      dpeRating: String(form.get("dpeRating") || "") || undefined,
      hasBalcony: triState(form.get("hasBalcony")),
      hasParking: triState(form.get("hasParking")),
      petsAllowed: triState(form.get("petsAllowed")),
      hasElevator: triState(form.get("hasElevator")),
      fourthRoomStatus: String(form.get("fourthRoomStatus") || "UNKNOWN"),
      fourthRoomNote: String(form.get("fourthRoomNote") || "") || undefined,
      address,
      postalCode,
      city,
      neighborhood: String(form.get("neighborhood") || "") || undefined,
      latitude: position.latitude,
      longitude: position.longitude,
      photos: photos.kept,
      newPhotos: photos.added,
      photoHashes,
      contactName: String(form.get("contactName") || "") || undefined,
      contactPhone: String(form.get("contactPhone") || "") || undefined,
      contactEmail: String(form.get("contactEmail") || "") || undefined,
      contactWhatsapp: initial?.contactWhatsapp || undefined,
      agencyName: String(form.get("agencyName") || "") || undefined,
      sourceUrl: String(form.get("sourceUrl")),
      originalSource: String(form.get("originalSource") || "OTHER")
    };

    try {
      const message = await onSubmit(payload);
      if (message) setError(message);
    } catch (err) {
      console.error(err);
      setError("Impossible d'enregistrer l'annonce. Vérifie que tous les champs obligatoires sont remplis correctement.");
    } finally {
      setSubmitting(false);
    }
  }

  function resetGeocode() {
    setGeocodeResult(null);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium sm:col-span-2">
          Titre *
          <input name="title" required defaultValue={values.title} className={INPUT} />
        </label>

        <label className="text-sm font-medium sm:col-span-2">
          Description *
          <textarea name="description" required rows={4} defaultValue={values.description} className={INPUT} />
        </label>

        <label className="text-sm font-medium">
          Type de logement *
          <select name="propertyType" required defaultValue={values.propertyType ?? ""} className={INPUT}>
            <option value="" disabled>Choisir</option>
            {PROPERTY_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </label>

        <label className="text-sm font-medium">
          Source d'origine
          <select name="originalSource" defaultValue={values.source ?? "OTHER"} className={INPUT}>
            {LISTING_SOURCES.map((s) => <option key={s} value={s}>{SOURCE_LABELS[s]}</option>)}
          </select>
        </label>

        <label className="text-sm font-medium">
          Loyer (€/mois) *
          <span className="block font-normal text-ink-muted dark:text-gray-400">Chambre individuelle : le loyer de la chambre. Sinon : celui de tout le logement.</span>
          <input name="totalRentEuros" type="number" required min={1} step="0.01" defaultValue={values.totalRent !== undefined ? values.totalRent / 100 : undefined} className={INPUT} />
        </label>

        <label className="text-sm font-medium">
          Charges comprises *
          <select name="chargesIncluded" required defaultValue={triStateDefault(values.chargesIncluded)} className={INPUT}>
            <option value="" disabled>Choisir</option>
            <option value="yes">Oui</option>
            <option value="no">Non</option>
          </select>
        </label>

        <label className="text-sm font-medium">
          Surface (m²)
          <input name="surfaceM2" type="number" min={1} step="0.01" defaultValue={values.surfaceM2 ?? undefined} className={INPUT} />
        </label>

        <label className="text-sm font-medium">
          Nombre de chambres *
          <input name="numberOfRooms" type="number" required min={1} max={10} defaultValue={values.numberOfRooms} className={INPUT} />
        </label>

        <div className="sm:col-span-2 rounded-xl2 border border-gray-100 p-4 dark:border-gray-800">
          <p className="mb-3 text-sm font-semibold">Localisation</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="text-sm font-medium sm:col-span-2">
              Adresse ou quartier *
              <input
                value={address}
                onChange={(e) => { setAddress(e.target.value); resetGeocode(); }}
                required
                placeholder="12 rue de la Guillotière"
                className={INPUT}
              />
            </label>
            <label className="text-sm font-medium">
              Code postal *
              <input
                value={postalCode}
                onChange={(e) => { setPostalCode(e.target.value); resetGeocode(); }}
                required
                placeholder="69007"
                className={INPUT}
              />
            </label>
          </div>

          <label className="mt-3 block text-sm font-medium">
            Ville *
            <input
              list="city-suggestions"
              value={city}
              onChange={(e) => { setCity(e.target.value); resetGeocode(); }}
              required
              placeholder="Lyon, Paris, Marseille..."
              className={INPUT}
            />
            <datalist id="city-suggestions">
              {BIG_CITIES.map((c) => <option key={c} value={c} />)}
            </datalist>
          </label>

          <button type="button" onClick={handleGeocode} disabled={geocoding} className="btn-secondary mt-3 w-full disabled:opacity-60">
            {geocoding ? "Recherche en cours…" : "Vérifier l'adresse sur la carte"}
          </button>

          {geocodeError && <p className="mt-2 text-sm text-red-600">{geocodeError}</p>}

          {geocodeResult && (
            <div className={`mt-3 rounded-lg p-3 text-sm ${geocodeResult.confidence === "high" ? "badge-success" : "badge-warning"}`}>
              <p className="font-medium">
                {geocodeResult.confidence === "high" ? "Adresse localisée avec précision" : "Adresse trouvée, à vérifier"}
              </p>
              <p className="mt-1 text-xs">{geocodeResult.formattedAddress}</p>
              <p className="mt-1 text-xs text-gray-500">
                {geocodeResult.latitude.toFixed(5)}, {geocodeResult.longitude.toFixed(5)}
              </p>
            </div>
          )}
        </div>

        <label className="text-sm font-medium sm:col-span-2">
          Lien vers l'annonce originale *
          <input name="sourceUrl" type="url" required readOnly={lockSourceUrl} defaultValue={values.sourceUrl} placeholder="https://..." className={INPUT} />
        </label>
      </div>

      <PhotoPicker value={photos} onChange={setPhotos} allowLinks={allowPhotoLinks} />

      <details open={Boolean(initial)} className="rounded-xl2 border border-brand-200 p-4 dark:border-gray-700">
        <summary className="min-h-[44px] cursor-pointer content-center font-semibold">Informations facultatives : équipements, contact</summary>
        <p className="mb-4 mt-2 text-sm text-ink-muted dark:text-gray-400">
          N'indique le nom, le téléphone ou l'email d'un particulier que s'il est d'accord : le lien d'origine suffit pour le contacter.
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium">
          Salles de bain
          <input name="numberOfBathrooms" type="number" min={0} defaultValue={values.numberOfBathrooms ?? undefined} className={INPUT} />
        </label>

        <label className="text-sm font-medium">
          Meublé
          <select name="furnished" defaultValue={triStateDefault(values.furnished)} className={INPUT}>
            <option value="">Inconnu</option>
            <option value="yes">Oui</option>
            <option value="no">Non</option>
          </select>
        </label>

        <label className="text-sm font-medium">
          DPE
          <select name="dpeRating" defaultValue={values.dpeRating ?? ""} className={INPUT}>
            <option value="">—</option>
            {["A", "B", "C", "D", "E", "F", "G"].map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </label>

        {[
          { name: "hasBalcony", label: "Balcon / terrasse", value: values.hasBalcony },
          { name: "hasParking", label: "Parking / garage", value: values.hasParking },
          { name: "petsAllowed", label: "Animaux acceptés", value: values.petsAllowed },
          { name: "hasElevator", label: "Ascenseur", value: values.hasElevator }
        ].map((field) => (
          <label key={field.name} className="text-sm font-medium">
            {field.label}
            <select name={field.name} defaultValue={triStateDefault(field.value)} className={INPUT}>
              <option value="">— Inconnu</option>
              <option value="yes">Oui</option>
              <option value="no">Non</option>
            </select>
          </label>
        ))}

        <label className="text-sm font-medium">
          Compatibilité avec un colocataire supplémentaire
          <select name="fourthRoomStatus" defaultValue={values.fourthRoomStatus ?? "UNKNOWN"} className={INPUT}>
            <option value="UNKNOWN">À vérifier</option>
            <option value="COMPATIBLE">Compatible</option>
            <option value="NOT_COMPATIBLE">Non compatible</option>
          </select>
        </label>

        <label className="text-sm font-medium sm:col-span-2">
          Note sur le 4e colocataire
          <input name="fourthRoomNote" defaultValue={values.fourthRoomNote ?? undefined} placeholder="Ex: le salon de 18m² peut servir de 4e chambre, propriétaire à confirmer" className={INPUT} />
        </label>

        <label className="text-sm font-medium sm:col-span-2">
          Quartier
          <input name="neighborhood" defaultValue={values.neighborhood ?? undefined} placeholder="Ex : Guillotière" className={INPUT} />
        </label>

        <label className="text-sm font-medium">
          Nom du contact
          <input name="contactName" defaultValue={values.contactName ?? undefined} className={INPUT} />
        </label>

        <label className="text-sm font-medium">
          Agence (si applicable)
          <input name="agencyName" defaultValue={values.agencyName ?? undefined} className={INPUT} />
        </label>

        <label className="text-sm font-medium">
          Téléphone
          <input name="contactPhone" defaultValue={values.contactPhone ?? undefined} className={INPUT} />
        </label>

        <label className="text-sm font-medium">
          Email
          <input name="contactEmail" type="email" defaultValue={values.contactEmail ?? undefined} className={INPUT} />
        </label>
        </div>
      </details>

      {children}

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      <button type="submit" disabled={submitting} className="btn-primary w-full disabled:opacity-60">
        {submitting ? "Enregistrement…" : submitLabel}
      </button>
    </form>
  );
}
