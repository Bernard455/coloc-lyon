/** Mode clair ou sombre. Le choix reste sur l'appareil, rien n'est envoyé au serveur. */
export const THEMES = ["auto", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export const THEME_LABELS: Record<Theme, string> = { auto: "Auto", light: "Clair", dark: "Sombre" };

const STORAGE_KEY = "theme";
const CHANGE_EVENT = "themechange";

/** Toute valeur absente ou inconnue suit le réglage de l'appareil. */
export function parseTheme(value: string | null): Theme {
  return THEMES.find((t) => t === value) ?? "auto";
}

export function readTheme(): Theme {
  try {
    return parseTheme(localStorage.getItem(STORAGE_KEY));
  } catch {
    return "auto"; // stockage bloqué par le navigateur
  }
}

export function saveTheme(theme: Theme): void {
  try {
    if (theme === "auto") localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    return;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/**
 * Exécuté avant le premier affichage, pour éviter un éclair blanc. Suit ensuite
 * l'appareil, les autres onglets et le bouton du menu.
 */
export const THEME_SCRIPT = `(function(){var m=matchMedia("(prefers-color-scheme: dark)");function a(){var t=null;try{t=localStorage.getItem("${STORAGE_KEY}")}catch(e){}document.documentElement.classList.toggle("dark",t==="dark"||(t!=="light"&&m.matches))}a();m.addEventListener("change",a);addEventListener("storage",a);addEventListener("${CHANGE_EVENT}",a)})()`;
