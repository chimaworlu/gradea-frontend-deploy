"use client";

import { useEffect, type RefObject } from "react";

/**
 * A sample page has one size everywhere (the same lines at every width). Where its box is
 * narrower than the page, the whole page is drawn smaller, like a picture, instead of reflowing:
 * this sets `--cv-scale` on `box` to fit `natural` (an empty element as wide as the page) inside
 * the box's padding, never above 1. Used by the G1 demo and ATS panels.
 */
export function useFitScale(
  box: RefObject<HTMLElement | null>,
  natural: RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    const element = box.current;
    const page = natural.current;
    if (element === null || page === null) return;
    const fit = () => {
      const style = getComputedStyle(element);
      const room =
        element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const scale = page.offsetWidth > 0 ? Math.min(1, room / page.offsetWidth) : 1;
      element.style.setProperty("--cv-scale", String(scale));
    };
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    return () => observer.disconnect();
  }, [box, natural]);
}
