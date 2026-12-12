import type { Metadata } from "next";
import { MarketingShell } from "../components/marketing/MarketingShell";
import { NotFoundPage } from "../components/marketing/not-found/NotFoundPage";
import { getContent } from "../lib/content";

// G9 404 (Build Plan Phase 9): the framework's not-found page, so the status is a real 404, with
// the shared nav and footer. The framework marks it noindex itself (G9 notes: never indexed).
export const metadata: Metadata = {
  title: getContent("marketing/not-found").meta.title,
};

export default function NotFound() {
  return (
    <MarketingShell>
      <NotFoundPage />
    </MarketingShell>
  );
}
