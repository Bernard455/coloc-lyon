"use client";

import { useRouter } from "next/navigation";
import { AdminGuard } from "@/components/AdminGuard";
import { ListingForm } from "@/components/ListingForm";

/**
 * Formulaire d'ajout manuel d'une annonce vue sur une plateforme tierce.
 * C'est la voie recommandée tant qu'aucun partenariat API n'est signé
 * (voir src/scrapers/README.md) : usage personnel, on ne republie pas le
 * contenu original en masse, on saisit ce qu'on a déjà consulté soi-même.
 */
export default function AddListingPage() {
  const router = useRouter();

  async function create(payload: Record<string, unknown>): Promise<string | null> {
    const res = await fetch("/api/admin/listings", { method: "POST", body: JSON.stringify(payload) });
    if (!res.ok) {
      const message = (await res.json().catch(() => null))?.error;
      if (message && res.status !== 400) return message;
      return "Impossible d'enregistrer l'annonce. Vérifie que tous les champs obligatoires sont remplis correctement.";
    }
    const data = await res.json();
    router.push(`/listing/${data.listing.id}`);
    return null;
  }

  return (
    <AdminGuard>
    <main className="mx-auto max-w-3xl px-4 py-8">
      <a href="/" className="mb-4 inline-block text-sm text-brand-600 hover:underline">← Retour à la recherche</a>
      <h1 className="mb-2 text-2xl font-bold">Ajouter une annonce</h1>
      <p className="mb-6 text-sm text-gray-500 dark:text-gray-400">
        Colle ici les informations d'une annonce que tu as consultée sur une autre plateforme (LeBonCoin, SeLoger…).
        Cet outil ne republie pas automatiquement du contenu tiers — il sert à centraliser manuellement ce que tu as toi-même trouvé.
      </p>

      <ListingForm allowPhotoLinks submitLabel="Ajouter l'annonce" onSubmit={create} />
    </main>
    </AdminGuard>
  );
}
