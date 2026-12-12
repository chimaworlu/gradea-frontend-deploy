import { ComingSoonPage } from "../../../components/marketing/coming-soon/ComingSoonPage";
import { getContent } from "../../../lib/content";
import { MARKETING_PATHS } from "../../../lib/marketing/links";
import { marketingMetadata } from "../../../lib/marketing/metadata";

// G13 Coming soon features, the vote page (Build Plan Phase 9), where the footer's "Vote for
// what's next" link points.
export const metadata = marketingMetadata(
  MARKETING_PATHS.comingSoon,
  getContent("marketing/coming-soon-features").meta,
);

export default function Page() {
  return <ComingSoonPage />;
}
