---
description: Migration Prisma encadree (hote affiche, accord obligatoire, jamais de reset)
argument-hint: nom_en_snake_case
---

# /prisma-migration — migration de schéma (A3)

Nom de la migration : `$ARGUMENTS` (obligatoire, `snake_case`, ex. `add_listing_management`).

## Étapes (s'arrêter dès qu'une condition n'est pas remplie)

1. **Préparer** : montrer le diff de `prisma/schema.prisma` (`git diff prisma/schema.prisma`). Expliquer en 3 lignes ce que la migration change (tables, colonnes, valeurs d'enum) et si elle est **réversible sans perte**.
   - Champ ajouté sur une table existante : il doit être optionnel (`?`) ou avoir un `@default`, sinon la migration échoue sur les lignes existantes.
   - Valeur ajoutée à un enum PostgreSQL : non utilisable dans la même transaction — ne pas mélanger ajout d'enum et données qui l'utilisent.
2. **Contrôle de la cible** : afficher **seulement l'hôte** :
   `grep -E '^DATABASE_URL=' .env | sed -E 's#.*@([^/:?"]+).*#\1#'`
   Jamais l'URL complète, jamais d'identifiants.
   - Dire clairement : « Cette base est la PRODUCTION » si l'hôte correspond à la base utilisée par Vercel (cas par défaut tant qu'aucune branche Neon de dev n'existe).
3. **Accord** : demander à Bernard, mot pour mot : « Je lance `npx prisma migrate dev --name $ARGUMENTS` sur <hôte> ? ». Sans « oui » explicite → s'arrêter.
4. **Exécuter** : `npx prisma migrate dev --name $ARGUMENTS`.
   - Si Prisma signale un **drift** ou propose de **réinitialiser** la base : répondre non / interrompre, ne rien forcer, prévenir Bernard.
   - Interdits : `migrate reset`, `db push`, `--force-reset`, `--accept-data-loss`.
5. **Après** : `npx prisma generate` si besoin, puis `npm run verify`.
6. **Rappel déploiement** : le build Vercel ne lance pas `prisma migrate deploy`. Si la base locale ≠ production, la migration devra être appliquée à la production séparément (avec accord).

## Rapport
Nom de la migration, dossier créé dans `prisma/migrations/`, hôte ciblé, résultat de `verify`.
