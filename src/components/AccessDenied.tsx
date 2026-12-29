import Link from "next/link";

/** Page affichée à la place d'une page dont l'accès est refusé. */
export function AccessDenied({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-lg px-4 py-20 text-center">
      <h1 className="title-display text-3xl">{title}</h1>
      <p className="mb-7 mt-3 text-lg text-ink-muted">{children}</p>
      <Link href="/" className="btn-outline">Retour à l'accueil</Link>
    </main>
  );
}
