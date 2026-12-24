/**
 * Central font configuration — change fonts here, nothing else needs to be touched.
 *
 * APP_FONT        → website/app body font      (font-sans)
 * APP_FONT_MONO   → monospace: codes, numbers  (font-mono)
 * HEADING_FONT    → headings: dialogs, cards   (font-heading)
 *PRINT_FONT      → HTML print / browser PDF
 * DOCX_FONT       → font name embedded in .docx exports
 *
 * DOCX_FONT must be installed on the end-user's machine (Calibri, Arial, etc.)
 */

import { Geist, Geist_Mono, Playfair_Display, Rozha_One } from "next/font/google";

export const APP_FONT = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

// Changed from Roboto_Mono → Geist_Mono: matches Pujo project pairing, designed alongside Geist
export const APP_FONT_MONO = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const HEADING_FONT = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  display: "swap",
  // Playfair Display is a variable font (wght 400–900) — no weight array needed.
  // Turbopack 16 rejects arrays of weights in next/font/google.
});

// Poster letters for the event days (config/events.config.js). Not preloaded: only fetched when shown.
export const EVENT_FONT = Rozha_One({
  variable: "--font-event",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

export const PRINT_FONT = Geist({
  subsets: ["latin"],
  variable: "--font-geist-print",
  display: "swap",
});
//temp change for deploy
export const DOCX_FONT = "Calibri";
