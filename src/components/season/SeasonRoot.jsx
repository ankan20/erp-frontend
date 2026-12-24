"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useIsInsidePane } from "@/components/split-view/splitStore";
import { christmasOff, christmasOn } from "@/lib/christmasSheet";
import SeasonControls, { useHasNavbarControls, useSeason } from "./SeasonControls";
import SeasonGreeting from "./SeasonGreeting";
import { startSnow } from "./snowEngine";
import "./christmas.css";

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
  const { inSeason, christmas, snow } = useSeason();
  const hasNavbar = useHasNavbarControls();
  const themed = christmas && !isPrint;

  useBrowserLayoutEffect(() => {
    if (!themed) return;
    christmasOn();
    return christmasOff;
  }, [themed]);

  if (isPrint || !inSeason) return null;
  return (
    <>
      {/* the main window's snow already covers split-view windows */}
      {snow && !inPane && <SnowCanvas />}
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
