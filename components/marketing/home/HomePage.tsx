import type { Metadata } from "next";
import { getContent } from "../../../lib/content";
import { HomeTop } from "./HomeTop";

const text = getContent("marketing/home");

/** G1's title and description. Kept out of search while it is only a preview at /home. */
export function homeMetadata(preview: boolean): Metadata {
  return {
    title: text.meta.title,
    description: text.meta.description,
    ...(preview ? { robots: { index: false, follow: false } } : {}),
  };
}

/** G1 Homepage, in page order (G1 notes). The sections after the demo come in later batches. */
export function HomePage() {
  return <HomeTop />;
}
