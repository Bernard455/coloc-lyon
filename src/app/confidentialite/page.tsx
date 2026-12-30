import type { Metadata } from "next";
import { LegalLayout } from "@/components/LegalLayout";
import { getSiteContent, formatLegalUpdatedAt } from "@/lib/siteContent";

export const metadata: Metadata = { title: "Politique de confidentialité" };

export const dynamic = "force-dynamic";

export default async function ConfidentialitePage() {
  const { legalUpdatedAt } = await getSiteContent();

  return (
    <LegalLayout title="Politique de confidentialité">
      <p>Dernière mise à jour : {formatLegalUpdatedAt(legalUpdatedAt)}.</p>

      <h2>Données collectées</h2>
      <p>Lorsque tu te connectes avec Google, nous recevons et conservons :</p>
      <ul className="list-disc pl-5">
        <li>ton nom et ton adresse email (fournis par Google)</li>
        <li>ta photo de profil Google, si tu en as une</li>
      </ul>
      <p>En utilisant le site, tu peux aussi créer :</p>
      <ul className="list-disc pl-5">
        <li>des favoris (liés à ton compte, personnels ou partagés dans un groupe)</li>
        <li>des groupes privés et leur liste de membres</li>
        <li>des alertes de recherche (critères de logement, pas de données sensibles)</li>
        <li>des annonces que tu ajoutes manuellement (adresse, prix, contact du propriétaire/agence)</li>
      </ul>

      <h2>Photos des logements</h2>
      <p>
        Quand tu ajoutes un logement ou complètes une annonce, tu peux envoyer des photos. Avant l'envoi, ton
        navigateur les réduit et retire leurs données cachées, comme le lieu de prise de vue ou le modèle du téléphone.
      </p>
      <p>
        Les photos sont enregistrées chez Vercel, notre hébergeur. Elles sont publiques : toute personne qui a
        l'adresse d'une photo peut l'ouvrir, même si l'annonce est réservée à un groupe ou retirée du site.
      </p>
      <p>
        Nous calculons aussi une empreinte de chaque photo, une suite de chiffres et de lettres qui résume l'image.
        Elle sert uniquement à repérer les annonces en double. Elle ne sert pas à reconnaître des personnes.
      </p>
      <p>
        Les photos sont gardées tant que l'annonce existe dans notre base, même si elle n'est plus affichée. Elles
        sont effacées de notre stockage quand tu les retires de ton annonce ou quand l'équipe supprime définitivement
        l'annonce. Des copies temporaires peuvent rester accessibles quelque temps.
      </p>
      <p>
        Si une photo te montre, montre ton logement ou t'appartient, tu peux demander son retrait depuis la page{" "}
        <a href="/contact" className="underline">Contact</a>.
      </p>

      <h2>Signalement d'une annonce</h2>
      <p>
        Tu peux signaler une annonce sans compte. Nous enregistrons le motif, ton commentaire éventuel, la date et une
        empreinte chiffrée de ton adresse IP. L'adresse elle-même n'est pas enregistrée avec le signalement. Cette
        empreinte sert uniquement à limiter les abus et à compter les signalements de personnes différentes, dans notre
        intérêt légitime à protéger le site. Elle est effacée automatiquement après 30 jours environ. Le signalement est
        conservé sans elle. Évite d'indiquer des informations personnelles dans le commentaire.
      </p>

      <h2>Mesure des visites</h2>
      <p>
        Pour savoir si le site est utile, nous comptons les pages vues : combien de fois chaque page et chaque annonce
        sont ouvertes par jour, et d'où viennent les visites (moteur de recherche, réseau social, autre site ou lien
        direct).
      </p>
      <p>
        Nous gardons seulement des totaux par jour. Ils ne contiennent ni ton nom, ni ton compte, ni ton adresse IP, et
        ne permettent pas de te reconnaître ni de suivre ta navigation. Ce comptage n'utilise aucun cookie et aucun
        service extérieur de mesure.
      </p>

      <h2>Utilisation des données</h2>
      <p>
        Ces données servent uniquement au fonctionnement du site : afficher tes favoris, gérer tes groupes, envoyer
        les alertes que tu as configurées. Elles ne sont ni vendues, ni partagées avec des tiers à des fins
        commerciales.
      </p>

      <h2>Conservation</h2>
      <p>
        Tes données sont conservées tant que ton compte existe. Tu peux demander leur suppression à tout moment en
        écrivant à l'adresse indiquée sur la page Contact.
      </p>

      <h2>Hébergement et sécurité</h2>
      <p>
        Les données sont stockées dans une base PostgreSQL gérée par Neon et hébergée en Allemagne, chez Amazon Web
        Services. Les photos sont stockées chez Vercel. L'authentification passe par Google (OAuth) — nous ne stockons jamais ton mot de
        passe Google.
      </p>

      <h2>Cookies</h2>
      <p>
        Ce site utilise un cookie de session technique nécessaire pour te garder connecté après authentification
        Google. Aucun cookie publicitaire ou de tracking tiers n'est utilisé à ce jour.
      </p>
      <p>
        Si tu choisis l'affichage clair ou sombre, ce choix est gardé dans ton navigateur. Il n'est pas envoyé à nos
        serveurs.
      </p>

      <h2>Tes droits</h2>
      <p>
        Conformément au RGPD, tu peux demander l'accès, la rectification ou la suppression de tes données en
        écrivant à l'adresse indiquée sur la page Contact.
      </p>
    </LegalLayout>
  );
}