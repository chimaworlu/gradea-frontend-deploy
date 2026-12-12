import { PrivacyPage } from "../../../components/marketing/privacy/PrivacyPage";
import { getContent } from "../../../lib/content";
import { MARKETING_PATHS } from "../../../lib/marketing/links";
import { marketingMetadata } from "../../../lib/marketing/metadata";

// G5 Privacy page (Build Plan Phase 9).
export const metadata = marketingMetadata(
  MARKETING_PATHS.privacy,
  getContent("marketing/privacy").meta,
);

export default function Page() {
  return <PrivacyPage />;
}
