import { afterEach, describe, expect, it, vi } from "vitest";
import { parseTheme, readTheme, saveTheme, THEME_SCRIPT } from "./theme";

function browser(deviceDark: boolean, stored: string | null, blocked = false) {
  let value = stored;
  let isDark = false;
  const listeners: Record<string, () => void> = {};
  const guard = () => { if (blocked) throw new Error("bloqué"); };
  const listen = (name: string, fn: () => void) => { listeners[name] = fn; };
  const media = { matches: deviceDark, addEventListener: listen };
  vi.stubGlobal("localStorage", {
    getItem: () => { guard(); return value; },
    setItem: (_: string, v: string) => { guard(); value = v; },
    removeItem: () => { guard(); value = null; }
  });
  vi.stubGlobal("matchMedia", () => media);
  vi.stubGlobal("addEventListener", listen);
  vi.stubGlobal("window", { dispatchEvent: (e: Event) => listeners[e.type]?.() });
  vi.stubGlobal("document", { documentElement: { classList: { toggle: (_: string, on: boolean) => { isDark = on; } } } });
  new Function(THEME_SCRIPT)();
  return { dark: () => isDark, device: (on: boolean) => { media.matches = on; listeners.change(); } };
}

afterEach(() => vi.unstubAllGlobals());

describe("mode sombre", () => {
  it("suit l'appareil sans choix enregistré, même s'il change", () => {
    const page = browser(true, null);
    expect(page.dark()).toBe(true);
    page.device(false);
    expect(page.dark()).toBe(false);
  });

  it("garde le choix de la personne avant celui de l'appareil", () => {
    expect(browser(true, "light").dark()).toBe(false);
    expect(browser(false, "dark").dark()).toBe(true);
  });

  it("applique tout de suite un nouveau choix, puis revient à l'appareil", () => {
    const page = browser(false, null);
    saveTheme("dark");
    expect([page.dark(), readTheme()]).toEqual([true, "dark"]);
    saveTheme("auto");
    expect([page.dark(), readTheme()]).toEqual([false, "auto"]);
  });

  it("fonctionne si le navigateur bloque le stockage", () => {
    expect(browser(true, null, true).dark()).toBe(true);
    expect(readTheme()).toBe("auto");
    expect(() => saveTheme("dark")).not.toThrow();
  });

  it("ignore une valeur inconnue", () => {
    expect(parseTheme("bleu")).toBe("auto");
  });
});
