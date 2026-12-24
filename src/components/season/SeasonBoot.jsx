"use client";

import { EVENT_BOOT } from "@/lib/eventDay";
import { SEASON_BOOT } from "@/lib/season";

/** Inline script in the served HTML: marks <html> before the first paint when the Christmas or an event theme is on. */
export default function SeasonBoot() {
  return (
    <script
      suppressHydrationWarning
      // it has already run by the time the browser renders this again
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      dangerouslySetInnerHTML={{ __html: `${EVENT_BOOT};${SEASON_BOOT}` }}
    />
  );
}
