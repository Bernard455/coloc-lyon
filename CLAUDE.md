# CLAUDE.md — Comparo (dépôt coloc-lyon)

Contexte complet, feuille de route et décisions : `HANDOFF.md` (hors dépôt : `C:\Users\berna\Downloads\HANDOFF.md`). Le **code est la source de vérité**.

Comparo = comparateur de logements en colocation pour **groupes** (Lyon puis toute la France). Next.js 15.5.31 (React 19) App Router + TypeScript, Prisma 5 / PostgreSQL Neon, Auth.js (Google, sessions en base), Tailwind, Leaflet, zod, Resend (HTTP direct), Vitest. Hébergement Vercel **Hobby** (`main` = production, déploiement automatique). Développeur : Bernard, débutant, Windows + Git Bash.

## 1. Règles absolues (base, secrets, Git)

- **Depuis le 2026-12-21, `DATABASE_URL` du `.env` local pointe vers la branche Neon « dev »** (serveur `ep-misty-credit-agi98mqz`, connexion directe sans `-pooler`). C'est la **seule base autorisée** pour les migrations et écritures de développement. Donc :
  - avant toute commande Prisma qui touche la base : lancer `npx prisma migrate status` et vérifier que le serveur affiché contient `ep-misty-credit-agi98mqz` ; **sinon, s'arrêter et prévenir Bernard**. Ne jamais afficher les identifiants ni lire `.env` ;
  - appliquer une migration avec `npx prisma migrate deploy` (jamais de reset) après génération du SQL par `prisma migrate diff` et accord de Bernard ;
  - migrations, `db:seed`, `ingest`, Prisma Studio en écriture : **accord explicite de Bernard dans le chat**.
- **Production** : toute migration y est appliquée **séparément**, avec accord explicite de Bernard au moment du déploiement, et **avant** de pousser le code qui utilise les nouveaux champs. Serveur de production : `ep-late-flower-aglfvmxg` (Bernard y lance lui-même les commandes). Migrations en attente pour la production : **`20261230120000_add_daily_view_counts`** (compteur de visites, appliquée sur dev le 2026-12-30). **Ne jamais pousser `main` avec une migration non appliquée en production** : le client Prisma lit toutes les colonnes de `Listing`, donc les pages d'annonces planteraient (colonnes absentes).
- **Interdits** : `prisma migrate reset`, `prisma db push` (toute forme), `DROP`, suppression en masse, `git push --force`. Si `prisma migrate dev` signale un « drift » et propose un reset → **refuser et prévenir**.
- Ne jamais lire, afficher, copier ni committer `.env` / `.env.*` (seul `.env.example` est suivi). Aucune valeur secrète dans un fichier, une réponse ou un commit.
- **Demander validation avant** : migration de schéma, nouvelle dépendance, suppression de données, `git push`, décision d'architecture.
- Une sauvegarde existe : dossier `..\coloc-lyon-SAUVEGARDE-2026-12-21` + tag Git `sauvegarde-avant-claude-2026-12-21`.

## 1 bis. Mode autonome encadré

**À relire au début de chaque session : HANDOFF.md §5.10 « Points d'arrêt obligatoires ».** En résumé : autonomie pour le local réversible (code, tests, `prisma generate`, `migrate status`, commits locaux sur la branche de travail) ; **arrêt obligatoire** avant tout `git push` ou fusion vers `main`, écriture en base ou commande visant la production, SQL destructif, accès aux secrets, migration de schéma (montrer le diff), nouvelle dépendance, choix produit non tranché (2 options), fin d'un lot visible (checklist de test local / en ligne), blocage après 3 essais, refonte visuelle, domaine / cookies / pubs / fiscalité. Format d'arrêt : **Fait** · **Vérifié** · **Ce que j'attends de toi** · **Risque si je me trompe**.

## 2. Vérification (obligatoire)

| Quand | Commande |
|---|---|
| Après chaque modification de code | `npm run verify` (= `tsc --noEmit && vitest run`) |
| Avant une livraison importante | `npm run build` en plus |

