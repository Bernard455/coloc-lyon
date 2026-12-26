/** Maison des favoris : un grand cœur allumé à la place des fenêtres. Décorative. */
export function HeartHouseIllustration({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 520 424" className={`overflow-visible ${className}`}>
      <circle cx="260" cy="180" r="210" className="fill-brand-400/40" />
      <path d="M0 330V190h96v140zM424 330V170h96v160z" className="fill-brand-600" />
      <path d="M0 190l48-34 48 34zM424 170l48-34 48 34z" className="fill-ink" />
      <path d="M26 218h18v26H26zM54 218h18v26H54zM448 200h18v26h-18zM478 200h18v26h-18z" className="fill-ink" />
      <path d="M348 26h26v60h-26z" className="fill-ink" />
      <path d="M88 118L260 14l172 104z" className="fill-ink" />
      <path d="M112 118h296v212H112z" className="fill-brand-50" />
      <path d="M260 306S158 247 158 184a54 54 0 0 1 102-26 54 54 0 0 1 102 26c0 63-102 122-102 122z" className="origin-[260px_230px] fill-accent motion-safe:animate-pop" />
      <path d="M0 330h520v94H0z" className="fill-ink" />
    </svg>
  );
}
