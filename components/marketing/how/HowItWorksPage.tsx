import { getContent } from "../../../lib/content";
import { MarketingSection } from "../MarketingShell";
import { HowAts } from "./HowAts";
import { HowHero } from "./HowHero";
import { HowLines } from "./HowLines";
import { HowMatch } from "./HowMatch";
import { HowScores } from "./HowScores";
import { HowUpload } from "./HowUpload";
import section from "./HowSection.module.css";

const { pills } = getContent("marketing/how-it-works").hero;
const BUILT = 5;

/**
 * G11 How it works, in page order (G11 notes). The nav and footer are the shared ones (S1).
 * Sections 06 to 10 are empty anchors for their pills until batch 2 fills them.
 */
export function HowItWorksPage() {
  return (
    <>
      <HowHero />
      <HowUpload />
      <HowScores />
      <HowAts />
      <HowLines />
      <HowMatch />
      {pills.slice(BUILT).map((pill) => (
        <MarketingSection key={pill.id}>
          <div id={pill.id} tabIndex={-1} className={section.layout} />
        </MarketingSection>
      ))}
    </>
  );
}
