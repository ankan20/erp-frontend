"use client";

import { useEffect, useRef, useState } from "react";
import { fxQuality } from "@/lib/fxQuality";
import { scrolledBy } from "./scrolledBy";
import { useStepAside } from "./useStepAside";

const LIFE_MS = 13000;
const SIZES = { burst: [110, 130], fly: [34, 30] }; // px: smallest, and how much more
const rnd = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233 + 4.1) * 43758.5453; return v - Math.floor(v); };

function howMany() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return 0;
  const phone = window.innerWidth < 640;
  return fxQuality() === "rich" ? (phone ? 13 : 24) : phone ? 5 : 8;
}

/**
 * The day's little pieces cross the screen once, then this removes itself. Only transform and
 * opacity move (over the loading screen, then under every dialog and menu), so the browser runs it apart from the page's own work, and it never takes a click.
 */
export default function Flock({ event, sprites, flap, intro }) {
  const [count, setCount] = useState(howMany);
  const [rich] = useState(() => fxQuality() === "rich");
  const sky = useRef(null);
  const layer = useRef(null);
  useStepAside(layer, !rich && !intro);
  useEffect(() => {
    const t = setTimeout(() => setCount(0), LIFE_MS);
    // hidden tab: hold still
    const hold = () => document.documentElement.toggleAttribute("data-ev-hold", document.hidden);
    document.addEventListener("visibilitychange", hold);
    // the page is scrolled: they go along
    const tops = new WeakMap();
    let y = 0;
    const onScroll = (e) => {
      y -= scrolledBy(e, tops) * 0.8;
      if (sky.current) sky.current.style.transform = `translate3d(0, ${y}px, 0)`;
    };
    window.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => {
      clearTimeout(t);
      window.removeEventListener("scroll", onScroll, { capture: true });
      document.removeEventListener("visibilitychange", hold);
      document.documentElement.removeAttribute("data-ev-hold");
    };
  }, []);
  if (!count) return null;
  const motions = [event.motion].flat();
  return (
    <div ref={layer} aria-hidden data-decor={intro ? undefined : ""} data-keep-colors="art" className={`ev-flock ${rich ? "" : "ev-lite"} pointer-events-none fixed inset-0 overflow-hidden print:hidden ${intro ? "z-[10001]" : "z-[45]"}`}>
      <div ref={sky} className="absolute inset-0">
      {Array.from({ length: count }, (_, i) => {
        const motion = motions[i % motions.length];
        const [least, more] = SIZES[motion] || [20, 22];
        const [top, spread] = motion === "burst" ? [4, 46] : [6, 78];
        return (
        <span
          key={i}
          className={`ev-p ev-${motion}`}
          style={{
            "--x": `${((i + rnd(i, 1)) / count) * 96}%`,
            "--y": `${top + rnd(i, 2) * spread}%`,
            // strong devices get depth: a few large ones close to you, out of focus
            "--s": `${Math.round((least + rnd(i, 3) * more) * (rich && i % 8 === 7 ? 2.6 : 1.15))}px`,
            "--dx": `${Math.round((rnd(i, 4) - 0.5) * 120)}px`,
            "--r": `${Math.round((rnd(i, 5) - 0.5) * (motion === "fall" ? 540 : 50))}deg`,
            animationDelay: `${(rnd(i, 6) * 5).toFixed(2)}s`,
            animationDuration: `${(motion === "burst" ? 1.9 : 5.5 + rnd(i, 7) * 2.4).toFixed(2)}s`,
          }}
        >
          <svg viewBox="0 0 32 32" overflow="visible" className={flap && !(event.id === "halloween" && i % sprites.length === 2) ? "ev-flap" : undefined} style={rich && i % 8 === 7 ? { filter: "blur(2.5px)", opacity: 0.8 } : flap ? { animationDelay: `${-rnd(i, 8) * 0.4}s` } : undefined}>{sprites[i % sprites.length]}</svg>
        </span>
        );
      })}
      </div>
    </div>
  );
}