- Vitest **ne compile pas les composants** : un `.tsx` cassé passe les tests → `tsc` est indispensable.
- Le message « network down » du test email est **volontaire**.
- État de référence au 2026-12-30 : tsc propre, **284 tests / 40 fichiers** verts.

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
- **Design system** (`tailwind.config.ts`, `globals.css`) : `brand` (teal), `accent` (orange, toujours avec du texte `ink`, jamais blanc), `ink`, `brand-50` (fond doux), `page` (fond du site), `surface` (cartes, champs, menus) ; **mode sombre** : ces couleurs changent seules (variables dans `globals.css`), donc écrire `bg-surface` et jamais `bg-white`, sans `dark:` (choix de la personne : `src/lib/theme.ts`) ; classes `btn-accent`, `btn-outline`, `chip`, `title-display`. Pas de couleur en dur, pas d'emoji dans les pages refaites.
- Photos : règles dans `src/lib/listingPhotos.ts`, envoi avec `saveWithPhotos()` (`src/lib/photoStorage.ts`, Vercel Blob). Jamais de `put` / `del` ailleurs.
- Loyer par personne : toujours `personalRentEuros()` de `src/lib/groupRent.ts` (une chambre ne se divise pas, une colocation formée se divise par ses chambres, un logement entier par le groupe). `groupSize` 1 = recherche « Seul(e) ». Villes : `src/lib/citySearch.ts`. Comparaison (4 logements au maximum) : `src/lib/comparison.ts`. Transports proches : `src/lib/transit.ts`, listes officielles par réseau dans `src/data/transit/`, gares de toute la France dans `gares.json` (`scripts/transit-sncf.mjs`), bus d'Île-de-France dans `ile-de-france-bus.json` (`scripts/transit-idf-bus.mjs`) (côté serveur seulement, via `transitAreas.ts`).
- Recherche sans résultat : l'API renvoie `others`, les logements les plus proches (`src/lib/otherListings.ts`), affichés à la place des résultats.
- Argent **en centimes** en base, **en euros** dans les DTO. Équipements **tri-état** (`true` / `false` / `null` = inconnu ; les filtres ne gardent que `true`).
- Modifications **incrémentales** : ne pas réécrire ce qui marche. Une migration `snake_case` par fonctionnalité.
- Next.js 15 : `params`, `searchParams`, `cookies()` et `headers()` sont des promesses (`await`, ou `use()` dans un composant client).
- `"use client"` seulement si nécessaire ; une page qui lit la base sans interactivité est un composant serveur.
- **Trois endroits construisent un DTO d'annonce** : `src/lib/listingDTO.ts`, `toDTO` dans `src/app/api/listings/route.ts`, `src/app/listing/[id]/page.tsx` (Prisma direct). Les modifier ensemble.

## 5. Prisma

- `findUnique` seulement sur un champ unique ; sinon `findFirst` / `findMany`.
- `Json` : `@default("[]")` dans le schéma, `as unknown as Type` dans le code.
- Les listes d'annonces gardent `_count: { select: { favorites: true } }` (popularité).
- Route ou page qui lit la base ⇒ `export const dynamic = "force-dynamic"`.
- Toute liste publique filtre avec `publicListingWhere()` (`src/lib/listingVisibility.ts` : en ligne ET `publicAt` passé). Une annonce peut être réservée à un groupe : accès par `listingPageAccess()`, jamais par le seul statut.
- **Un logement = une seule annonce publique** : règles dans `src/lib/listingDuplicates.ts`, appliquées par `createListing` / `publishListing`. Empreinte des photos (`src/lib/photoHash.ts`) gardée dans le nom du fichier. Titre : `src/lib/listingTitle.ts`.
- Remplissage appris par site : `src/lib/siteLearning.ts`, bilans dans `ListingEvent.metadata.reading` (jamais le texte copié).

## 6. Sécurité et droits

- **Tout contrôle de droit se fait côté serveur**, dans chaque handler d'API et chaque `layout.tsx`. `AdminGuard` / boutons masqués = confort seulement.
- Gardes (`src/lib/adminAuth.ts`) : `isCurrentUserStaff()` (admin + modérateur), `isCurrentUserAdmin()`, `getCurrentRole()`. Réponse `403` en cas d'échec.
- `src/app/admin/layout.tsx` laisse passer le **staff** ; une section réservée aux admins a son `layout.tsx` avec `<AdminOnly>`.
- Pages de l'équipe : mise en page `AdminPage`, menu commun `AdminNav`, accueil `/admin` = file « À traiter » (`src/lib/adminTodo.ts`). Une **page serveur** admin qui lit la base vérifie elle-même les droits : le layout seul ne protège pas ses données.
- `ADMIN_EMAILS` reste toujours prioritaire (filet de sécurité).
- Entrées validées avec `zod` via `safeParse` → **400**, jamais 500.
- `/api/cron/sync` n'est protégée que si `CRON_SECRET` est définie.
- Limites contre les robots : `src/lib/rateLimit.ts` (mémoire) et `src/lib/contactForm.ts` (base). JSON dans une balise `<script>` : toujours `jsonForScript()`. En-têtes de sécurité et `PHOTO_HOST` (seul hôte optimisé) : `next.config.js`.

## 7. Produit et juridique

- **Aucune requête automatique** vers LeBonCoin, SeLoger, PAP, etc. ; aucun contournement d'anti-robot. Sources partenaires légales seulement (voir `src/scrapers/README.md`).
- Jamais de suppression automatique d'une annonce sur son seul âge ni après une seule erreur technique ; toute action automatique laisse une trace restaurable.
- Publicité / liens commerciaux toujours étiquetés (« sponsorisé », « lien partenaire »), sans effet sur l'ordre des résultats. Le score qualité a été retiré (décision de Bernard) : montrer des faits, garder l'alerte « Annonce à vérifier ».
- Visites : `src/lib/pageViews.ts`, `/api/views`, page `/admin/visites` (admins). **Seulement des totaux par jour** : ne jamais y ajouter de donnée sur la personne (IP, compte, cookie), la page Confidentialité le promet.
- Emplacements publicitaires : `AdSlot` + `src/lib/adSlots.ts`, **éteints** (`ADS_ENABLED = false`, vérifié par un test). Ne jamais les allumer ni en ajouter sans accord explicite de Bernard.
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
