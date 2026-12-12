import type { MetadataRoute } from "next";
import { SITE_URL } from "../lib/config";
import { MARKETING_PATHS } from "../lib/marketing/links";

/** The public pages that exist (PRD Section 27). Add each marketing page here as it is built. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    MARKETING_PATHS.home,
    MARKETING_PATHS.generalAnalysis,
    MARKETING_PATHS.smartTarget,
    MARKETING_PATHS.howItWorks,
    MARKETING_PATHS.pricing,
    MARKETING_PATHS.about,
    MARKETING_PATHS.contact,
    MARKETING_PATHS.privacy,
    MARKETING_PATHS.terms,
    MARKETING_PATHS.comingSoon,
  ].map((path) => ({
    url: new URL(path, SITE_URL).href,
  }));
}
