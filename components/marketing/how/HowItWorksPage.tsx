import { getContent } from "../../../lib/content";
import { FinalCta } from "../FinalCta";
import { QuestionsSection } from "../QuestionsSection";
import { ScriptFallback } from "../ScriptFallback";
import { HowAts } from "./HowAts";
import { HowAutoFix } from "./HowAutoFix";
import { HowDownload } from "./HowDownload";
import { HowHero } from "./HowHero";
import { HowHistory } from "./HowHistory";
import { HowLines } from "./HowLines";
import { HowMagicWrite } from "./HowMagicWrite";
import { HowMatch } from "./HowMatch";
import { HowScores } from "./HowScores";
import { HowUpload } from "./HowUpload";
import { HowWays } from "./HowWays";
import { HowYourData } from "./HowYourData";

const text = getContent("marketing/how-it-works");

/** G11 How it works, in page order (G11 notes). The nav and footer are the shared ones (S1). */
export function HowItWorksPage() {
  return (
    <>
      <ScriptFallback />
      <HowHero />
      <HowUpload />
      <HowScores />
      <HowAts />
      <HowLines />
      <HowMatch />
      <HowAutoFix />
      <HowMagicWrite />
      <HowHistory />
      <HowDownload />
      <HowYourData />
      <HowWays />
      <QuestionsSection text={text.questions} />
      <FinalCta text={text.finalCta} />
    </>
  );
}
