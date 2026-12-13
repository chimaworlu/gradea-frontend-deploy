import type { Metadata } from "next";
import { PaymentReturnScreen } from "../../../../components/billing/PaymentReturnScreen";
import { getContent } from "../../../../lib/content";

// E3 to E5 (Build Plan Phase 7): where Bachs sends the browser back (CHECKOUT_RETURN_PATH in
// gradea-backend). A private page, kept out of search.
const content = getContent("app/billing").confirming;

export const metadata: Metadata = {
  title: content.meta.title,
  robots: { index: false, follow: false },
};

export default async function PaymentReturnPage({
  params,
}: {
  params: Promise<{ reference: string }>;
}) {
  const { reference } = await params;
  return <PaymentReturnScreen reference={decodeURIComponent(reference)} />;
}
