import { ContactPage } from "../../../components/marketing/contact/ContactPage";
import { getContent } from "../../../lib/content";
import { MARKETING_PATHS } from "../../../lib/marketing/links";
import { marketingMetadata } from "../../../lib/marketing/metadata";

// G7 Contact, the "Before backend" version (Build Plan Phase 9). The form comes in Phase 10.
export const metadata = marketingMetadata(
  MARKETING_PATHS.contact,
  getContent("marketing/contact").meta,
);

export default function Page() {
  return <ContactPage />;
}
