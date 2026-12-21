---
description: Test de fumee HTTP apres deploiement (lecture seule)
argument-hint: "[url] (defaut https://coloc-lyon.vercel.app)"
---

# /smoke — test de fumée après déploiement (A9)

Base : `$ARGUMENTS` si fourni, sinon `https://coloc-lyon.vercel.app`. Requêtes **GET uniquement**, anonymes, aucune écriture.

```bash
BASE="${1:-https://coloc-lyon.vercel.app}"
for p in / /api/listings /aide /mentions-legales /confidentialite /cgu /api/site-content /api/admin/whoami /admin/messages; do
  printf "%-22s %s\n" "$p" "$(curl -s -o /dev/null -w '%{http_code} %{time_total}s' "$BASE$p")"
done
curl -s "$BASE/api/admin/whoami"
curl -s "$BASE/api/listings" | head -c 300
```

## Attendus

| Chemin | Attendu |
|---|---|
| `/`, `/aide`, `/mentions-legales`, `/confidentialite`, `/cgu` | 200 |
| `/api/listings` | 200, JSON avec des annonces |
| `/api/site-content` | 200 |
| `/api/admin/whoami` | 200 et `"role":"USER"`, `isAdmin:false`, `isStaff:false` |
| `/admin/messages` | 200 avec la page « Accès réservé » (jamais de données) |

Ne jamais appeler `/api/cron/sync` ni une route qui écrit. Rapport en tableau ✅ / ❌.
