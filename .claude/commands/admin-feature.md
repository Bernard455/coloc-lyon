---
description: Nouvelle page admin + route API protegee cote serveur
argument-hint: description de la fonctionnalite (staff ou admin)
---

# /admin-feature — page admin + route API protégée (A4)

Fonctionnalité : $ARGUMENTS

## 1. Décider le niveau de droit (le dire avant de coder)
- **Staff** (admin + modérateur) : garde `isCurrentUserStaff()`.
- **Admin seul** : garde `isCurrentUserAdmin()` + `layout.tsx` avec `<AdminOnly>`.
- Se référer à la matrice des droits du HANDOFF (§3) en cas de doute ; demander à Bernard si ambigu.

## 2. Logique pure d'abord
Règles métier (calculs, validations, transitions) dans `src/lib/<nom>.ts` + `src/lib/<nom>.test.ts` (voir `/lib-with-tests`).

## 3. Route API `src/app/api/admin/<nom>/route.ts`
```ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { isCurrentUserStaff } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ /* ... */ });

export async function POST(req: NextRequest) {
  if (!(await isCurrentUserStaff())) {
    return NextResponse.json({ error: "Accès réservé à l'équipe" }, { status: 403 });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Données invalides", details: parsed.error.flatten() }, { status: 400 });
  }
  // ... prisma
}
```
- **Une garde dans chaque handler exporté**, avant toute requête Prisma.
- `safeParse` → 400, jamais `parse` (500).

## 4. Page `src/app/admin/<nom>/page.tsx`
- Composant serveur si lecture seule ; sinon `"use client"` + `fetch` vers la route API.
- Si admin seul : `src/app/admin/<nom>/layout.tsx` → `<AdminOnly>{children}</AdminOnly>`.
- Ne **pas** dupliquer la garde du `src/app/admin/layout.tsx` (staff) ; ne jamais protéger trop haut (les modérateurs seraient bloqués).
- Classes maison : `card`, `btn-primary`, `btn-secondary`, `badge*`, `dark:`.

## 5. Fin
`npm run verify`, puis `/audit-droits` sur la nouvelle route. Résumer les fichiers créés.
