import type { Metadata } from "next";
import { DashboardScreen } from "../../components/dashboard/DashboardScreen";
import { getContent } from "../../lib/content";

// F1 Dashboard (Build Plan Phase 5): signed-in people only. A private page, kept out of search.
const content = getContent("app/dashboard");

export const metadata: Metadata = {
  title: content.meta.title,
  robots: { index: false, follow: false },
};

export default function DashboardPage() {
  return <DashboardScreen />;
}
