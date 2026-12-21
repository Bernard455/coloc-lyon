---
description: Commit puis push (apres accord explicite de Bernard) d'une etape terminee
argument-hint: "Sujet: description courte"
---

# /livrer — commit et push d'une étape (A2)

Rappel : `main` = production (Vercel déploie automatiquement à chaque push).

## Étapes

1. **Contrôle** : exécuter `npm run verify`. Si échec → arrêter, afficher les erreurs, ne rien committer.
2. **État** : `git status --short` et `git diff --stat`. Présenter la liste des fichiers modifiés.
3. **Sécurité des secrets** (bloquant) :
   - `git ls-files | grep -E '(^|/)\.env($|\.)' | grep -v '\.env\.example$'` doit être vide.
   - Aucun fichier `.env`, `.env.local`, `.env.*` (hors `.env.example`) dans les fichiers à ajouter.
   - Ne jamais afficher le contenu d'un `.env`.
   - Si un secret apparaît dans le diff (clé API, mot de passe, URL Postgres avec identifiants) → arrêter et prévenir.
4. **Ajout ciblé** : `git add` fichier par fichier (pas de `git add -A` aveugle). Ne pas ajouter `tsconfig.tsbuildinfo` sauf si Bernard l'a décidé.
5. **Message** :
   - Utiliser $ARGUMENTS s'il est fourni, sinon proposer un message.
   - Format `Sujet: description courte`, **en français, sans accents**, sans guillemets parasites (pas de `-m "message"` dans le texte).
   - Toujours `git commit -m "..."` (jamais d'éditeur interactif), suivi de la ligne d'attribution Co-Authored-By.
6. **Push** : **demander l'accord explicite de Bernard** (« Je pousse sur main → déploiement en production ? »). Sans « oui » clair : s'arrêter après le commit.
   - Jamais `git push --force`.
   - Après le push : rappeler de vérifier le déploiement Vercel et proposer `/smoke` si elle existe.

## Rapport

Tableau : hash du commit, message, fichiers, statut du push (poussé / en attente d'accord).
