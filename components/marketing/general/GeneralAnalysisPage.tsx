import { getContent } from "../../../lib/content";
import { FinalCta } from "../FinalCta";
import { QuestionsSection } from "../QuestionsSection";
import { GeneralFixed } from "./GeneralFixed";
import { GeneralFree } from "./GeneralFree";
import { GeneralHero } from "./GeneralHero";
import { GeneralLevel } from "./GeneralLevel";
import { GeneralReport } from "./GeneralReport";
import { SmartTargetBand } from "./SmartTargetBand";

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
      <SmartTargetBand />
      <FinalCta text={text.finalCta} />
    </>
  );
}
