"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useIsInsidePane } from "@/components/split-view/splitStore";
import { useHasNavbarControls, useSeason } from "./SeasonControls";
import { eventTintOff, eventTintOn } from "@/lib/christmasSheet";
import { eventVars, playShow } from "@/lib/eventDay";
import { useFxLite } from "@/lib/fxQuality";
import { dressVars, menuVars } from "./dress";
import { startFrost } from "./frost";
import { useDecorDepth } from "./decorDepth";
import { garland } from "./garland";
import EventControls from "./EventControls";
import EventFlags from "./EventFlags";
import Flock from "./Flock";
import { Hoist } from "./EventScene";
import { useArt, useEvent } from "./useEvent";
import "./events.css";
import "./frost.css";

const Buddy = dynamic(() => import("./Buddy"), { ssr: false });
const WishCard = dynamic(() => import("./WishCard"), { ssr: false });
const SIGNED_OUT_PAGES = /^\/(login|forgot-password|reset-password|consent)?\/?$/;

/** What an event day adds: colours, garland, flags, one flight of its pieces, and the greeting card. */
export default function EventLayer() {
  const { event, available, card, buddy, show, intro } = useEvent();
  const { inSeason, christmas, snow, flight } = useSeason();
  const inPane = useIsInsidePane();
  const hasNavbar = useHasNavbarControls();
  const path = usePathname() || "/";
  const isLogin = path === "/login";
  const hasSwitches = hasNavbar || path === "/dashboard"; // the switches are in the page's own header there
  const inApp = !SIGNED_OUT_PAGES.test(path);
  const art = useArt(available);
  const lite = useFxLite();
  useDecorDepth(!!available && !inPane); // the character and the flying pieces

  // colours, for the split-view windows too
  useLayoutEffect(() => {
    const html = document.documentElement;
    if (!event) return;
    const vars = { ...eventVars(event), "--ev-garland": garland(event), ...menuVars(event) };
    html.setAttribute("data-event", event.id);
    for (const k in vars) html.style.setProperty(k, vars[k]);
    return () => {
      html.removeAttribute("data-event");
      for (const k in vars) html.style.removeProperty(k);
    };
  }, [event]);
  // on an event day in December or January lib/season steps back; this only covers the moment it does
  useLayoutEffect(() => {
    if (!event || christmas) return;
    eventTintOn(event.tint);
    return eventTintOff;
  }, [event, christmas]);

  // buttons, page backgrounds and page corners; a page opened in split view dresses itself too
  useEffect(() => (event && !christmas ? startFrost("event", dressVars(event)) : undefined), [event, christmas, lite]);

  const place = isLogin ? "login" : inApp ? "app" : null;
  useEffect(() => { if (event && place && !inPane) playShow(place); }, [event, place, inPane]);

  // the card waits for the loading screen, for Santa, for open dialogs, and for a field somebody is typing in
  const wanted = !!card?.open && inApp && !inPane && !intro && !flight;
  const [cardReady, setCardReady] = useState(false);
  useEffect(() => {
    if (!wanted) return;
    let t = 0;
    const look = () => {
      const typing = document.activeElement?.matches("input,textarea,select,[contenteditable=true]");
      // notices, the work clock and any other dialog come first
      const busy = document.querySelector("[role=dialog],[role=alertdialog],[aria-modal=true],.erp-page .fixed.inset-0");
      if (typing || busy || document.hidden) t = setTimeout(look, 1500);
      else setCardReady(true);
    };
    t = setTimeout(look, 700);
    return () => { clearTimeout(t); setCardReady(false); };
  }, [wanted]);

  if (inPane) return null;
  return (
    <>
      {event && art && show > 0 && <Flock key={`${event.id}${show}`} event={event} sprites={art.sprites} flap={art.flap} intro={intro} />}
      {event && art && isLogin && <Hoist art={art} className="ev-login" />}
      {!hasNavbar && (
        <>
          {event && isLogin && <div aria-hidden className="ev-top" />}
          {event && !isLogin && <EventFlags />}
          {available && !hasSwitches && (
            <div className="fixed bottom-14 left-4 z-[9991] flex gap-2 print:hidden"><EventControls withCard={inApp} /></div>
          )}
        </>
      )}
      {/* theme off in December or January: the snowmen are back, so no second character */}
      {buddy && !(inSeason && snow) && !intro && (inApp || isLogin) && <Buddy event={available} sprites={art?.sprites} greet={show > 0} />}
      {wanted && cardReady && <WishCard look={card.look} />}
    </>
  );
}
