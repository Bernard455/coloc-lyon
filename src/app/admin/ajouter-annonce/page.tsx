"use client";

import { useRouter } from "next/navigation";
import { AdminGuard } from "@/components/AdminGuard";
import { AdminPage } from "@/components/AdminPage";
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
      <AdminPage title="Ajouter une annonce" narrow intro="Saisis les informations d'une annonce que tu as consultée toi-même sur un autre site. Rien n'est copié automatiquement.">
        <ListingForm allowPhotoLinks submitLabel="Ajouter l'annonce" onSubmit={create} />
      </AdminPage>
    </AdminGuard>
  );
}
