"use client";

import { useCallback, useEffect, useState } from "react";
import { SPLASH_KEY } from "@/lib/intro";
import { getEvent, setIntro } from "@/lib/eventDay";

// plays once after login and after choosing a project (lib/intro)
const SPLASH_MS = 2300;                // long enough for the logo intro to finish
const EVENT_MS = 4000;                 // event days: the scene has its moment and the wish can be read
const LEAVE_MS = 450;                  // fade-out
const EVENT_LEAVE_MS = 600;            // event days: lifted off the page

function readSplashSeen() {
  try { return sessionStorage.getItem(SPLASH_KEY) === "1"; } catch { return true; }
}

/**
 * The opening screen: "show" → "leave" (fading) → "done". The app renders underneath the whole
 * time, so the splash never delays data loading — it only covers it.
 * eventsOnly: pages that open without it on ordinary days.
 */
export function useIntro(ready, { eventsOnly = false } = {}) {
  const [phase, setPhase] = useState(() =>
    typeof window === "undefined" || readSplashSeen() || (eventsOnly && !getEvent().event) ? "done" : "show"
  );

  useEffect(() => {
    if (phase !== "show" || !ready) return;
    try { sessionStorage.setItem(SPLASH_KEY, "1"); } catch {}
    const t = setTimeout(() => setPhase("leave"), getEvent().event ? EVENT_MS : SPLASH_MS);
    return () => clearTimeout(t);
  }, [phase, ready]);

  // its own effect: changing the phase clears the timers of the one above
  useEffect(() => {
    if (phase !== "leave") return;
    const t = setTimeout(() => setPhase("done"), getEvent().event ? EVENT_LEAVE_MS : LEAVE_MS);
    return () => clearTimeout(t);
  }, [phase]);

  // greeting cards wait until it is gone
  useEffect(() => {
    if (phase === "done") return;
    setIntro(true);
    return () => setIntro(false);
  }, [phase]);

  const skip = useCallback(() => { if (getEvent().event) setPhase((p) => (p === "show" ? "leave" : p)); }, []);
  useEffect(() => {
    if (phase !== "show") return;
    window.addEventListener("keydown", skip);
    return () => window.removeEventListener("keydown", skip);
  }, [phase, skip]);
  return { phase, skip };
}
