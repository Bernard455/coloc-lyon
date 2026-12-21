---
description: Ajouter un attribut d'annonce (et son filtre) de bout en bout
argument-hint: nom de l'attribut + type (tri-etat, nombre, enum...)
---

# /listing-attribute — nouvel attribut / filtre d'annonce (A7)

Attribut : $ARGUMENTS

Ordre (modèle : les équipements, commit `db5af14` puis `b526598`) :

1. `prisma/schema.prisma` (`Listing`) : booléen **tri-état** `Boolean?` (null = inconnu), montants en **centimes** (`Int`).
2. `/prisma-migration add_listing_<nom>` (accord obligatoire).
3. `src/lib/<module>.ts` + test (`/lib-with-tests`) : parsing, clause `where` Prisma, libellés.
4. `src/types/listing.ts` : `ListingDTO`, `SearchFilters`, `DEFAULT_FILTERS`.
5. **Les 3 constructeurs de DTO, ensemble** :
   - `src/lib/listingDTO.ts`
   - `toDTO` dans `src/app/api/listings/route.ts`
   - `src/app/listing/[id]/page.tsx` (Prisma direct)
6. Création : formulaire `src/app/admin/ajouter-annonce/page.tsx` + schéma zod de `src/app/api/admin/listings/route.ts`.
7. Recherche : `src/app/api/listings/route.ts` (paramètre + `where`), `src/app/page.tsx` (paramètre d'URL), `src/components/Filters.tsx`.
8. Affichage : `src/components/ListingCard.tsx` (seulement les « oui ») et page détail (✅ / ❌ / ❔).
9. Penser aussi : alertes (`src/lib/alertMatcher.ts`), recherche en langage naturel (`src/lib/nlpSearch.ts`) — au moins signaler si non fait.

Fin : `npm run verify` (tsc indispensable : `Filters.tsx` et les pages ne sont pas couverts par Vitest).
