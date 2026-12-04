import type { Metadata } from "next";
import { HistoricalReviewScreen } from "../../../components/history/HistoricalReviewScreen";
import { getContent } from "../../../lib/content";

// F4 Historical Review (Build Plan Phase 5): a signed-in PRO person's saved scan. A private page,
// kept out of search.
const content = getContent("app/historical-review");

export const metadata: Metadata = {
  title: content.meta.title,
  robots: { index: false, follow: false },
};

export default async function HistoricalReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <HistoricalReviewScreen scanSessionId={id} />;
}
