import { AboutPage } from "../../../components/marketing/about/AboutPage";
import { getContent } from "../../../lib/content";
import { MARKETING_PATHS } from "../../../lib/marketing/links";
import { marketingMetadata } from "../../../lib/marketing/metadata";

// G8 About page (Build Plan Phase 9).
export const metadata = marketingMetadata(
  MARKETING_PATHS.about,
  getContent("marketing/about").meta,
);

export default function Page() {
  return <AboutPage />;
}
