---
description: Verifie que chaque route et page admin a une garde de droits cote serveur
---

# /audit-droits — audit des protections serveur (A8)

Lecture seule : aucune modification de fichier sans accord, aucune requête en base.

## Étapes

1. **Inventaire des routes API admin** : lister tous les `route.ts` sous `src/app/api/admin` (chemins avec crochets entre guillemets simples en shell).
   Pour chaque fichier et **chaque handler exporté** (`GET`, `POST`, `PATCH`, `PUT`, `DELETE`) :
   - vérifier qu'un appel à `isCurrentUserStaff()`, `isCurrentUserAdmin()` ou `getCurrentRole()` est fait **dans le handler**, avant toute lecture/écriture Prisma, avec un retour 401/403 en cas d'échec ;
   - vérifier `export const dynamic = "force-dynamic"`.
2. **Pages admin** : lister `src/app/admin/**/layout.tsx` et `page.tsx`.
   - `src/app/admin/layout.tsx` doit appeler `isCurrentUserStaff()` (les modérateurs doivent passer).
   - Les sections réservées aux admins (`contenu`, `synchronisation`, `utilisateurs`…) doivent avoir un `layout.tsx` avec `<AdminOnly>`.
   - `AdminGuard` (client) n'est **jamais** une protection suffisante.
3. **Autres routes sensibles** : `src/app/api/cron/sync` (protégée par `CRON_SECRET` si défini — signaler que sans cette variable la route est publique), routes qui modifient une annonce, un favori, un groupe (vérifier `getCurrentUserId()` et l'appartenance).
4. **Cohérence avec la matrice** : comparer avec la matrice des droits du HANDOFF (§3) — staff vs admin pour chaque route.

## Rapport

| Fichier | Handler | Garde trouvée | Niveau attendu | force-dynamic | Statut |
|---|---|---|---|---|---|

- Statut : ✅ conforme / ⚠️ à vérifier / ❌ non protégé.
- Lister en tête les ❌ avec `chemin:ligne` et la correction proposée (ne pas l'appliquer sans accord).
