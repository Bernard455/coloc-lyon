"use client";

import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import { divIcon } from "leaflet";
import "leaflet/dist/leaflet.css";
import type { ListingDTO } from "@/types/listing";
import Link from "next/link";

// Utilise OpenStreetMap par défaut (aucune clé API requise). Pour basculer
// sur Google Maps, remplacer ce composant par une intégration
// @react-google-maps/api en gardant la même prop `listings`.

const FRANCE_CENTER: [number, number] = [46.6, 2.4];

/** Étiquette de prix : évite les images de repère de Leaflet, introuvables une fois le site construit. */
function priceIcon(euros: number) {
  return divIcon({
    className: "",
    iconSize: [0, 0],
    html: `<span class="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border-2 border-white bg-brand-500 px-3 py-1.5 font-sans text-sm font-bold text-white shadow-cardHover">${euros.toLocaleString("fr-FR")} €</span>`
  });
}

export function MapView({ listings }: { listings: ListingDTO[] }) {
  const points = listings.map((l): [number, number] => [l.latitude, l.longitude]);
  // Cadre la carte sur les résultats ; sans résultat, on montre la France.
  const view = points.length > 0 ? { bounds: points, boundsOptions: { padding: [40, 40] as [number, number], maxZoom: 14 } } : { center: FRANCE_CENTER, zoom: 6 };

  return (
    <MapContainer key={listings.map((l) => l.id).join()} {...view} scrollWheelZoom className="h-full w-full rounded-xl2">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {listings.map((listing) => (
        <Marker key={listing.id} position={[listing.latitude, listing.longitude]} icon={priceIcon(listing.pricePerPersonEuros)} title={listing.title}>
          <Popup>
            <div className="w-48">
              <p className="font-semibold">{listing.title}</p>
              <p className="text-sm">{listing.totalRentEuros.toLocaleString("fr-FR")} € par mois{listing.pricePerPersonEuros < listing.totalRentEuros && `, ${listing.pricePerPersonEuros.toLocaleString("fr-FR")} € par personne`}</p>
              <Link href={`/listing/${listing.id}`} className="text-sm text-brand-600 underline">
                Voir l'annonce
              </Link>
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
