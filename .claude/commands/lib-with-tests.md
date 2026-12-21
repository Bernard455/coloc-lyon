---
description: Creer une logique pure src/lib/<nom>.ts avec son test Vitest colocalise
argument-hint: nom (camelCase) + regle metier
---

# /lib-with-tests — logique pure + tests (A6)

Module : $ARGUMENTS

1. `src/lib/<nom>.ts` :
   - **Aucune** dépendance serveur : pas de `prisma`, `next/*`, `next-auth`, `process.env` lu au chargement. Les données arrivent en paramètres.
   - Constantes et seuils exportés en tête (`export const ...`), commentés en français.
   - Types exportés avec `export type` ; imports de types avec `import type`.
2. `src/lib/<nom>.test.ts` (colocalisé, Vitest : `import { describe, it, expect } from "vitest";`) :
   - un cas nominal, chaque frontière de seuil, les entrées invalides / `null`, et chaque branche de refus.
   - Pour une matrice de droits : tester **chaque cellule** (rôle × action × propriétaire ou non × statut).
3. `npm run verify` : annoncer le nouveau total de tests.
4. Ensuite seulement, brancher la fonction dans les routes / pages.

Modèles existants : `src/lib/popularity.ts`, `src/lib/roles.ts`, `src/lib/amenities.ts`.
