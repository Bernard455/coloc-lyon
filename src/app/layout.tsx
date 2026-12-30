import type { Metadata } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import "./globals.css";
import { PageViewCounter } from "@/components/PageViewCounter";
import { Providers } from "@/components/Providers";
import { Footer } from "@/components/Footer";
import { THEME_SCRIPT } from "@/lib/theme";

// Polices copiées sur notre serveur à la construction du site : les visiteurs
// n'envoient aucune requête à Google.
const displayFont = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display", display: "swap" });
const bodyFont = Figtree({ subsets: ["latin"], variable: "--font-body", display: "swap" });

export const metadata: Metadata = {
  title: {
    default: "Comparo — Comparateur de logements en colocation",
    template: "%s | Comparo"
  },
  description:
    "Compare, filtre et partage les logements que tu trouves pour ton groupe ou pour toi : colocations, chambres, appartements et maisons.",
  metadataBase: new URL("https://coloc-lyon.vercel.app"),
  openGraph: {
    title: "Comparo — Comparateur de logements en colocation",
    description: "Compare et partage les logements trouvés pour ton groupe.",
    locale: "fr_FR",
    type: "website"
  },
  robots: { index: true, follow: true }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // Le script ajoute la classe « dark » avant l'affichage : React ne doit pas s'en étonner.
    <html lang="fr" className={`${displayFont.variable} ${bodyFont.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-page font-sans text-ink antialiased ">
        <PageViewCounter />
        <Providers>
          {children}
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
