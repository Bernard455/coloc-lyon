import type { Metadata } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { Footer } from "@/components/Footer";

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
    "Compare, filtre et partage les logements que tu trouves pour ton groupe — colocations, appartements et maisons, avec score qualité automatique.",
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
    <html lang="fr" className={`${displayFont.variable} ${bodyFont.variable}`}>
      <body className="min-h-screen bg-white font-sans text-ink antialiased dark:bg-surface-dark dark:text-gray-100">
        <Providers>
          {children}
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
