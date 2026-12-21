---
description: Ajouter un champ editable dans SiteContent (CMS /admin/contenu)
argument-hint: nomDuChamp (camelCase) + usage
---

# /cms-field — nouveau champ CMS (A5)

Champ : $ARGUMENTS

Les 6 endroits, **dans cet ordre** :

1. `prisma/schema.prisma`, modèle `SiteContent` : champ avec `@default(...)` (texte `@default("")`, Json `@default("[]")`).
2. Migration : `/prisma-migration add_site_content_<nom_snake>` (accord obligatoire).
3. `src/lib/siteContent.ts` : ajouter le champ à `SiteContentData`, à `DEFAULTS`, et à la lecture dans `getSiteContent()` (Json → `as unknown as Type`).
4. `src/app/api/admin/site-content/route.ts` : schéma zod + **les deux** blocs de l'`upsert` (`update` **et** `create`). Garde `isCurrentUserAdmin()`.
5. `src/app/admin/contenu/page.tsx` : état initial, champ de formulaire, envoi.
6. Page publique qui l'affiche (serveur, `force-dynamic`, lit `getSiteContent()`), ou `/api/site-content` si la page est client (accueil).

Pièges connus : contenu collé dans le mauvais fichier (relire chaque fichier modifié), oublier le bloc `create` de l'upsert.

Fin : `npm run verify`.
