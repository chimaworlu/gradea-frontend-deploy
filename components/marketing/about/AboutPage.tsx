import { ScriptFallback } from "../ScriptFallback";
import { AboutAudiences } from "./AboutAudiences";
import { AboutDoes } from "./AboutDoes";
import { AboutHero } from "./AboutHero";
import { AboutWhy } from "./AboutWhy";

/**
 * G8 About, in page order (G8 notes). The nav and footer are the shared ones (S1). Batch 1: the
 * hero to Who Gradea is for; How we score to the final CTA come in batch 2.
 */
export function AboutPage() {
  return (
    <>
      <ScriptFallback />
      <AboutHero />
      <AboutWhy />
      <AboutDoes />
      <AboutAudiences />
    </>
  );
}
