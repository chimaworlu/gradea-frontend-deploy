import type { Metadata } from "next";
import { HistoryScreen } from "../../components/history/HistoryScreen";
import { getContent } from "../../lib/content";

// F2 History (Build Plan Phase 5): signed-in people only. A private page, kept out of search.
const content = getContent("app/history");

export const metadata: Metadata = {
  title: content.meta.title,
  robots: { index: false, follow: false },
};

export default function HistoryPage() {
  return <HistoryScreen />;
}
