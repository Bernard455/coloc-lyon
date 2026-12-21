"use client";

import { useState } from "react";
import { LYON_METRO_CITIES } from "@/types/listing";
import { LISTING_SOURCES } from "@/lib/listingInput";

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
  submitLabel: string;
  /** Envoie la saisie ; renvoie un message d'erreur à afficher, ou null si tout s'est bien passé. */
  onSubmit: (payload: Record<string, unknown>) => Promise<string | null>;
}

/**
 * Formulaire d'annonce partagé entre la création (/admin/ajouter-annonce)
 * et la modification (/admin/annonces/[id]). Le géocodage de l'adresse est
 * obligatoire avant l'enregistrement ; en modification, la position actuelle
 * est reprise tant que l'adresse n'est pas changée.
 */
export function ListingForm({ initial, submitLabel, onSubmit }: Props) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [address, setAddress] = useState(initial?.address ?? "");
  const [postalCode, setPostalCode] = useState(initial?.postalCode ?? "");
  const [city, setCity] = useState<string>(initial?.city ?? LYON_METRO_CITIES[0]);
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

  async function handleGeocode() {
    if (!address.trim()) {
      setGeocodeError("Renseigne d'abord l'adresse.");
      return;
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
      setGeocodeResult(await res.json());
    } catch (err) {
      setGeocodeError(err instanceof Error ? err.message : "Erreur de géocodage");
    } finally {
      setGeocoding(false);
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!geocodeResult) {
      setError("Localise d'abord l'adresse (bouton \"Localiser l'adresse\") avant d'enregistrer.");
      return;
    }
    setSubmitting(true);
    setError(null);

    const form = new FormData(e.currentTarget);
    const photosRaw = String(form.get("photos") || "");
    const payload = {
      title: String(form.get("title")),
      description: String(form.get("description")),
      propertyType: String(form.get("propertyType")),
      totalRentEuros: Number(form.get("totalRentEuros")),
      chargesIncluded: form.get("chargesIncluded") === "on",
      surfaceM2: form.get("surfaceM2") ? Number(form.get("surfaceM2")) : undefined,
      numberOfRooms: Number(form.get("numberOfRooms")),
      numberOfBathrooms: form.get("numberOfBathrooms") ? Number(form.get("numberOfBathrooms")) : undefined,
      furnished: form.get("furnished") === "on",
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
      latitude: geocodeResult.latitude,
      longitude: geocodeResult.longitude,
      photos: photosRaw.split("\n").map((s) => s.trim()).filter(Boolean),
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
          <input name="title" required defaultValue={initial?.title} className={INPUT} />
        </label>

        <label className="text-sm font-medium sm:col-span-2">
          Description *
          <textarea name="description" required rows={4} defaultValue={initial?.description} className={INPUT} />
        </label>

        <label className="text-sm font-medium">
          Type de logement *
          <select name="propertyType" required defaultValue={initial?.propertyType} className={INPUT}>
            {PROPERTY_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </label>

        <label className="text-sm font-medium">
          Source d'origine
          <select name="originalSource" defaultValue={initial?.source ?? "OTHER"} className={INPUT}>
            {LISTING_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>

        <label className="text-sm font-medium">
          Loyer total (€/mois) *
          <input name="totalRentEuros" type="number" required min={1} step="0.01" defaultValue={initial ? initial.totalRent / 100 : undefined} className={INPUT} />
        </label>

        <label className="flex items-center gap-2 text-sm font-medium">
          <input name="chargesIncluded" type="checkbox" defaultChecked={initial?.chargesIncluded} className="h-4 w-4 accent-brand-500" /> Charges comprises
        </label>

        <label className="text-sm font-medium">
          Surface (m²)
          <input name="surfaceM2" type="number" min={1} step="0.1" defaultValue={initial?.surfaceM2 ?? undefined} className={INPUT} />
        </label>

        <label className="text-sm font-medium">
          Nombre de chambres *
          <input name="numberOfRooms" type="number" required min={1} max={10} defaultValue={initial?.numberOfRooms ?? 4} className={INPUT} />
        </label>

        <label className="text-sm font-medium">
          Salles de bain
          <input name="numberOfBathrooms" type="number" min={0} defaultValue={initial?.numberOfBathrooms ?? undefined} className={INPUT} />
        </label>

        <label className="flex items-center gap-2 text-sm font-medium">
          <input name="furnished" type="checkbox" defaultChecked={initial?.furnished ?? false} className="h-4 w-4 accent-brand-500" /> Meublé
        </label>

        <label className="text-sm font-medium">
          DPE
          <select name="dpeRating" defaultValue={initial?.dpeRating ?? ""} className={INPUT}>
            <option value="">—</option>
            {["A", "B", "C", "D", "E", "F", "G"].map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </label>

        {[
          { name: "hasBalcony", label: "Balcon / terrasse", value: initial?.hasBalcony },
          { name: "hasParking", label: "Parking / garage", value: initial?.hasParking },
          { name: "petsAllowed", label: "Animaux acceptés", value: initial?.petsAllowed },
          { name: "hasElevator", label: "Ascenseur", value: initial?.hasElevator }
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
          <select name="fourthRoomStatus" defaultValue={initial?.fourthRoomStatus ?? "UNKNOWN"} className={INPUT}>
            <option value="UNKNOWN">❓ À vérifier</option>
            <option value="COMPATIBLE">✅ Compatible</option>
            <option value="NOT_COMPATIBLE">❌ Non compatible</option>
          </select>
        </label>

        <label className="text-sm font-medium sm:col-span-2">
          Note sur le 4e colocataire
          <input name="fourthRoomNote" defaultValue={initial?.fourthRoomNote ?? undefined} placeholder="Ex: le salon de 18m² peut servir de 4e chambre, propriétaire à confirmer" className={INPUT} />
        </label>

        <div className="sm:col-span-2 rounded-xl2 border border-gray-100 p-4 dark:border-gray-800">
          <p className="mb-3 text-sm font-semibold">📍 Localisation</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="text-sm font-medium sm:col-span-2">
              Adresse *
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
              {LYON_METRO_CITIES.map((c) => <option key={c} value={c} />)}
            </datalist>
          </label>

          <button type="button" onClick={handleGeocode} disabled={geocoding} className="btn-secondary mt-3 w-full disabled:opacity-60">
            {geocoding ? "Recherche en cours…" : "📍 Localiser l'adresse"}
          </button>

          {geocodeError && <p className="mt-2 text-sm text-red-600">{geocodeError}</p>}

          {geocodeResult && (
            <div className={`mt-3 rounded-lg p-3 text-sm ${geocodeResult.confidence === "high" ? "badge-success" : "badge-warning"}`}>
              <p className="font-medium">
                {geocodeResult.confidence === "high" ? "✅ Adresse localisée avec précision" : "⚠️ Adresse trouvée, à vérifier"}
              </p>
              <p className="mt-1 text-xs">{geocodeResult.formattedAddress}</p>
              <p className="mt-1 text-xs text-gray-500">
                {geocodeResult.latitude.toFixed(5)}, {geocodeResult.longitude.toFixed(5)}
              </p>
            </div>
          )}
        </div>

        <label className="text-sm font-medium sm:col-span-2">
          Quartier
          <input name="neighborhood" defaultValue={initial?.neighborhood ?? undefined} placeholder="Ex : Guillotière" className={INPUT} />
        </label>

        <label className="text-sm font-medium sm:col-span-2">
          Photos (une URL par ligne)
          <textarea name="photos" rows={3} defaultValue={initial?.photos.join("\n")} className={INPUT} />
        </label>

        <label className="text-sm font-medium">
          Nom du contact
          <input name="contactName" defaultValue={initial?.contactName ?? undefined} className={INPUT} />
        </label>

        <label className="text-sm font-medium">
          Agence (si applicable)
          <input name="agencyName" defaultValue={initial?.agencyName ?? undefined} className={INPUT} />
        </label>

        <label className="text-sm font-medium">
          Téléphone
          <input name="contactPhone" defaultValue={initial?.contactPhone ?? undefined} className={INPUT} />
        </label>

        <label className="text-sm font-medium">
          Email
          <input name="contactEmail" type="email" defaultValue={initial?.contactEmail ?? undefined} className={INPUT} />
        </label>

        <label className="text-sm font-medium sm:col-span-2">
          Lien vers l'annonce originale *
          <input name="sourceUrl" type="url" required defaultValue={initial?.sourceUrl} placeholder="https://..." className={INPUT} />
        </label>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button type="submit" disabled={submitting || !geocodeResult} className="btn-primary w-full disabled:opacity-60">
        {submitting ? "Enregistrement…" : !geocodeResult ? "Localise d'abord l'adresse ↑" : submitLabel}
      </button>
    </form>
  );
}
