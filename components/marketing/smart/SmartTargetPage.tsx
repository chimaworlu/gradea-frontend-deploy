import { getContent } from "../../../lib/content";
import { MARKETING_PATHS } from "../../../lib/marketing/links";
import { FinalCta } from "../FinalCta";
import { ProductBand } from "../ProductBand";
import { QuestionsSection } from "../QuestionsSection";
import { SmartFree } from "./SmartFree";
import { SmartHero } from "./SmartHero";
import { SmartLink } from "./SmartLink";
import { SmartShows } from "./SmartShows";
import { SmartTailored } from "./SmartTailored";

const text = getContent("marketing/smart-target");

/** G3 Smart Target, in page order (G3 notes). The nav and footer are the shared ones (S1). */
export function SmartTargetPage() {
  return (
    <>
      <SmartHero />
      <SmartLink />
      <SmartShows />
      <SmartTailored />
      <SmartFree />
      <QuestionsSection text={text.questions} />
      <ProductBand text={text.generalBand} href={MARKETING_PATHS.generalAnalysis} />
      <FinalCta text={text.finalCta} />
    </>
  );
}
