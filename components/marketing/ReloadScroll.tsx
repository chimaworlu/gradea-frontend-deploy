"use client";

import { useEffect } from "react";
import {
  SCROLL_END_SCRIPT,
  SCROLL_START_SCRIPT,
  watchLeaving,
} from "../../lib/marketing/reload-scroll";

/**
 * A script in the page's HTML, run as the page is read. Only a full load needs it: when React draws
 * the page itself (a link inside the site) it is plain text, which React expects there.
 */
export function InlineScript({ code }: { code: string }) {
  return (
    <script
      type={typeof window === "undefined" ? undefined : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: code }}
    />
  );
}

/** First in every marketing page, before anything is drawn. */
export function ReloadScrollStart() {
  return <InlineScript code={SCROLL_START_SCRIPT} />;
}

/**
 * Last in every marketing page: a reload starts at the top, back and forward return to the same
 * place (lib/marketing/reload-scroll.ts).
 */
export function ReloadScrollEnd() {
  useEffect(() => watchLeaving(window), []);
  return <InlineScript code={SCROLL_END_SCRIPT} />;
}
