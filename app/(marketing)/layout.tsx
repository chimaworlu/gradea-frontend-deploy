import type { ReactNode } from "react";
import { MarketingShell } from "../../components/marketing/MarketingShell";

// Every marketing page (Phase 9) sits in this group and gets the S1 nav and footer. G12 stays
// at / outside it until the full homepage replaces it at launch.
export default function MarketingLayout({ children }: { children: ReactNode }) {
  return <MarketingShell>{children}</MarketingShell>;
}
