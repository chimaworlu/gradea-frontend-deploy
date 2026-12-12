import { TermsPage } from "../../../components/marketing/terms/TermsPage";
import { getContent } from "../../../lib/content";
import { MARKETING_PATHS } from "../../../lib/marketing/links";
import { marketingMetadata } from "../../../lib/marketing/metadata";

// G6 Terms page (Build Plan Phase 9).
export const metadata = marketingMetadata(
  MARKETING_PATHS.terms,
  getContent("marketing/terms").meta,
);

export default function Page() {
  return <TermsPage />;
}
