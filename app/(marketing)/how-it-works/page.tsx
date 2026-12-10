import { HowItWorksPage } from "../../../components/marketing/how/HowItWorksPage";
import { getContent } from "../../../lib/content";
import { MARKETING_PATHS } from "../../../lib/marketing/links";
import { marketingMetadata } from "../../../lib/marketing/metadata";

// G11 How it works page (Build Plan Phase 9).
export const metadata = marketingMetadata(
  MARKETING_PATHS.howItWorks,
  getContent("marketing/how-it-works").meta,
);

export default function Page() {
  return <HowItWorksPage />;
}
