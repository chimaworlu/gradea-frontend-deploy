"use client";

import { SCRIPT_FALLBACK } from "../../lib/marketing/script-fallback";
import { useScriptRuns } from "../../lib/marketing/use-script-runs";
import { InlineScript } from "./ReloadScroll";

/** Shows the page finished if its own script never starts (lib/marketing/script-fallback.ts). */
export function ScriptFallback() {
  const runs = useScriptRuns();
  return (
    <div hidden data-page-script={runs ? "running" : "waiting"}>
      <InlineScript code={SCRIPT_FALLBACK} />
    </div>
  );
}
