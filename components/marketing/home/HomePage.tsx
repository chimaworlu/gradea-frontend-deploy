import type { Metadata } from "next";
import { getContent } from "../../../lib/content";
import { HomeAts } from "./HomeAts";
import { HomeChecks } from "./HomeChecks";
import { HomeFinalCta } from "./HomeFinalCta";
import { HomeHowItWorks } from "./HomeHowItWorks";
import { HomePricing } from "./HomePricing";
import { HomeQuestions } from "./HomeQuestions";
import { HomeTop } from "./HomeTop";
import { HomeTrust } from "./HomeTrust";

const text = getContent("marketing/home");

/** G1's title and description. Kept out of search while it is only a preview at /home. */
export function homeMetadata(preview: boolean): Metadata {
  return {
    title: text.meta.title,
    description: text.meta.description,
    ...(preview ? { robots: { index: false, follow: false } } : {}),
  };
}

/** G1 Homepage, in page order (G1 notes). The footer is the shared one (S1). */
export function HomePage() {
  return (
    <>
      <HomeTop />
      <HomeTrust />
      <HomeHowItWorks />
      <HomeAts />
      <HomeChecks />
      <HomePricing />
      <HomeQuestions />
      <HomeFinalCta />
    </>
  );
}
