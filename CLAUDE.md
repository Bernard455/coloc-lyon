# CLAUDE.md — Comparo (dépôt coloc-lyon)

Contexte complet, feuille de route et décisions : `HANDOFF.md` (hors dépôt : `C:\Users\berna\Downloads\HANDOFF.md`). Le **code est la source de vérité**.

Comparo = comparateur de logements en colocation pour **groupes** (Lyon puis toute la France). Next.js 14.2 App Router + TypeScript, Prisma 5 / PostgreSQL Neon, Auth.js (Google, sessions en base), Tailwind, Leaflet, zod, Resend (HTTP direct), Vitest. Hébergement Vercel **Hobby** (`main` = production, déploiement automatique). Développeur : Bernard, débutant, Windows + Git Bash.

## 1. Règles absolues (base, secrets, Git)

- **`DATABASE_URL` du `.env` local pointe vers la base de PRODUCTION** (hôte `*.neon.tech`) tant qu'une branche Neon de dev n'est pas configurée. Donc :
  - aucune migration, aucun `db:seed`, `ingest`, script d'écriture, ni Prisma Studio en écriture **sans accord explicite de Bernard dans le chat** ;
  - avant toute commande Prisma qui touche la base : afficher **l'hôte seulement** (`grep -E '^DATABASE_URL=' .env | sed -E 's#.*@([^/:?"]+).*#\1#'`), jamais les identifiants.
- **Interdits** : `prisma migrate reset`, `prisma db push` (toute forme), `DROP`, suppression en masse, `git push --force`. Si `prisma migrate dev` signale un « drift » et propose un reset → **refuser et prévenir**.
- Ne jamais lire, afficher, copier ni committer `.env` / `.env.*` (seul `.env.example` est suivi). Aucune valeur secrète dans un fichier, une réponse ou un commit.
- **Demander validation avant** : migration de schéma, nouvelle dépendance, suppression de données, `git push`, décision d'architecture.
- Une sauvegarde existe : dossier `..\coloc-lyon-SAUVEGARDE-2026-12-21` + tag Git `sauvegarde-avant-claude-2026-12-21`.

## 2. Vérification (obligatoire)

| Quand | Commande |
|---|---|
| Après chaque modification de code | `npm run verify` (= `tsc --noEmit && vitest run`) |
| Avant une livraison importante | `npm run build` en plus |

- Vitest **ne compile pas les composants** : un `.tsx` cassé passe les tests → `tsc` est indispensable.
- Le message « network down » du test email est **volontaire**.
- État de référence au 2026-12-21 : tsc propre, **57 tests / 10 fichiers** verts.

## 3. Commandes personnalisées (`.claude/commands/`)

| Commande | Usage |
|---|---|
| `/verifier [build]` | Contrôle avant livraison |
| `/livrer Sujet: description` | Commit (+ push après accord) |
| `/audit-droits` | Vérifie les gardes serveur des routes/pages admin |
| `/smoke [url]` | Test de fumée HTTP après déploiement |
| `/maj-handoff` | Met à jour HANDOFF.md en fin d'étape |
| `/prisma-migration nom_snake_case` | Migration encadrée (hôte, accord, jamais de reset) |
| `/admin-feature description` | Nouvelle page admin + route API protégée |
| `/cms-field nomDuChamp` | Nouveau champ éditable dans `SiteContent` |
| `/lib-with-tests nom` | Logique pure `src/lib/<nom>.ts` + test colocalisé |
| `/listing-attribute nom` | Nouvel attribut / filtre d'annonce de bout en bout |
| `/seed-test creer\|supprimer` | Annonces de test `test-*` (base de dev seulement) |

## 4. Conventions de code

- TypeScript, **2 espaces, guillemets doubles, points-virgules, pas de virgule finale**, `import type` pour les types, alias `@/` = `src/`.
- Textes d'interface, commentaires et messages d'erreur **en français** ; identifiants en anglais (sauf noms métier existants).
- Logique métier dans `src/lib/*.ts`, **fonctions pures** si possible, test colocalisé `src/lib/<nom>.test.ts` (les anciens tests sont dans `src/lib/__tests__/`). Pas de seuils dispersés dans les composants.
- Argent **en centimes** en base, **en euros** dans les DTO. Équipements **tri-état** (`true` / `false` / `null` = inconnu ; les filtres ne gardent que `true`).
- Modifications **incrémentales** : ne pas réécrire ce qui marche. Une migration `snake_case` par fonctionnalité.
- `"use client"` seulement si nécessaire ; une page qui lit la base sans interactivité est un composant serveur.
- **Trois endroits construisent un DTO d'annonce** : `src/lib/listingDTO.ts`, `toDTO` dans `src/app/api/listings/route.ts`, `src/app/listing/[id]/page.tsx` (Prisma direct). Les modifier ensemble.

## 5. Prisma

- `findUnique` seulement sur un champ unique ; sinon `findFirst` / `findMany`.
- `Json` : `@default("[]")` dans le schéma, `as unknown as Type` dans le code.
- Les listes d'annonces gardent `_count: { select: { favorites: true } }` (popularité).
- Route ou page qui lit la base ⇒ `export const dynamic = "force-dynamic"`.
- La recherche publique n'affiche que `status: "ACTIVE"`.

## 6. Sécurité et droits

- **Tout contrôle de droit se fait côté serveur**, dans chaque handler d'API et chaque `layout.tsx`. `AdminGuard` / boutons masqués = confort seulement.
- Gardes (`src/lib/adminAuth.ts`) : `isCurrentUserStaff()` (admin + modérateur), `isCurrentUserAdmin()`, `getCurrentRole()`. Réponse `403` en cas d'échec.
- `src/app/admin/layout.tsx` laisse passer le **staff** ; une section réservée aux admins a son `layout.tsx` avec `<AdminOnly>`.
- `ADMIN_EMAILS` reste toujours prioritaire (filet de sécurité).
- Entrées validées avec `zod` via `safeParse` → **400**, jamais 500.
- `/api/cron/sync` n'est protégée que si `CRON_SECRET` est définie.

## 7. Produit et juridique

- **Aucune requête automatique** vers LeBonCoin, SeLoger, PAP, etc. ; aucun contournement d'anti-robot. Sources partenaires légales seulement (voir `src/scrapers/README.md`).
- Jamais de suppression automatique d'une annonce sur son seul âge ni après une seule erreur technique ; toute action automatique laisse une trace restaurable.
- Publicité / liens commerciaux toujours étiquetés (« sponsorisé », « lien partenaire »), sans effet sur le score qualité.
- Rester dans les offres gratuites ; signaler tout service payant ; aucune dépendance sans accord.

## 8. Git

- Messages : français **sans accents**, `Sujet: description courte`, toujours `git commit -m "..."` (jamais d'éditeur).
- `git add` fichier par fichier. `tsconfig.tsbuildinfo` est encore suivi (décision `.gitignore` en attente) : ne pas l'ajouter par défaut.
- Chemins avec crochets (`[id]`) entre guillemets simples en shell.
- Avertissements CRLF/LF : sans importance.

## 9. Communication avec Bernard

- Français, direct, sans introduction, tableaux et **mots-clés en gras**. Expliquer simplement les notions techniques, un pas à la fois.
- Signaler franchement risques et incohérences **avant** d'agir.
- Modifier les fichiers directement (ne jamais demander de coller du code), puis résumer en quelques lignes.
- Terminer une réponse complexe par **2 pistes concrètes** ou la prochaine étape.
