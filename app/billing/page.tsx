import type { Metadata } from "next";
import { BillingScreen } from "../../components/billing/BillingScreen";
import { getContent } from "../../lib/content";

// F6 Billing (Build Plan Phase 7): signed-in people only. A private page, kept out of search.
const content = getContent("app/billing-account");

export const metadata: Metadata = {
  title: content.meta.title,
  robots: { index: false, follow: false },
};

export default function BillingPage() {
  return <BillingScreen />;
}
