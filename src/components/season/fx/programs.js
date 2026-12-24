// What the particles do in each loading scene (rich devices). `q(selector)` is where something in the scene is now,
// so smoke really comes out of the engine and sparkles really follow the broom. Times are seconds, in step with the
// animations in scenes/scenes.css.
import { DROP, GLINT, GLOW, PAPER, PETAL, SHARD, SMOKE, SPARK, pick, rand } from "./engine";

const every = (dt, perSecond) => { const n = dt * perSecond; return Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); };
const times = (n, fn) => { for (let i = 0; i < n; i++) fn(i); };
const once = () => { const done = new Set(); return (key, now) => now && !done.has(key) && done.add(key); };

/** One rocket of a firework show: call it with the burst point; `flash` lights the clouds behind. */
export function burst(e, x, y, color, power = 1) {
  const n = Math.round(110 * power), v = 330 * power, two = pick(["#ffffff", "#ffe9b0", color]);
  e.add({ x, y, kind: GLOW, color, life: 0.45, size: [260 * power, 420 * power], alpha: 0.5 });
  times(n, (i) => {
    const a = (i / n) * 6.283 * 3 + rand(0, 0.2), s = v * (0.35 + 0.65 * Math.sqrt(Math.random()));
    e.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 120, drag: 1.7, kind: SPARK, color: i % 4 ? color : two, life: rand(0.9, 1.6), size: [30 * power, 12], alpha: 1 });
    if (i % 5 === 0) e.add({ x, y, vx: Math.cos(a) * s * 0.9, vy: Math.sin(a) * s * 0.9, g: 90, drag: 1.5, kind: GLINT, color: two, life: rand(1.2, 2), size: [4, rand(16, 30)] });
  });
}
export function confetti(e, x, y, vx, vy, colors, n = 14) {
  times(n, () => e.add({ x, y, vx: vx * rand(0.45, 1.1) + rand(-90, 90), vy: vy * rand(0.5, 1.1), g: 520, drag: 1.1, wind: 90, kind: PAPER, color: pick(colors), life: rand(2.2, 3.8), size: [rand(12, 20), 14], spin: rand(-9, 9) }));
}
const puff = (e, x, y, color, size, more = {}) => e.add({ x: x + rand(-5, 5), y: y + rand(-4, 4), vx: rand(-14, 14), vy: rand(-22, 4), drag: 0.6, kind: SMOKE, color, life: rand(1.1, 2.2), size: [size * 0.4, size * rand(1, 1.5)], alpha: 0.5, spin: rand(-0.4, 0.4), ...more });

