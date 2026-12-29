/** Lien vers l'annonce sur le site d'où elle vient, toujours dans un nouvel onglet. */
export function OriginalListingLink({ sourceUrl, title, className, children }: { sourceUrl: string; title: string; className: string; children: React.ReactNode }) {
  return (
    <a
      href={sourceUrl}
      target="_blank"
      rel="noopener noreferrer nofollow"
      aria-label={`Voir l'annonce originale (nouvel onglet) : ${title}`}
      className={className}
    >
      {children}
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[1.1em] w-[1.1em] shrink-0 fill-none stroke-current" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
      </svg>
    </a>
  );
}
