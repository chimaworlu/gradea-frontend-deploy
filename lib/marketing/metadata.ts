import type { Metadata } from "next";
import { SITE_URL } from "../config";

/** The one share image for links on X, LinkedIn and WhatsApp (PRD Section 24), 1200 by 630. */
export const SHARE_IMAGE = { url: "/marketing/share.png", width: 1200, height: 630 } as const;

/** A marketing page's title, description, address and share card (PRD Section 27). */
export function marketingMetadata(
  path: string,
  meta: { title: string; description: string; shareImageAlt: string },
): Metadata {
  const { title, description } = meta;
  const images = [{ ...SHARE_IMAGE, alt: meta.shareImageAlt }];
  return {
    metadataBase: new URL(SITE_URL),
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName: "Gradea", type: "website", images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
