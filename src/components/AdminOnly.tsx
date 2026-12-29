import { AccessDenied } from "@/components/AccessDenied";
import { isCurrentUserAdmin } from "@/lib/adminAuth";

/**
 * Protège une page réservée aux administrateurs (pas aux modérateurs).
 * Vérification côté serveur ; à utiliser dans le layout.tsx du dossier de la page.
 */
export async function AdminOnly({ children }: { children: React.ReactNode }) {
  if (!(await isCurrentUserAdmin())) {
    return <AccessDenied title="Réservé aux administrateurs">Ton rôle ne donne pas accès à cette page.</AccessDenied>;
  }
  return <>{children}</>;
}
