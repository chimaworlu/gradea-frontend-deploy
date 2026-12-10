import { PricingPage } from "../../../components/marketing/pricing/PricingPage";
import { getContent } from "../../../lib/content";
import { MARKETING_PATHS } from "../../../lib/marketing/links";
import { marketingMetadata } from "../../../lib/marketing/metadata";

// G4 Pricing page (PRD Section 24).
export const metadata = marketingMetadata(
  MARKETING_PATHS.pricing,
  getContent("marketing/pricing").meta,
);

export default function Page() {
  return <PricingPage />;
}
