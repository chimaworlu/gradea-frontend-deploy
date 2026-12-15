import type { Metadata } from "next";
import { OrderSummaryScreen } from "../../../components/billing/OrderSummaryScreen";
import { parseCurrency, parsePlan } from "../../../lib/billing";
import { getContent } from "../../../lib/content";

// E2 Order summary (Build Plan Phase 7): signed-in people only. A private page, kept out of search.
const content = getContent("app/billing").order;

export const metadata: Metadata = {
  title: content.meta.title,
  robots: { index: false, follow: false },
};

export default async function OrderPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string | string[]; currency?: string | string[] }>;
}) {
  const { plan, currency } = await searchParams;
  return <OrderSummaryScreen plan={parsePlan(plan)} currency={parseCurrency(currency)} />;
}
