/** Détection des annonces suspectes, par des règles simples et explicables. */
export interface SuspicionInput {
  totalRentEuros: number;
  marketMedianRentEuros: number | null;
  photosCount: number;
  descriptionLength: number;
  hasPhone: boolean;
  hasEmail: boolean;
  requestsUpfrontPaymentKeywords: boolean; // détecté via analyse de texte de la description
}

/**
 * Heuristiques de détection d'annonces suspectes (arnaques classiques :
 * prix anormalement bas, aucun moyen de contact vérifiable, demande de
 * paiement avant visite, etc.). Ne remplace pas une vérification humaine.
 */
export function detectSuspicious(input: SuspicionInput): { isSuspicious: boolean; reasons: string[] } {
  const reasons: string[] = [];

  if (input.marketMedianRentEuros && input.totalRentEuros < input.marketMedianRentEuros * 0.5) {
    reasons.push("Prix anormalement bas par rapport au marché local (>50% sous la médiane)");
  }
  if (!input.hasPhone && !input.hasEmail) {
    reasons.push("Aucun moyen de contact direct vérifiable");
  }
  if (input.photosCount === 0) {
    reasons.push("Absence totale de photos");
  }
  if (input.requestsUpfrontPaymentKeywords) {
    reasons.push("La description mentionne un paiement ou virement avant visite — signal classique d'arnaque locative");
  }
  if (input.descriptionLength < 30) {
    reasons.push("Description quasi inexistante");
  }

  return { isSuspicious: reasons.length >= 2, reasons };
}
