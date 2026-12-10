import { getContent } from "../../../lib/content";
import { FinalCta } from "../FinalCta";

/** G1 Final CTA: the shared band with the homepage's words. */
export function HomeFinalCta() {
  return <FinalCta text={getContent("marketing/home").finalCta} />;
}
