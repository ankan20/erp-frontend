"use client";

import { useEffect, useState } from "react";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import PageNotAvailable from "./PageNotAvailable";
import { EdoxSplash } from "./EdoxLoader";
import { flySanta } from "@/lib/season";

const SPLASH_KEY = "edox:splashShown"; // once per browser tab session (i.e. right after login)
const SPLASH_MS = 2300;                // long enough for the logo intro to finish
const LEAVE_MS = 450;                  // fade-out

function readSplashSeen() {
  try { return sessionStorage.getItem(SPLASH_KEY) === "1"; } catch { return true; }
}

export default function ProtectedLayoutAuth({ children }) {
  const { loading, authorized } = useAuthGuard();

  // "show" → "leave" (fading) → "done". The app renders underneath the whole
  // time, so the splash never delays data loading — it only covers it.
  const [phase, setPhase] = useState(() =>
    typeof window === "undefined" || readSplashSeen() ? "done" : "show"
  );

  useEffect(() => {
    if (phase !== "show" || loading || !authorized) return;
    try { sessionStorage.setItem(SPLASH_KEY, "1"); } catch {}
    const t = setTimeout(() => setPhase("leave"), SPLASH_MS);
    return () => clearTimeout(t);
  }, [phase, loading, authorized]);

  // its own effect: changing the phase clears the timers of the one above
  useEffect(() => {
    if (phase !== "leave") return;
    const t = setTimeout(() => setPhase("done"), LEAVE_MS);
    return () => clearTimeout(t);
  }, [phase]);

  // Santa on 24 and 25 December, once per login
  useEffect(() => { if (authorized) flySanta(); }, [authorized]);

  if (loading) return <EdoxSplash />;

  if (!authorized) return <PageNotAvailable />;

  return (
    <>
      {children}
      {phase !== "done" && <EdoxSplash leaving={phase === "leave"} />}
    </>
  );
}
