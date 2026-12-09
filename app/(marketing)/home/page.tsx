import { permanentRedirect } from "next/navigation";
import { HomePage, homeMetadata } from "../../../components/marketing/home/HomePage";
import { HOMEPAGE_AT_ROOT } from "../../../lib/marketing/links";

// G1 Homepage preview. Once HOMEPAGE_AT_ROOT is on, G1 is drawn at / and this path goes there.
export const metadata = homeMetadata(!HOMEPAGE_AT_ROOT);

export default function HomePreviewPage() {
  if (HOMEPAGE_AT_ROOT) permanentRedirect("/");
  return <HomePage />;
}
