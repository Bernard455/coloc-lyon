import { AccessDenied } from "@/components/AccessDenied";
import { AdminNav } from "@/components/AdminNav";
import { getCurrentRole } from "@/lib/adminAuth";
import { loadAdminTodo } from "@/lib/loadAdminTodo";
import { isAdminRole, isStaffRole } from "@/lib/roles";

/**
 * Protège automatiquement toutes les pages sous /admin/* — vérification
 * côté serveur, pas seulement dans l'interface. Laisse entrer l'équipe
 * (admin et modérateur) ; les pages réservées aux admins ajoutent leur
 * propre protection via <AdminOnly>.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const role = await getCurrentRole();
  if (!isStaffRole(role)) {
    return <AccessDenied title="Accès réservé">Cette section est réservée à l'équipe. Connecte-toi avec un compte autorisé.</AccessDenied>;
  }
  const { counts } = await loadAdminTodo();
  return (
    <>
      <AdminNav counts={counts} isAdmin={isAdminRole(role)} />
      {children}
    </>
  );
}
