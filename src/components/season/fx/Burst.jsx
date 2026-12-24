"use client";

import { useEffect, useRef } from "react";
import { GLINT, GLOW, PETAL, SMOKE, SPARK, pick, rand, startParticles } from "./engine";
import { burst, confetti } from "./programs";

const many = (n, fn) => { for (let i = 0; i < n; i++) fn(i); };
const PLAYS = {
  // beside the character: approved, deleted, squashed
  sprites: (e, c) => { const x = e.w * 0.5, y = e.h * 0.72; confetti(e, x, y, 0, -640, c, 70); many(26, () => e.add({ x, y, vx: rand(-260, 260), vy: rand(-520, -120), g: 420, drag: 0.8, kind: GLINT, color: pick(c), life: rand(0.8, 1.7), size: [rand(16, 34), 4] })); },
  smoke: (e) => many(26, (i) => e.add({ x: e.w * 0.5, y: e.h * 0.78, vx: Math.cos(i) * rand(30, 190), vy: rand(-190, -10), drag: 1.6, kind: SMOKE, color: pick(["#d9d4e2", "#b8b0c8", "#f1eef6"]), life: rand(0.8, 1.7), size: [40, rand(120, 190)], alpha: 0.5 })),
  stars: (e) => many(34, (i) => { const a = i * 0.185; e.add({ x: e.w * 0.5, y: e.h * 0.74, vx: Math.cos(a) * rand(120, 330), vy: Math.sin(a) * rand(120, 330) - 130, g: 380, drag: 1, kind: i % 2 ? GLINT : SPARK, color: pick(["#ffd23f", "#fff1a8", "#ffb01f"]), life: rand(0.6, 1.3), size: [rand(20, 40), 8] }); }),
};
/** card pictures: what flies when the surprise is played; positions are parts of the picture */
const CARDS = {
  marigold: ({ e, once, t, c }) => { if (once(0, t > 0)) { confetti(e, e.w / 2, e.h * 0.4, 0, -620, c, 80); many(20, () => e.add({ x: e.w / 2 + rand(-40, 40), y: e.h * 0.26, vx: rand(-20, 20), vy: rand(-60, -20), kind: SMOKE, color: "#ffffff", life: rand(1.4, 2.4), size: [14, rand(60, 110)], alpha: 0.3 })); } },
  rocket: ({ e, q, dt, t }) => {
    const p = q(".cs-burn", 0.5, 0.08), k = e.w / 480;
    if (p && t > 0.1 && t < 3 && p.y > -60) many(Math.ceil(dt * 170), () => {
      e.add({ x: p.x + rand(-12, 12) * k, y: p.y + 30 * k, vx: rand(-40, 40), vy: rand(300, 520), drag: 1.3, kind: GLOW, color: pick(["#fff2a6", "#ffa52e", "#ff6a2b"]), life: rand(0.2, 0.5), size: [52 * k, 12], alpha: 0.85 });
      e.add({ x: p.x + rand(-20, 20) * k, y: Math.min(e.h * 0.86, p.y + 130 * k), vx: rand(-230, 230) * (t < 1.3 ? 1 : 0.2), vy: rand(-30, 50), drag: 1.5, kind: SMOKE, color: pick(["#ffe6d6", "#d9b6b0", "#a98a9c"]), life: rand(1.2, 2.6), size: [50 * k, rand(130, 230) * k], alpha: 0.42 });
    });
  },
  butterfly: ({ e, dt, t, c }) => { if (t < 1.6) many(Math.ceil(dt * 90), () => e.add({ x: e.w / 2 + rand(-70, 70), y: e.h * 0.56, vx: rand(-130, 130), vy: rand(-560, -220), g: 260, drag: 0.7, kind: Math.random() < 0.6 ? GLINT : GLOW, color: pick([...c, "#fff6b8"]), life: rand(1, 2.2), size: [rand(8, 28), 4] })); },
  garden: ({ e, once, dt, t, c }) => { if (t > 0.4 && t < 1.7) many(Math.ceil(dt * 90), () => e.add({ x: e.w * rand(0.36, 0.44), y: e.h * 0.26, vx: rand(10, 90), vy: rand(20, 120), g: 700, kind: 7, color: "#bfeaff", life: rand(0.5, 0.9), size: [9, 6] })); if (once(0, t > 1)) many(70, (i) => e.add({ x: e.w / 2 + rand(-90, 90), y: e.h * 0.45, vx: Math.cos(i) * rand(60, 330), vy: rand(-420, -60), g: 170, drag: 1, wind: 130, kind: PETAL, color: pick(c), life: rand(2, 3.6), size: [rand(14, 28), 14], spin: rand(-4, 4) })); },
  starlight: ({ e, once, dt, t }) => { if (t < 1) many(Math.ceil(dt * 120), () => { const k = Math.min(1, t); e.add({ x: e.w * (0.96 - k * 0.9) + rand(-8, 8), y: e.h * (0.04 + k * 0.4), vx: rand(20, 90), vy: rand(-40, 20), kind: GLINT, color: pick(["#ffffff", "#ffe9ad", "#c9a6ff"]), life: rand(0.6, 1.5), size: [rand(8, 24), 2] }); }); if (once(0, t > 1.9)) many(50, () => e.add({ x: rand(0, e.w), y: rand(0, e.h * 0.7), kind: GLINT, color: pick(["#ffffff", "#ffe9ad"]), life: rand(1, 2.6), size: [4, rand(16, 38)] })); },
  highrise: ({ e, once, t }) => { [[0.17, 0.18, "#ffd06b"], [0.84, 0.14, "#8fc0ff"], [0.81, 0.36, "#ff9d8a"], [0.2, 0.41, "#ffffff"], [0.5, 0.08, "#b99bff"]].forEach(([x, y, c], i) => { if (once(i, t > 1.05 + i * 0.3)) burst(e, e.w * x, e.h * y, c, 0.62); }); },
  stadium: ({ e, once, t, c }) => { if (once(0, t > 0.24)) { e.add({ x: e.w * 0.69, y: e.h * 0.82, kind: GLOW, color: "#ffffff", life: 0.2, size: [200, 260], alpha: 0.8 }); many(24, () => e.add({ x: e.w * 0.69, y: e.h * 0.84, vx: rand(-90, 240), vy: rand(-320, -60), g: 700, kind: SMOKE, color: "#d9bd86", life: rand(0.5, 1), size: [14, 50], alpha: 0.5 })); } if (once(1, t > 1.1)) confetti(e, e.w / 2, e.h * 0.62, 0, -560, c, 90); },
  balloon: ({ e, once, t, c }) => { if (once(0, t > 0.1)) { confetti(e, e.w / 2, e.h * 0.8, 0, -520, c, 60); many(16, (i) => e.add({ x: e.w / 2, y: e.h * 0.86, vx: Math.cos(i) * 170, vy: rand(-50, 0), drag: 1.4, kind: SMOKE, color: "#f4efe0", life: rand(0.8, 1.6), size: [30, 120], alpha: 0.4 })); } },
  carnival: ({ e, once, t, c }) => { [[0.2, 0.16], [0.82, 0.12], [0.5, 0.06], [0.12, 0.4], [0.88, 0.36]].forEach(([x, y], i) => { if (once(i, t > 0.3 + i * 0.45)) burst(e, e.w * x, e.h * y, c[i % c.length], 0.6); }); },
};
/** One short burst of real pieces, filling its parent. `play` = sprites | smoke | stars, or a card key. */
export default function Burst({ play, colors, className = "" }) {
  const host = useRef(null);
  useEffect(() => {
    const seen = new Set(), found = {};
    const once = (k, now) => now && !seen.has(k) && seen.add(k);
    const root = host.current.parentElement;
    return startParticles(host.current, (e, dt, t) => {
      if (CARDS[play]) { const q = (sel, fx, fy) => { const el = (found[sel] ??= root.querySelector(sel)); return el && e.spot(el, fx, fy); }; CARDS[play]({ e, dt, t, c: colors, once, q }); return t < 3.4; }
      if (once("go", true)) PLAYS[play]?.(e, colors);
      return t < 0.2;
    });
  }, [play, colors]);
  return <div ref={host} aria-hidden className={`fx-host ${className}`} />;
}
