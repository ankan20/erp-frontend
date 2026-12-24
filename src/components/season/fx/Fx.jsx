"use client";

import { useEffect, useRef } from "react";
import { startBackdrop, startParticles } from "./engine";
import { BACKS, PROGRAMS } from "./programs";

/** Real light, smoke, fire and sparks over a loading scene. Only loaded on rich devices (lib/fxQuality.js). */
export default function Fx({ event, children }) {
  const back = useRef(null);
  const front = useRef(null);
  useEffect(() => {
    const root = front.current.parentElement;
    const found = {};
    const lights = []; // recent fireworks: { x, y, color, at }
    let now = 0;
    const setup = BACKS[event.scene]?.(event);
    let stopBack;
    if (setup) {
      stopBack = startBackdrop(back.current, setup[0], (t) => {
        now = t;
        const box = root.getBoundingClientRect(), H = box.height || 1, ratio = box.width / H;
        const hero = root.querySelector(".sc-moonbig, .sc-hero, .sc-people")?.getBoundingClientRect();
        const sun = hero ? [(hero.left + hero.width / 2 - box.left) / H, (hero.top + hero.height / 2 - box.top) / H, hero.height / 2 / H] : [ratio / 2, 0.25, 0.14];
        const look = { sun, colors: setup[1] };
        if (setup[0] === "night") {
          const near = [...lights].slice(-3); while (near.length < 3) near.unshift({ x: 0, y: 0, color: "#000000", at: -9 });
          look.lights = near.map((l) => [l.x / H, l.y / H, Math.max(0, 1 - (now - l.at) / 1.1) ** 2, 0]); look.tints = near.map((l) => l.color);
        }
        if (setup[0] === "beams") {
          const stage = event.scene === "stage", sway = Math.sin(t * 1.5) * 0.4;
          look.lights = stage ? [[ratio * 0.12, 1.05, ratio * (0.4 + sway), 0], [ratio * 0.88, 1.05, ratio * (0.6 - sway), 0], [0, 0, 0, 0]] : [[ratio * 0.02 + 0.08, 0.27, ratio * 0.5, 0.62], [ratio * 0.98 - 0.08, 0.27, ratio * 0.5, 0.62], [0, 0, 0, 0]];
          look.tints = ["#fff3cf", stage ? event.colors[1] : "#fff3cf", "#000000"];
        }
        return look;
      });
    }
    const play = PROGRAMS[event.scene]?.(event);
    const stopFront = play && startParticles(front.current, (e, dt, t) => {
      const q = (sel, fx, fy) => { const el = (found[sel]?.isConnected && found[sel]) || (found[sel] = root.querySelector(sel)); return el && e.spot(el, fx, fy); };
      play({ e, q, dt, t, u: Math.min(1.25, Math.max(0.5, e.h / 800)), light: (x, y, color) => lights.push({ x, y, color, at: now }) });
      return t < 6;
    });
    return () => { stopBack?.(); stopFront?.(); };
  }, [event]);
  return (
    <>
      <div ref={back} className="fx-host" />
      {children}
      <div ref={front} className="fx-host" />
    </>
  );
}
