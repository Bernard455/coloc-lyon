/**
 * Nom d'une annonce : la personne recopie celui du site d'origine, on le
 * nettoie (référence, téléphone, nom du site, majuscules) et on refuse ce qui
 * ne décrit pas un logement. Logique pure.
 */
import { BIG_CITIES } from "@/lib/citySearch";
import type { PropertyType } from "@/types/listing";

export const MIN_TITLE_LENGTH = 10;

const PHONE = /(?:\+33\s?|0)[1-9](?:[\s.-]?\d{2}){4}/g;
const REFERENCE = /[([]?\s*(?<![a-zà-ÿ])(?:r[ée]f(?:[ée]rence)?s?|annonce\s+n°)(?![a-zà-ÿ])\.?\s*(?:n°|:|-)*\s*[\w/-]*\d[\w/-]*\s*[)\]]?/gi;
const SITE_NAME = /\s+[-|–•]\s*(?:leboncoin|le bon coin|seloger|se loger|bien['’ ]?ici|pap(?:\.fr)?|studapart|la carte des colocs|locservice|jinka|logic[- ]immo)(?![a-z]).*$/i;
/** Textes de boutons et de menus, pris par erreur en copiant toute la page. */
const PAGE_TEXT = /^(?:accueil|menu|connexion|se connecter|s'inscrire|mon compte|d[ée]poser (?:une|mon) annonce|recherch(?:e|er)|mes recherches|retour|favoris|messages?|annonces? similaires?|voir (?:plus|les|toutes?|la|le)|photos?|partager|contacter|publicit[ée]|cookies?|description|crit[èe]res|publi[ée]e? (?:le|il)|aller au contenu|passer)(?![a-zà-ÿ])/i;

function fixCase(text: string): string {
  const letters = text.replace(/[^A-Za-zÀ-ÿ]/g, "");
  const upper = letters.replace(/[^A-ZÀ-Ý]/g, "").length;
  if (letters.length < 6 || upper / letters.length < 0.7) return text;
  let result = text.toLowerCase().replace(/(?<![a-zà-ÿ\d])[tf]\d(?!\d)/g, (m) => m.toUpperCase());
  for (const city of BIG_CITIES) {
    result = result.replace(new RegExp(`(?<![a-zà-ÿ])${city.toLowerCase()}(?![a-zà-ÿ])`, "g"), city);
  }
  return result.replace(/[a-zà-ÿ]/, (c) => c.toUpperCase());
}

export function cleanTitle(raw: string): string {
  const text = raw
    .replace(/https?:\/\/\S+/g, " ")
    .replace(PHONE, " ")
    .replace(SITE_NAME, "")
    .replace(REFERENCE, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s.,:;|•–-]+|[\s.,:;|•–-]+$/g, "");
  return fixCase(text);
}

/** Pourquoi ce nom ne convient pas, ou null s'il est bon. */
export function titleProblem(raw: string): string | null {
  const title = cleanTitle(raw);
  if (raw.trim() && !title) return "C'est une référence, pas le nom du logement. Écris par exemple « Appartement meublé 3 chambres à Lyon ».";
  if (PAGE_TEXT.test(title)) return "Ce texte vient du menu du site, pas de l'annonce. Recopie le grand titre du logement.";
  const words = title.match(/[A-Za-zÀ-ÿ]{3,}/g) ?? [];
  const known = /(?<![A-Za-z\d])(?:[TF]\d|studio|appart|maison|chambre|coloc)/i.test(title);
  if (title.length < MIN_TITLE_LENGTH || words.length < (known ? 1 : 2)) {
    return "Ce nom est trop court pour comprendre. Écris par exemple « Appartement meublé 3 chambres à Lyon ».";
  }
  return null;
}

const TYPE_NAMES: Record<PropertyType, string> = {
  APARTMENT: "Appartement",
  HOUSE: "Maison",
  EXISTING_ROOMMATE_SHARE: "Colocation",
  SINGLE_ROOM: "Chambre"
};

export function typeName(type: PropertyType | undefined): string {
  return type ? TYPE_NAMES[type] : "Logement";
}
