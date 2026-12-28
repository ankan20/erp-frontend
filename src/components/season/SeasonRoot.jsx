"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useIsInsidePane } from "@/components/split-view/splitStore";
import { christmasOff, christmasOn } from "@/lib/christmasSheet";
import SeasonControls, { useHasNavbarControls, useSeason } from "./SeasonControls";
import { flySanta, santaLanded } from "@/lib/season";
import { useFxLite } from "@/lib/fxQuality";
import SantaFlight from "./SantaFlight";
import SeasonGreeting from "./SeasonGreeting";
import { startSnow } from "./snowEngine";
import { startFrost } from "./frost";
import { useDecorDepth } from "./decorDepth";
import { useStepAside } from "./useStepAside";
import "./christmas.css";
import "./frost.css";

const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const isDark = () => document.documentElement.getAttribute("data-christmas") === "on";

function SnowCanvas() {
  const ref = useRef(null);
  useEffect(() => startSnow(ref.current, { isDark }), []);
  return <canvas ref={ref} data-decor aria-hidden className="pointer-events-none fixed inset-0 z-[9990] h-full w-full print:hidden" />;
}

// Falling snow for weak devices: [left %, size px, opacity, seconds to fall, drift px]
const FLAKES = [[6, 4, 0.8, 17, 40], [19, 3, 0.55, 23, -30], [33, 5, 0.85, 15, 50], [46, 3, 0.5, 25, 30], [58, 4, 0.7, 19, -45], [71, 3, 0.6, 22, 35], [83, 5, 0.85, 16, -40], [94, 4, 0.65, 20, -25]];
function LightFlakes() {
  const ref = useRef(null);
  useStepAside(ref, true);
  return (
    <div ref={ref} data-decor aria-hidden className="season-flakes">
      {FLAKES.map(([x, s, o, t, w], i) => (
        <i key={x} style={{ "--x": `${x}%`, "--s": `${s}px`, "--o": o, "--t": `${t}s`, "--w": `${w}px`, "--d": `${-(i * 7) % t}s` }} />
      ))}
    </div>
  );
}

/** Snow and the Christmas theme for the whole app. Printed documents (/print) never get either. */
export default function SeasonRoot() {
  const isPrint = (usePathname() || "").startsWith("/print");
  const inPane = useIsInsidePane();
  const { inSeason, christmas, snow, flight } = useSeason();
  const hasNavbar = useHasNavbarControls();
  const lite = useFxLite(); // weak device, or one that just proved slow
  const themed = christmas && !isPrint;
  const frosty = themed && snow; // snowy buttons, icons and backgrounds need both switches on

  useDecorDepth(inSeason && snow && !isPrint && !inPane);

  useBrowserLayoutEffect(() => {
    if (!themed) return;
    christmasOn();
    return christmasOff;
  }, [themed]);

  useEffect(() => (frosty ? startFrost("on") : undefined), [frosty, lite]);

  useEffect(() => {
    const html = document.documentElement;
    html.toggleAttribute("data-season-lite", lite); // the event days read it too (events.css)
    return () => html.removeAttribute("data-season-lite");
  }, [lite]);

  // ?santa, ?santa=24 or ?santa=25 on any address previews it
  useEffect(() => {
    const preview = new URLSearchParams(window.location.search).get("santa");
    if (!isPrint && !inPane && preview !== null) flySanta(preview);
  }, [isPrint, inPane]);

  if (isPrint || !inSeason) return null;
  return (
    <>
      {/* the main window's snow already covers split-view windows */}
      {snow && !inPane && <SnowCanvas key={lite ? "lite" : "rich"} />}
      {snow && !inPane && lite && <LightFlakes />}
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
