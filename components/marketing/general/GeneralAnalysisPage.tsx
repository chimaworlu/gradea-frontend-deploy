import { getContent } from "../../../lib/content";
import { MARKETING_PATHS } from "../../../lib/marketing/links";
import { FinalCta } from "../FinalCta";
import { ProductBand } from "../ProductBand";
import { QuestionsSection } from "../QuestionsSection";
import { GeneralFixed } from "./GeneralFixed";
import { GeneralFree } from "./GeneralFree";
import { GeneralHero } from "./GeneralHero";
import { GeneralLevel } from "./GeneralLevel";
import { GeneralReport } from "./GeneralReport";

const text = getContent("marketing/general-analysis");

/** G2 General Analysis, in page order (G2 notes). The nav and footer are the shared ones (S1). */
export function GeneralAnalysisPage() {
  return (
    <>
      <GeneralHero />
      <GeneralReport />
      <GeneralFixed />
      <GeneralLevel />
      <GeneralFree />
      <QuestionsSection text={text.questions} />
      <ProductBand text={text.smartTarget} href={MARKETING_PATHS.smartTarget} />
      <FinalCta text={text.finalCta} />
    </>
  );
}
