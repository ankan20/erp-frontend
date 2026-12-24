"use client";

import { createPortal } from "react-dom";

/**
 * Puts a full-screen pop-up at the end of <body>, above the top bar, the sidebar and the page.
 * Without it a pop-up opened inside a panel can never rise above the top bar, whatever its z-index:
 * it is only compared with the things inside that panel.
 */
export default function OnTop({ children }) {
  return typeof document === "undefined" ? null : createPortal(children, document.body);
}
