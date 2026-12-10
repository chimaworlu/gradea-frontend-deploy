import { SmartTargetPage } from "../../../components/marketing/smart/SmartTargetPage";
import { getContent } from "../../../lib/content";
import { MARKETING_PATHS } from "../../../lib/marketing/links";
import { marketingMetadata } from "../../../lib/marketing/metadata";

// G3 Smart Target page (PRD Section 24).
export const metadata = marketingMetadata(
  MARKETING_PATHS.smartTarget,
  getContent("marketing/smart-target").meta,
);

export default function Page() {
  return <SmartTargetPage />;
}