export const PROGRAMS = {
  haunt: () => {
    const first = once();
    return ({ e, q, dt, t, u }) => {
      const tail = q(".fg-tail", 0.06, 0.62);
      if (tail && t < 3.6 && tail.x > -80) times(every(dt, 110), () => e.add({ x: tail.x + rand(-8, 14), y: tail.y + rand(-16, 16), vx: rand(-130, -20), vy: rand(-30, 60), g: 70, drag: 1.2, kind: Math.random() < 0.4 ? GLINT : GLOW, color: pick(["#ffe27a", "#c08bff", "#9bffb0", "#ff9d45"]), life: rand(0.7, 1.7), size: [rand(7, 20) * u, 2] }));
      times(every(dt, 9), () => e.add({ x: rand(0, e.w), y: e.h + 10, vx: rand(-14, 14), vy: rand(-90, -40), wind: 40, kind: GLOW, color: "#ff8a2a", life: rand(2, 4), size: [rand(5, 11), 3], alpha: 0.85 }));
      if (first("boo", t > 2.5)) times(26, (i) => puff(e, e.w / 2 + rand(-60, 60), e.h * 0.62, "#c9d0ff", 190 * u, { vx: Math.cos(i) * 150, vy: Math.sin(i) * 60 - 20, alpha: 0.34 }));
    };
  },
  space: (event) => {
    const lander = event.id === "space-day", rocket = event.id === "birthday-rocket";
    const first = once();
    return ({ e, q, dt, t, u }) => {
      if (lander) {
        const p = q(".fg-lander", 0.5, 0.68), ground = q(".fg-lander-ground", 0.5, 1);
        if (p && t < 2.25) times(every(dt, 130), () => e.add({ x: p.x + rand(-6, 6) * u, y: p.y, vx: rand(-26, 26), vy: rand(260, 420), drag: 1.4, kind: GLOW, color: pick(["#9fd0ff", "#ffffff", "#5aa9ff"]), life: rand(0.14, 0.34), size: [26 * u, 6], alpha: 0.8 }));
        if (ground && t > 1.25 && t < 2.5) times(every(dt, 150), () => { const s = Math.random() < 0.5 ? -1 : 1; puff(e, ground.x + s * rand(10, 40) * u, ground.y - 4, pick(["#b9bccb", "#8f93a8", "#d8dae4"]), 90 * u, { vx: s * rand(120, 420), vy: rand(-60, -4), drag: 2, life: rand(1, 2.1), alpha: 0.42 }); if (Math.random() < 0.35) e.add({ x: ground.x + s * 20, y: ground.y - 4, vx: s * rand(120, 420), vy: rand(-240, -60), g: 260, kind: GLOW, color: "#e9e6da", life: rand(0.6, 1.3), size: [4, 2] }); });
        return;
      }
      if (rocket) {
        const p = q(".sc-hero .sc-free", 0.5, 0.86);
        if (p && t < 4) times(every(dt, t < 1.9 ? 150 : 60), () => { e.add({ x: p.x + rand(-9, 9) * u, y: p.y, vx: rand(-30, 30), vy: rand(240, 430), drag: 1.5, kind: GLOW, color: pick(["#fff2a6", "#ffa52e", "#ff6a2b"]), life: rand(0.2, 0.5), size: [34 * u, 8], alpha: 0.85 }); if (t < 2.2) puff(e, p.x + rand(-10, 10), p.y + 46 * u, pick(["#ffd9c2", "#c9a0b0", "#8a6a96"]), 110 * u, { vy: rand(20, 90), vx: rand(-40, 40), life: rand(1.2, 2.4), alpha: 0.32 }); });
      }
      if (first("glints", t > 0.5)) times(26, () => e.add({ x: rand(0, e.w), y: rand(0, e.h * 0.7), kind: GLINT, color: pick(["#ffffff", event.accent]), life: rand(1.5, 4), size: [rand(8, 30), 6], alpha: 0.9 }));
      times(every(dt, 5), () => e.add({ x: rand(0, e.w), y: rand(0, e.h * 0.6), vx: rand(-420, -260), vy: rand(120, 200), kind: SPARK, color: "#dfeaff", life: rand(0.4, 0.8), size: [44, 20], alpha: 0.75 }));
    };
  },
  city: (event) => {
    const show = [[0.18, 0.2, 1.05], [0.82, 0.16, 1.35], [0.34, 0.1, 1.7], [0.7, 0.32, 2], [0.1, 0.4, 2.3], [0.9, 0.42, 2.55], [0.26, 0.24, 2.85], [0.76, 0.12, 3.1], [0.5, 0.08, 3.3]];
    const colors = ["#ffd97a", "#ff6f8d", "#7fd8ff", "#ffffff", "#b99bff", "#8dffb0"];
    const first = once();
    return ({ e, dt, t, u, light }) => {
      show.forEach(([fx, fy, at], i) => {
        const x = fx * e.w, y = fy * e.h, k = (t - at + 0.5) / 0.5, color = colors[(i + event.name.length) % colors.length];
        if (k > 0 && k < 1) times(every(dt, 90), () => e.add({ x: x + rand(-2, 2) + (1 - k) * 22, y: e.h * 0.86 + (y - e.h * 0.86) * (1 - (1 - k) ** 2), vx: rand(-14, 14), vy: rand(20, 90), g: 60, kind: GLOW, color: "#ffdf9a", life: rand(0.2, 0.5), size: [8, 2] }));
        if (first(i, t > at)) { burst(e, x, y, color, 0.8 + 0.45 * u); light(x, y, color); }
      });
    };
  },
  stadium: (event) => {
    const first = once();
    return ({ e, q, dt, t, u }) => {
      times(every(dt, 14), () => e.add({ x: rand(0, e.w), y: rand(e.h * 0.1, e.h * 0.7), vx: rand(-12, 12), vy: rand(-16, 8), kind: GLOW, color: "#fff7cf", life: rand(1.4, 3), size: [rand(3, 8), 3], alpha: 0.6 }));
      const ball = q(".mo-ball");
      if (ball && t > 1.45 && t < 2.15) times(every(dt, 80), () => puff(e, ball.x, ball.y, "#ffd9c9", 46 * u, { alpha: 0.24, life: 0.5 }));
      if (first("crash", t > 2.17)) {
        const c = q(".mo-crack") || { x: e.w / 2, y: e.h / 2 };
        e.add({ x: c.x, y: c.y, kind: GLOW, color: "#ffffff", life: 0.3, size: [520 * u, 700 * u], alpha: 0.6 });
        times(95, () => { const a = rand(0, 6.28), s = rand(80, 760) * u; e.add({ x: c.x + Math.cos(a) * 20, y: c.y + Math.sin(a) * 20, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 130, g: 980, drag: 0.4, kind: SHARD, color: pick(["#dff4ff", "#a9d4ee", "#ffffff"]), life: rand(1, 1.9), size: [rand(12, 46) * u, 18], spin: rand(-9, 9), alpha: 0.85 }); });
      }
      if (first("cheer", t > 2.6)) [0.12, 0.88].forEach((x) => confetti(e, e.w * x, e.h * 0.74, 0, -620 * u, event.colors, 34));
    };
  },
  stage: (event) => {
    const first = once();
    return ({ e, dt, t, u }) => {
      [1.5, 1.72, 2.3, 2.5].forEach((at, i) => { if (first(i, t > at)) { const left = i % 2 === 0; confetti(e, left ? e.w * 0.04 : e.w * 0.96, e.h * 0.95, (left ? 1 : -1) * e.w * 0.62, -e.h * 1.28, event.colors, 75); times(18, () => e.add({ x: left ? e.w * 0.04 : e.w * 0.96, y: e.h * 0.94, vx: (left ? 1 : -1) * rand(100, 700), vy: rand(-900, -300), g: 500, drag: 1, kind: SPARK, color: "#fff1b8", life: rand(0.4, 0.9), size: [40, 14] })); puff(e, left ? e.w * 0.05 : e.w * 0.95, e.h * 0.92, "#fff4e0", 220 * u, { alpha: 0.4 }); } });
      times(every(dt, 8), () => e.add({ x: rand(e.w * 0.2, e.w * 0.8), y: rand(0, e.h * 0.8), kind: GLINT, color: "#fff6c9", life: rand(0.6, 1.4), size: [6, rand(14, 30)] }));
    };
  },
  crane: (event) => {
    const first = once();
    return ({ e, q, dt, t, u }) => {
      const weld = q(".mo-floor-at");
      if (weld && t > 1.72 && t < 3.3) {
        const on = Math.sin(t * 41) > -0.55, side = t < 2.5 ? 0 : 1;
        const x = weld.x + (side ? 1 : -1) * weld.w * 0.46, y = weld.y + weld.h * 0.4;
        if (on) { e.add({ x, y, kind: GLOW, color: "#bfe3ff", life: 0.08, size: [rand(120, 210) * u, 60], alpha: 0.85 }); times(every(dt, 190), () => e.add({ x, y, vx: rand(-210, 210), vy: rand(-280, 40), g: 760, drag: 0.4, floor: e.h - 6, kind: SPARK, color: pick(["#fff4c2", "#ffc15a", "#ff8a2a"]), life: rand(0.6, 1.5), size: [22 * u, 8] })); }
      }
      if (first("dust", weld && t > 1.74)) times(22, (i) => puff(e, weld.x + (i % 2 ? 1 : -1) * rand(0, weld.w / 2), weld.y + weld.h / 2, event.sky[0], 100 * u, { vx: (i % 2 ? 1 : -1) * rand(40, 190), alpha: 0.42 }));
      times(every(dt, 7), () => e.add({ x: rand(0, e.w), y: rand(e.h * 0.3, e.h), vx: rand(4, 26), vy: rand(-18, 4), kind: GLOW, color: event.accent, life: rand(2, 4), size: [rand(3, 7), 3], alpha: 0.4 }));
    };
  },
  meadow: (event) => {
    const first = once();
    return ({ e, dt, t, u }) => {
      times(every(dt, 16), () => e.add({ x: rand(0, e.w), y: rand(e.h * 0.35, e.h), vx: rand(6, 40), vy: rand(-34, -6), wind: 60, kind: GLOW, color: "#fff6c4", life: rand(2, 4), size: [rand(4, 13), 4], alpha: 0.75 }));
      times(every(dt, 13), () => e.add({ x: rand(-60, e.w * 0.8), y: -14, vx: rand(50, 150), vy: rand(50, 120), wind: 150, kind: PETAL, color: pick(event.colors), life: rand(4, 6), size: [rand(14, 26) * u, 16], spin: rand(-2.4, 2.4) }));
      if (first("bloom", t > 1.5)) times(90, (i) => { const a = (i / 90) * 6.283 * 2; e.add({ x: e.w / 2, y: e.h * 0.28, vx: Math.cos(a) * rand(120, 620) * u, vy: Math.sin(a) * rand(120, 520) * u, g: 120, drag: 1.2, wind: 120, kind: i % 4 ? PETAL : GLINT, color: pick(event.colors), life: rand(1.6, 3), size: [rand(14, 30) * u, 14], spin: rand(-5, 5) }); });
    };
  },
  river: () => {
    const first = once();
    const splash = (e, x, y, u) => { times(70, () => e.add({ x: x + rand(-24, 24) * u, y, vx: rand(-190, 190) * u, vy: rand(-560, -130) * u, g: 1050, drag: 0.3, kind: DROP, color: pick(["#dff5ff", "#9fdcff", "#ffffff"]), life: rand(0.6, 1.2), size: [rand(6, 20) * u, 6] })); times(8, () => puff(e, x, y, "#eefaff", 110 * u, { vy: rand(-120, -30), alpha: 0.4 })); };
    return ({ e, dt, t, u }) => {
      const vh = e.h / 100, y = e.h - 9 * vh;
      if (first("out", t > 1.44)) splash(e, e.w / 2 - 34 * vh, y, u);
      if (first("in", t > 2.66)) splash(e, e.w / 2 + 34 * vh, y, u);
      times(every(dt, 6), () => puff(e, rand(0, e.w), e.h - 15 * vh, "#ffffff", 240 * u, { vx: rand(6, 26), vy: rand(-8, 0), alpha: 0.13, life: rand(2.5, 4) }));
      times(every(dt, 10), () => e.add({ x: rand(0, e.w), y: rand(e.h * 0.86, e.h), kind: GLINT, color: "#ffffff", life: rand(0.4, 0.9), size: [4, rand(12, 26)], alpha: 0.9 }));
    };
  },
  monument: (event) => {
    const first = once();
    const last = [];
    return ({ e, q, dt, t, u }) => {
      if (event.building) [["#ff7d14", 0], ["#ffffff", 1], ["#128a10", 2]].forEach(([c, n]) => {
        const p = q(`.mo-j${n} svg`, 0.02, 0.55);
        if (!p) return;
        const from = last[n]; last[n] = p;
        if (!from || p.x < -160 || from.x > e.w + 60) return;
        const steps = Math.min(26, Math.ceil(Math.hypot(p.x - from.x, p.y - from.y) / (13 * u))); // an even ribbon, however fast it flies
        times(steps, (i) => { const k = i / steps; puff(e, from.x + (p.x - from.x) * k, from.y + (p.y - from.y) * k, c, 86 * u, { vx: rand(-16, 6), vy: rand(-7, 7), life: rand(2, 3.2), alpha: 0.5, drag: 1 }); });
      });
      else times(every(dt, 26), () => e.add({ x: rand(0, e.w), y: -16, vx: rand(-20, 20), vy: rand(90, 170), wind: 80, kind: PETAL, color: pick(["#ff8a1f", "#ffc21f", "#ff6a2b", "#ffb347"]), life: rand(4, 6), size: [rand(14, 24) * u, 16], spin: rand(-2.6, 2.6) }));
      if (first("light", t > 0.4)) times(20, () => e.add({ x: rand(e.w * 0.2, e.w * 0.8), y: rand(0, e.h * 0.4), kind: GLINT, color: "#fff6d8", life: rand(1.6, 3.6), size: [6, rand(16, 34)], alpha: 0.8 }));
    };
  },
  board: (event) => {
    const first = once();
    return ({ e, q, dt, t, u }) => {
      const plane = q(".mo-plane");
      if (plane && t > 0.9 && t < 3.5) times(every(dt, 46), () => e.add({ x: plane.x, y: plane.y, vx: rand(-14, 14), vy: rand(-8, 22), kind: Math.random() < 0.4 ? GLINT : GLOW, color: pick(["#ffffff", event.accent]), life: rand(0.5, 1.2), size: [rand(5, 14), 2], alpha: 0.9 }));
      if (first("dust", t > 1.45)) times(34, (i) => puff(e, e.w / 2 + rand(-80, 80) * u, e.h * 0.28 + rand(-40, 40) * u, "#f4f6ee", 150 * u, { vx: Math.cos(i) * 190, vy: Math.sin(i) * 90, alpha: 0.3 }));
      times(every(dt, 12), () => e.add({ x: rand(0, e.w), y: rand(0, e.h), vx: rand(-6, 6), vy: rand(10, 34), kind: GLOW, color: "#ffffff", life: rand(1.4, 3), size: [rand(2, 5), 2], alpha: 0.5 }));
    };
  },
  sky: (event) => {
    const first = once();
    return ({ e, dt, t, u }) => {
      if (t < 1.5) times(every(dt, 26), () => { const s = Math.random() < 0.5 ? -1 : 1; puff(e, e.w / 2 + s * rand(40, 160), e.h * rand(0.2, 0.8), "#ffffff", 420 * u, { vx: s * rand(260, 760), vy: rand(40, 200), life: rand(0.8, 1.4), alpha: 0.42 }); });
      if (first("cheer", t > 1.7)) confetti(e, e.w / 2, e.h * 0.42, 0, -560 * u, event.colors, 90);
      times(every(dt, 10), () => e.add({ x: rand(0, e.w), y: rand(0, e.h), vx: rand(10, 40), vy: rand(-22, -4), kind: GLOW, color: "#fff9d8", life: rand(1.6, 3), size: [rand(4, 14), 4], alpha: 0.7 }));
    };
  },
};
/** Soft backdrop of each scene: [kind, colours] */
export const BACKS = {
  haunt: () => ["moon", ["#ffd98a", "#2a1450", "#000000"]],
  space: (ev) => ["nebula", [ev.colors[0], ev.sky[1], ev.accent]],
  city: (ev) => ["night", [ev.accent, ev.sky[1], ev.sky[2]]],
  stadium: (ev) => ["beams", [ev.accent, ev.sky[1], ev.sky[2]]], stage: (ev) => ["beams", [ev.accent, ev.sky[1], ev.sky[2]]],
  meadow: () => ["day", ["#fff3c4", "#ffffff", "#ffffff"]], sky: () => ["day", ["#fff3c4", "#ffffff", "#ffffff"]], monument: () => ["day", ["#ffe9b8", "#ffffff", "#ffffff"]],
  crane: (ev) => ["day", [ev.accent === "#1c1c1c" ? "#fff6c9" : ev.accent, "#ffffff", "#ffffff"]], river: () => ["water", ["#fff1c9", "#ffffff", "#ffffff"]],
};
