---
description: Creer ou supprimer des annonces de test (prefixe test-), base de dev seulement
argument-hint: "creer | supprimer"
---

# /seed-test — données de test (A10)

Action : $ARGUMENTS

**Bloquant** : afficher l'hôte de `DATABASE_URL` (hôte seulement). Si c'est la base de **production** (cas actuel tant qu'aucune branche Neon de dev n'existe) → **refuser** sauf accord explicite et écrit de Bernard pour cette exécution précise.

- Le script `scripts/seed-test.ts` n'existe pas encore : le créer seulement après accord (il utilise `tsx`, déjà installé).
- Toutes les annonces créées ont `source = MANUAL` (à vérifier dans le schéma) et `sourceListingId` préfixé **`test-`**.
- La suppression ne cible **que** `sourceListingId startsWith "test-"` ; afficher d'abord le nombre de lignes concernées et demander confirmation.
- Jamais de `deleteMany` sans ce filtre.
