import type { Metadata } from "next";
import { PlanPickerScreen } from "../../../components/billing/PlanPickerScreen";
import { getContent } from "../../../lib/content";

// E1 Plan picker (Build Plan Phase 7): signed-in people only. A private page, kept out of search.
const content = getContent("app/billing").plans;

export const metadata: Metadata = {
  title: content.meta.title,
  robots: { index: false, follow: false },
};

export default function PlansPage() {
  return <PlanPickerScreen />;
}
