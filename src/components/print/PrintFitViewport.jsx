"use client";

import { useEffect } from "react";
import { previewFrame } from "@/lib/printPreview";

const PAGE_WIDTH = 920; // print pages are A4-wide (~900px + margins)

/**
 * On phones (and inside the ERP mobile app) show the whole print page width:
 * the page is laid out at A4 width and shrunk to fit the screen with CSS zoom.
 * Pinch with two fingers to zoom in. Wide screens are left alone; printing and
 * "Save as PDF" are not affected (the zoom is removed for print).
 */
export default function PrintFitViewport() {
  useEffect(() => {
    const root = document.documentElement;
    const fit = () => {
      const w = window.innerWidth;
      const chosen = Number(previewFrame()?.dataset.zoom) || 1; // the zoom buttons of the preview pop-up
      const zoom = (w && w < PAGE_WIDTH ? w / PAGE_WIDTH : 1) * chosen;
      root.style.zoom = zoom === 1 ? "" : String(zoom);
      // zoomed in: the page keeps its A4 layout and scrolls sideways, instead of being squeezed
      root.style.minWidth = chosen > 1 ? `${PAGE_WIDTH}px` : "";
      // The page background is min-h-screen, which shrinks with the zoom.
      root.style.backgroundColor = zoom < 1 ? "#f3f4f6" : "";
    };
    fit();
    const clear = () => {
      root.style.zoom = "";
      root.style.minWidth = "";
      root.style.backgroundColor = "";
    };
    const framed = !!previewFrame(); // in the preview pop-up the size follows the window and the zoom buttons
    window.addEventListener("orientationchange", fit);
    if (framed) window.addEventListener("resize", fit);
    window.addEventListener("beforeprint", clear);
    window.addEventListener("afterprint", fit);
    return () => {
      window.removeEventListener("orientationchange", fit);
      window.removeEventListener("resize", fit);
      window.removeEventListener("beforeprint", clear);
      window.removeEventListener("afterprint", fit);
      clear();
    };
  }, []);
  return null;
}
