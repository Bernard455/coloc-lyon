// Adresse publique de notre stockage de photos (Vercel Blob). À changer si le stockage est recréé.
const PHOTO_HOST = "fvhjex2q0xfsmon7.public.blob.vercel-storage.com";

const securityHeaders = [
  // Personne ne peut afficher le site dans un cadre pour piéger un clic ; pas de contenu actif externe.
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self' https://accounts.google.com"
  },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" }
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  env: { PHOTO_HOST },
  images: {
    // Seulement nos photos : l'optimiseur ne doit pas traiter une image choisie par un inconnu.
    remotePatterns: [{ protocol: "https", hostname: PHOTO_HOST, pathname: "/annonces/**" }]
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  }
};

module.exports = nextConfig;
