/** Mise en page commune des pages de l'équipe : titre, action principale et contenu. */
export function AdminPage({ title, intro, action, narrow = false, children }: {
  title: string;
  intro?: React.ReactNode;
  action?: React.ReactNode;
  /** Largeur réduite pour les formulaires. */
  narrow?: boolean;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6 sm:pt-10">
      <div className={narrow ? "max-w-3xl" : ""}>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <h1 className="title-display text-balance break-words text-3xl leading-[1.08] sm:text-[42px]">{title}</h1>
          {action}
        </div>
        {intro && <p className="mb-6 max-w-[66ch] text-ink-muted">{intro}</p>}
        {children}
      </div>
    </main>
  );
}

/** Champ de saisie des pages de l'équipe. */
export const ADMIN_FIELD = "mt-1 block min-h-[48px] w-full rounded-xl border-2 border-brand-200 bg-surface px-3 py-2 text-base font-normal";

/** Choix entre deux vues, par exemple « À traiter » et « Traités ». */
export function ViewSwitch<T extends string>({ value, options, onChange, label }: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-full bg-brand-50 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-[44px] rounded-full px-5 font-semibold transition ${value === o.value ? "bg-brand-500 text-white" : "hover:bg-brand-200"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
