"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useIsInsidePane } from "@/components/split-view/splitStore";
import { christmasOff, christmasOn } from "@/lib/christmasSheet";
import SeasonControls, { useHasNavbarControls, useSeason } from "./SeasonControls";
import { flySanta, santaLanded } from "@/lib/season";
import SantaFlight from "./SantaFlight";
import SeasonGreeting from "./SeasonGreeting";
import { startSnow } from "./snowEngine";
import { startFrost } from "./frost";
import "./christmas.css";
import "./frost.css";

const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const isDark = () => document.documentElement.getAttribute("data-christmas") === "on";

function SnowCanvas() {
  const ref = useRef(null);
  useEffect(() => startSnow(ref.current, { isDark }), []);
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[9990] h-full w-full print:hidden" />;
}

/** Snow and the Christmas theme for the whole app. Printed documents (/print) never get either. */
export default function SeasonRoot() {
  const isPrint = (usePathname() || "").startsWith("/print");
  const inPane = useIsInsidePane();
  const { inSeason, christmas, snow, flight } = useSeason();
  const hasNavbar = useHasNavbarControls();
  const themed = christmas && !isPrint;
  const frosty = themed && snow; // snowy buttons, icons and backgrounds need both switches on

  useBrowserLayoutEffect(() => {
    if (!themed) return;
    christmasOn();
    return christmasOff;
  }, [themed]);

  useEffect(() => (frosty ? startFrost() : undefined), [frosty]);

  // ?santa, ?santa=24 or ?santa=25 on any address previews it
  useEffect(() => {
    const preview = new URLSearchParams(window.location.search).get("santa");
    if (!isPrint && !inPane && preview !== null) flySanta(preview);
  }, [isPrint, inPane]);

  if (isPrint || !inSeason) return null;
  return (
    <>
      {/* the main window's snow already covers split-view windows */}
      {snow && !inPane && <SnowCanvas />}
      {frosty && !inPane && <div aria-hidden className="season-ice"><i /><i /><i /></div>}
      {flight && !inPane && <SantaFlight key={flight.id} wish={flight.wish} gifts={flight.gifts} onEnd={santaLanded} />}
      {!hasNavbar && !inPane && (
        <>
          <SeasonGreeting />
          <div className="fixed bottom-5 left-4 z-[9991] flex gap-2 print:hidden">
            <SeasonControls />
          </div>
        </>
      )}
    </>
  );
}
