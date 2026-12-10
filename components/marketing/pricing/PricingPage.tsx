import { MARKETING_LAUNCH_OFFER_SHOWN } from "../../../lib/config";
import { getContent } from "../../../lib/content";
import { FinalCta } from "../FinalCta";
import { QuestionsSection } from "../QuestionsSection";
import { PricingCompare } from "./PricingCompare";
import { PricingHero } from "./PricingHero";
import { PricingOffer } from "./PricingOffer";
import { PricingPaying } from "./PricingPaying";

const text = getContent("marketing/pricing");

/**
 * G4 Pricing, in page order (G4 notes). The nav and footer are the shared ones (S1). One setting,
 * the homepage pill's, decides the whole launch offer: the pills on Monthly and 3-Month, the offer
 * section, and its question (on the page and in the FAQ data). Off, none of it is in the page.
 */
export function PricingPage({ offerLive = MARKETING_LAUNCH_OFFER_SHOWN }: { offerLive?: boolean }) {
  const items = text.questions.items.filter((item) => offerLive || !item.onlyWithOffer);
  return (
    <>
      <PricingHero offerLive={offerLive} />
      <PricingCompare />
      <PricingPaying />
      {offerLive ? <PricingOffer /> : null}
      <QuestionsSection text={{ ...text.questions, items }} />
      <FinalCta text={text.finalCta} />
    </>
  );
}
