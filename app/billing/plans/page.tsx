import type { Metadata } from "next";
import { PlanPickerScreen } from "../../../components/billing/PlanPickerScreen";
import { parseCurrency } from "../../../lib/billing";
import { getContent } from "../../../lib/content";

// E1 Plan picker (Build Plan Phase 7): signed-in people only. A private page, kept out of search.
const content = getContent("app/billing").plans;

export const metadata: Metadata = {
  title: content.meta.title,
  robots: { index: false, follow: false },
};

export default async function PlansPage({
  searchParams,
}: {
  searchParams: Promise<{ currency?: string | string[] }>;
}) {
  // The currency picked earlier (E2's Back to plans keeps it); without it, the server's default.
  const { currency } = await searchParams;
  return <PlanPickerScreen currency={parseCurrency(currency)} />;
}
