import type { Config } from "tailwindcss";

/** Couleur définie dans globals.css, différente en clair et en sombre. */
const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;
const link = token("link");

const config: Config = {
  darkMode: "class",
  content: [
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        // Teal, couleur principale. Le 500 porte du texte blanc (contraste 5,5:1).
        brand: {
          50: token("brand-50"),
          100: token("brand-100"),
          200: token("brand-200"),
          300: "#a9cbc6",
          400: "#1a8d83",
          500: "#0f766e",
          600: "#0b5f58",
          700: "#094d48",
          800: "#0c3e3a",
          900: "#12312e"
        },
        // Orange d'accent : toujours avec du texte "ink", jamais blanc (2,8:1).
        accent: {
          DEFAULT: "#f97316",
          hover: "#fb8a3c"
        },
        ink: {
          DEFAULT: "#12312e",
          muted: "#4b6562"
        },
        // Fond de la page, et fond des cartes, champs et menus posés dessus.
        page: token("page"),
        surface: token("surface")
      },
      // Textes et traits : clairs en mode sombre. Les fonds et les dessins gardent les couleurs ci-dessus.
      textColor: {
        ink: { DEFAULT: token("ink"), muted: token("ink-muted") },
        brand: { 500: link, 600: link },
        red: { 600: token("danger"), 700: token("danger") },
        "on-accent": "#12312e"
      },
      stroke: { ink: token("ink"), brand: { 500: link } },
      accentColor: { brand: { 500: link } },
      fill: { brand: { 50: "#eaf5f3" } }, // murs des maisons dessinées, clairs dans les deux modes
      borderColor: { DEFAULT: token("brand-200"), ink: token("ink"), brand: { 500: link } },
      // Panneaux foncés, toujours avec du texte blanc.
      backgroundColor: { ink: token("deep") },
      borderRadius: {
        xl2: "1.5rem"
      },
      fontFamily: {
        sans: ["var(--font-body)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "system-ui", "sans-serif"]
      },
      boxShadow: {
        card: "0 1px 2px rgba(16,24,40,0.06), 0 1px 3px rgba(16,24,40,0.10)",
        cardHover: "0 4px 12px rgba(16,24,40,0.12), 0 2px 4px rgba(16,24,40,0.08)",
        search: "0 16px 40px -16px rgba(18,49,46,0.4)"
      },
      keyframes: {
        rise: { from: { opacity: "0", transform: "translateY(16px)" } },
        pop: { "0%": { transform: "scale(0.6)" }, "55%": { transform: "scale(1.25)" }, "100%": { transform: "scale(1)" } },
        fadeIn: { from: { opacity: "0", transform: "translateY(4px)" }, to: { opacity: "1", transform: "translateY(0)" } }
      },
      animation: {
        fadeIn: "fadeIn 0.25s ease-out",
        rise: "rise 0.45s ease-out both",
        pop: "pop 0.4s ease-out"
      }
    }
  },
  plugins: []
};

export default config;
