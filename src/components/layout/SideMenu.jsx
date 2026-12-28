"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { markSlow, useFxLite } from "@/lib/fxQuality";
import AppSidebar from "./AppSidebar";

const PHONE = "(max-width: 767px)"; // the same width as split view's "narrow"
const subscribe = (cb) => {
  const m = window.matchMedia(PHONE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
const useIsPhone = () => useSyncExternalStore(subscribe, () => window.matchMedia(PHONE).matches, () => false);

// Open or closed belongs to the menu alone: kept in the layout, every click on it drew the top bar, the chat and
// everything else around the page again. Remembered here while the project home ("/") shows no menu.
let menuCollapsed = true;

/**
 * The side menu, by what the device can do:
 *   strong computers  the page makes room little by little while the menu widens
 *   weak computers    the page makes room at once and the menu slides in over the free space
 *   phones            the page stays as it is and the menu slides over it
 * Making room little by little lays out the whole page again on every frame. The other two move only `translate`,
 * which the graphics chip does by itself, however long the page is.
 */
export default function SideMenu() {
  const phone = useIsPhone();
  const lite = useFxLite();
  if (phone) return <Sliding key="phone" phone />;
  return lite ? <Sliding key="light" /> : <Widening />;
}

// A computer that looks strong on paper but does not keep up with the slide is a weak one: twice in a row, not counting
// the longest stop of each (drawing the menu itself). It gets the light effects from then on (lib/fxQuality.js).
const SLIDE_MS = 300;
let slowSlides = 0;
function watchSlide() {
  const start = performance.now();
  let last = start, longest = 0, frames = 0;
  const step = (now) => {
    longest = Math.max(longest, now - last);
    last = now;
    frames += 1;
    if (now - start < SLIDE_MS) { requestAnimationFrame(step); return; }
    if (document.hidden) return;
    const each = (now - start - longest) / Math.max(1, frames - 1);
    slowSlides = each > 30 || frames < 4 ? slowSlides + 1 : 0;
    if (slowSlides >= 2) markSlow();
  };
  requestAnimationFrame(step);
}

function Widening() {
  const [collapsed, setCollapsed] = useState(menuCollapsed);
  const change = (next) => {
    menuCollapsed = next;
    setCollapsed(next);
    watchSlide();
  };
  return (
    <div className={`${collapsed ? "w-[50px]" : "w-[240px]"} h-full transition-[width] duration-300`}>
      <AppSidebar collapsed={collapsed} setCollapsed={change} />
    </div>
  );
}

function Sliding({ phone = false }) {
  const [open, setOpen] = useState(!phone && !menuCollapsed);
  const [ready, setReady] = useState(open); // drawn ahead, once the page has settled, so a tap has nothing to wait for

  useEffect(() => {
    const draw = () => setReady(true);
    if (!window.requestIdleCallback) {
      const t = setTimeout(draw, 1200);
      return () => clearTimeout(t);
    }
    const id = requestIdleCallback(draw, { timeout: 2500 });
    return () => cancelIdleCallback(id);
  }, []);

  useEffect(() => {
    if (!phone || !open) return;
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phone, open]);

  const change = (next) => {
    if (!phone) menuCollapsed = !next;
    if (ready) return setOpen(next);
    // tapped before it was drawn: put it beside the screen first, then slide it in
    setReady(true);
    requestAnimationFrame(() => requestAnimationFrame(() => setOpen(next)));
  };
  const close = () => change(false);

  return (
    <div className={`relative z-40 h-full shrink-0 ${open && !phone ? "w-[240px]" : "w-[50px]"}`}>
      <div className="h-full w-[50px]">
        <AppSidebar collapsed setCollapsed={() => change(!open)} />
      </div>
      {ready && (
        <>
          {phone && (
            <div
              aria-hidden
              onClick={close}
              className={`absolute inset-y-0 left-0 w-screen bg-black/35 transition-[opacity,visibility] duration-200 motion-reduce:transition-none ${
                open ? "visible opacity-100" : "invisible opacity-0"}`}
            />
          )}
          {/* closed, it waits painted beside the screen: opening only moves it (inert: no focus, clicks or screen reader) */}
          <div
            inert={!open}
            className={`absolute inset-y-0 left-0 w-[240px] max-w-[85vw] transition-[translate] duration-[220ms] ease-out will-change-[translate] motion-reduce:transition-none ${
              phone && open ? "shadow-xl" : ""} ${open ? "translate-x-0" : "-translate-x-full"}`}
          >
            <AppSidebar collapsed={false} setCollapsed={close} onNavigate={phone ? close : undefined} />
          </div>
        </>
      )}
    </div>
  );
}
