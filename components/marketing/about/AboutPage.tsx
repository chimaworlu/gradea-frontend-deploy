import { getContent } from "../../../lib/content";
import { FinalCta } from "../FinalCta";
import { ScriptFallback } from "../ScriptFallback";
import { AboutAi, AboutAudiences } from "./AboutCards";
import { AboutCommunity } from "./AboutCommunity";
import { AboutDoes } from "./AboutDoes";
import { AboutFounder } from "./AboutFounder";
import { AboutHero } from "./AboutHero";
import { AboutScore } from "./AboutScore";
import { AboutBelieve, AboutPromise } from "./AboutValues";
import { AboutWhy } from "./AboutWhy";

const text = getContent("marketing/about");

/** G8 About, in page order (G8 notes). The nav and footer are the shared ones (S1). */
export function AboutPage() {
  return (
    <>
      <ScriptFallback />
      <AboutHero />
      <AboutWhy />
      <AboutDoes />
      <AboutAudiences />
      <AboutScore />
      <AboutAi />
      <AboutBelieve />
      <AboutPromise />
      <AboutFounder />
      <AboutCommunity />
      <FinalCta text={text.finalCta} />
    </>
  );
}
