"use client";

import { SEASON_BOOT } from "@/lib/season";

/** Inline script in the served HTML: marks <html> before the first paint when the theme is on. */
export default function SeasonBoot() {
  return (
    <script
      suppressHydrationWarning
      // it has already run by the time the browser renders this again
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      dangerouslySetInnerHTML={{ __html: SEASON_BOOT }}
    />
  );
}
