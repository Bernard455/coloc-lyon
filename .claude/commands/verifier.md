---
description: Controle avant livraison (tsc + tests Vitest), sans toucher a la base
---

# /verifier — contrôle avant livraison (A1)

Objectif : savoir de façon **déterministe** si le code est livrable. Aucune écriture en base, aucun commit, aucun push.

## Étapes (dans cet ordre, s'arrêter à la première erreur)

1. `npm run verify` (= `tsc --noEmit && vitest run`).
   - Le message « network down » du test email est **volontaire** : ce n'est pas une erreur.
2. Si l'utilisateur a passé l'argument `build` ($ARGUMENTS contient « build ») : lancer aussi `npm run build`.
   - `next build` ne doit pas écrire en base ; s'il échoue parce qu'une page lit la base au build, signaler qu'il manque `export const dynamic = "force-dynamic"`.
3. Ne **jamais** lancer `prisma migrate`, `prisma db push`, `npm run ingest`, `db:seed` dans cette commande.

## Rapport attendu (en français, court)

| Contrôle | Résultat |
|---|---|
| TypeScript (`tsc`) | ✅ / ❌ + nombre d'erreurs |
| Tests Vitest | ✅ X/Y tests, Z fichiers / ❌ tests en échec |
| Build (si demandé) | ✅ / ❌ / non lancé |

- En cas d'échec : citer le fichier et la ligne (`chemin:ligne`), expliquer la cause en une phrase simple, proposer la correction **sans l'appliquer** sauf si on est au milieu d'une tâche de code.
- Conclure par **« Livrable »** ou **« Non livrable »**.
