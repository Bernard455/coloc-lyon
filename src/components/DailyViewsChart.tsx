import type { DayTotal } from "@/lib/pageViews";

const date = (day: string, options: Intl.DateTimeFormatOptions) => new Date(`${day}T00:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC", ...options });
const count = (n: number) => `${n.toLocaleString("fr-FR")} page${n > 1 ? "s" : ""} vue${n > 1 ? "s" : ""}`;

/** Une barre par jour ; le détail apparaît au survol, au clavier, et dans le tableau en dessous. */
export function DailyViewsChart({ days }: { days: DayTotal[] }) {
  const max = Math.max(1, ...days.map((d) => d.count));
  const last = days.length - 1;

  return (
    <figure>
      <p aria-hidden className="text-sm text-ink-muted">{max.toLocaleString("fr-FR")}</p>
      <ul className="flex h-44 items-end gap-0.5 border-b border-t border-brand-200" aria-label="Pages vues par jour">
        {days.map((d, i) => (
          <li key={d.day} tabIndex={0} aria-label={`${date(d.day, { day: "numeric", month: "long" })} : ${count(d.count)}`} className="group relative flex h-full flex-1 items-end">
            <span
              style={{ height: `${(d.count / max) * 100}%` }}
              className={`mx-auto block w-full max-w-6 rounded-t bg-brand-500 group-hover:bg-accent group-focus-visible:bg-accent ${d.count > 0 ? "min-h-0.5" : ""}`}
            />
            <span
              aria-hidden
              className={`pointer-events-none absolute bottom-full z-10 mb-1 hidden whitespace-nowrap rounded-lg border border-brand-200 bg-surface px-3 py-1.5 text-sm shadow-lg group-hover:block group-focus-visible:block ${i > last / 2 ? "right-0" : "left-0"}`}
            >
              <strong>{count(d.count)}</strong>, {date(d.day, { weekday: "short", day: "numeric", month: "short" })}
            </span>
          </li>
        ))}
      </ul>
      <div aria-hidden className="mt-1.5 flex justify-between text-sm text-ink-muted">
        {[0, Math.floor(last / 2), last].map((i) => <span key={i}>{date(days[i].day, { day: "numeric", month: "short" })}</span>)}
      </div>
      <details className="mt-3">
        <summary className="inline-flex min-h-[44px] cursor-pointer items-center font-semibold text-brand-600 underline underline-offset-4">Voir les chiffres</summary>
        <table className="w-full max-w-sm">
          <thead><tr className="text-left"><th className="py-1.5">Jour</th><th className="py-1.5 text-right">Pages vues</th></tr></thead>
          <tbody>
            {days.slice().reverse().map((d) => (
              <tr key={d.day} className="border-t border-brand-200">
                <td className="py-1.5">{date(d.day, { weekday: "long", day: "numeric", month: "long" })}</td>
                <td className="py-1.5 text-right tabular-nums">{d.count.toLocaleString("fr-FR")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
