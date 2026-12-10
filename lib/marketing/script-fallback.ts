import { HOW_SCRIPT_WAIT_MS } from "../config";

/** Without JavaScript nothing waits to be revealed or typed: every block is drawn finished. */
export const FINISHED_STYLE =
  "[data-reveal],[data-reveal-item]{opacity:1!important;transform:none!important}[data-reveal-item]::before{transform:none!important}[data-typing-ghost]{visibility:visible!important}";

/**
 * The same when JavaScript is on but the page's own script failed to load. It only looks once every
 * file has arrived or failed (the load event), so a slow connection never shows the end first.
 */
export const SCRIPT_FALLBACK = `(function () {
  window.addEventListener("load", function () {
    setTimeout(function () {
      if (!document.querySelector('[data-page-script="waiting"]')) return;
      var style = document.createElement("style");
      style.textContent = ${JSON.stringify(FINISHED_STYLE)};
      document.head.appendChild(style);
    }, ${HOW_SCRIPT_WAIT_MS});
  }, { once: true });
})();`;
