/** Maison de l'accueil : une fenêtre allumée par colocataire (8 au maximum). */
const WINDOWS = [
  { x: 142, y: 146 },
  { x: 232, y: 146 },
  { x: 322, y: 146 },
  { x: 142, y: 238 },
  { x: 322, y: 238 }
];
const ATTIC = [
  { cx: 260, cy: 78, r: 20 },
  { cx: 206, cy: 95, r: 12 },
  { cx: 314, cy: 95, r: 12 }
];

export function HouseIllustration({ people, className = "" }: { people: number; className?: string }) {
  const light = (index: number) => `transition-colors duration-500 ${index < people ? "fill-accent" : "fill-brand-300"}`;

  return (
    <svg
      role="img"
      aria-label={people === 1 ? "Une maison avec une fenêtre allumée" : `Une maison avec ${people} fenêtres allumées, une par colocataire`}
      viewBox="0 0 520 424"
      className={`overflow-visible ${className}`}
    >
      <circle cx="260" cy="180" r="220" className="origin-[260px_180px] fill-brand-400/40 transition-transform duration-500" style={{ transform: `scale(${0.6 + people * 0.05})` }} />
      <path d="M0 330V190h96v140zM424 330V170h96v160z" className="fill-brand-600" />
      <path d="M0 190l48-34 48 34zM424 170l48-34 48 34z" className="fill-ink" />
      <path d="M26 218h18v26H26zM54 218h18v26H54zM448 200h18v26h-18zM478 200h18v26h-18z" className="fill-ink" />
      <path d="M348 26h26v60h-26z" className="fill-ink" />
      <path d="M88 118L260 14l172 104z" className="fill-ink" />
      <path d="M112 118h296v212H112z" className="fill-brand-50" />
      {WINDOWS.map((w, i) => (
        <rect key={i} x={w.x} y={w.y} width="56" height="66" rx="4" className={light(i)} />
      ))}
      {ATTIC.map((w, i) => (
        <circle key={i} cx={w.cx} cy={w.cy} r={w.r} className={light(WINDOWS.length + i)} />
      ))}
      <path d="M232 330v-92h56v92z" className="fill-brand-500" />
      <circle cx="277" cy="286" r="4" className="fill-white" />
      <path d="M0 330h520v94H0z" className="fill-ink" />
    </svg>
  );
}
