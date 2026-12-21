---
description: Mettre a jour HANDOFF.md en fin d'etape (etat, dette, feuille de route)
---

# /maj-handoff — mise à jour du document de reprise (A11)

Fichier : `C:\Users\berna\Downloads\HANDOFF.md` (hors dépôt, ne pas le committer sans accord ; vérifier d'abord que le dépôt GitHub est privé).

1. Recueillir les faits : `git log --oneline -10`, `git status --short`, résultat de `npm run verify` (nombre de tests / fichiers), migrations dans `prisma/migrations/`.
2. Mettre à jour **seulement** :
   - §2 État actuel : fonctionnalités livrées, modèles, fichiers nouveaux (§2.4), nombre de tests (§2.8), travail en cours (§2.9) ;
   - §2.7 Dette technique : rayer ce qui est corrigé, ajouter ce qui a été découvert ;
   - §3 Feuille de route : marquer l'étape terminée, préciser la suivante.
3. Retirer la mention *(à confirmer)* de tout ce qui a été vérifié dans le code.
4. Dater la mise à jour en tête du fichier. **Aucun secret** (ni URL de base, ni clé).
5. Montrer à Bernard un résumé des changements (pas le fichier entier).
