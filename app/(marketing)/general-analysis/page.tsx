import { GeneralAnalysisPage } from "../../../components/marketing/general/GeneralAnalysisPage";
import { getContent } from "../../../lib/content";
import { MARKETING_PATHS } from "../../../lib/marketing/links";
import { marketingMetadata } from "../../../lib/marketing/metadata";

// G2 General Analysis page (PRD Section 24).
export const metadata = marketingMetadata(
  MARKETING_PATHS.generalAnalysis,
  getContent("marketing/general-analysis").meta,
);

export default function Page() {
  return <GeneralAnalysisPage />;
}
