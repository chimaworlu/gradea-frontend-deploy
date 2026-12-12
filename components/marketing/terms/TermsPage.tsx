import { MARKETING_LAUNCH_OFFER_SHOWN } from "../../../lib/config";
import { getContent } from "../../../lib/content";
import { LegalPage } from "../legal/LegalPage";

/**
 * G6 Terms: the same reading page as Privacy (G6 notes). Nine sections from the notes' exact copy
 * and the changes decided 12 Dec. The launch offer line in Plans and payments shows only while the
 * offer is on, behind the same setting as the Pricing page's offer.
 */
export function TermsPage({ offerLive = MARKETING_LAUNCH_OFFER_SHOWN }: { offerLive?: boolean }) {
  return <LegalPage text={getContent("marketing/terms")} offerLive={offerLive} />;
}
