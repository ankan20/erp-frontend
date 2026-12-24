"use client";

import { useEffect, useId, useRef, useSyncExternalStore } from "react";
import { Snowflake } from "lucide-react";

/**
 * Winter decoration for DataTable: snow falls above the table and settles on its
 * top edge. Drag the snowball along the snow to grow it; three balls make a snowman.
 * Takes no layout space, and only the snowball / snowman base catches the mouse.
 */

// Months the snow shows in (0 = January). Change this line to change the season.
const SNOW_MONTHS = [11, 0];

const HEIGHT = 110; // px of sky above the table
const COL = 4; // px per snow column
const MAX_DEPTH = 12;
const START_R = 5;
const TARGET_R = [13, 9.5, 7]; // base, middle, head
const OFF_KEY = "edox:snow-off";

// ─── on/off switch (per browser) + "first table on the page only"
const listeners = new Set();
const owners = [];
let off = null;
const notify = () => listeners.forEach((fn) => fn());
const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
function isOff() {
  if (off === null) {
    try { off = localStorage.getItem(OFF_KEY) === "1"; } catch { off = false; }
  }
  return off;
}
function toggleOff() {
  off = !isOff();
  try { localStorage.setItem(OFF_KEY, off ? "1" : "0"); } catch {}
  notify();
}
const inSeason = () => SNOW_MONTHS.includes(new Date().getMonth());

// Kept in memory so the snow and snowman survive moving between pages.
let saved = null;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function resample(src, n) {
  if (!src?.length) return new Float32Array(n);
  return Float32Array.from({ length: n }, (_, i) => src[Math.floor((i / n) * src.length)]);
}

function startSnow(canvas, handle) {
  const ctx = canvas.getContext("2d");
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let width = 0;
  let depth = new Float32Array(0);
  let flakes = [];
  let raf = 0;
  let last = 0;
  let onScreen = true;
  let drag = null;
  let hop = 0;

  // stage = finished balls (0–3); x = loose ball (or snowman when done); baseX = snowman
  const s = saved?.s ?? { stage: 0, r: START_R, fx: 0.12, baseFx: 0.12, spin: 0 };

  const depthAt = (x) => depth[clamp(Math.floor(x / COL), 0, depth.length - 1)] || 0;
  const newFlake = (anywhere) => ({
    x: Math.random() * width,
    y: anywhere ? Math.random() * HEIGHT : -4,
    r: 1 + Math.random() * 1.8,
    v: 18 + Math.random() * 22,
    sway: Math.random() * 6.28,
  });

  function resize() {
    const w = canvas.parentElement.clientWidth;
    if (!w || w === width) return;
    width = w;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr);
    canvas.height = HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    depth = resample(depth.length ? depth : saved?.depth, Math.ceil(w / COL) + 1);
    if (calm && !saved) depth.fill(7);
    flakes = calm ? [] : Array.from({ length: clamp(Math.round(w / 26), 8, 60) }, () => newFlake(true));
  }

  function settle(x, amount) {
    const c = Math.floor(x / COL);
    for (let k = -2; k <= 2; k++) {
      const i = c + k;
      if (i < 0 || i >= depth.length) continue;
      depth[i] = Math.min(MAX_DEPTH, depth[i] + amount * (1 - Math.abs(k) / 3));
    }
  }

  function smooth() {
    for (let i = 1; i < depth.length - 1; i++) {
      depth[i] += ((depth[i - 1] + depth[i + 1]) / 2 - depth[i]) * 0.02;
    }
  }

  // Move the ball, picking up the snow it passes over.
  function roll(toX) {
    const from = s.fx * width;
    const to = clamp(toX, 16, width - 16);
    if (s.stage === 3) {
      s.fx = s.baseFx = to / width;
      return;
    }
    const target = TARGET_R[s.stage];
    const a = Math.floor(Math.min(from, to) / COL);
    const b = Math.floor(Math.max(from, to) / COL);
    let taken = 0;
    for (let i = a; i <= b && a !== b; i++) {
      const bite = Math.max(0, depth[i] - 1.5) * 0.6;
      depth[i] -= bite;
      taken += bite * COL;
    }
    s.r = Math.min(target, Math.sqrt(s.r * s.r + taken / 7));
    s.spin += (to - from) / s.r;
    s.fx = to / width;
  }

  // A full-size ball becomes the next part of the snowman when let go.
  function release() {
    if (s.stage === 3 || s.r < TARGET_R[s.stage] - 0.05) return;
    if (s.stage === 0) s.baseFx = s.fx;
    s.stage += 1;
    s.r = START_R;
    hop = 1;
    const base = s.baseFx * width;
    s.fx = s.stage === 3 ? s.baseFx : (base + (base > width / 2 ? -44 : 44)) / width;
  }

  function ball(x, y, r) {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.65, "#f3f9fe");
    g.addColorStop(1, "#cfe2f1");
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 6.284);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "#a8c5db";
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  function dot(x, y, r, color) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 6.284);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function snowman() {
    if (!s.stage) return;
    const x = s.baseFx * width;
    const [r0, r1, r2] = TARGET_R;
    const y0 = HEIGHT - depthAt(x) * 0.5 - r0 + 1 - Math.sin(hop * Math.PI) * 7;
    const y1 = y0 - r0 - r1 + 5;
    const y2 = y1 - r1 - r2 + 4;
    const done = s.stage === 3;

    if (done) {
      ctx.strokeStyle = "#7a5236";
      ctx.lineWidth = 1.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (const d of [-1, 1]) {
        ctx.moveTo(x + d * 8, y1 - 1);
        ctx.lineTo(x + d * 18, y1 - 8);
        ctx.moveTo(x + d * 14.5, y1 - 5.5);
        ctx.lineTo(x + d * 18.5, y1 - 3.5);
      }
      ctx.stroke();
    }
    ball(x, y0, r0);
    if (s.stage > 1) ball(x, y1, r1);
    if (!done) return;
    ball(x, y2, r2);

    for (const dy of [-3, 1.5, 6]) dot(x, y1 + dy, 1, "#33414d");
    // scarf
    ctx.strokeStyle = "#d1453b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y2 + 1, r2 - 0.5, 0.45, 2.7);
    ctx.moveTo(x + 4, y2 + 6);
    ctx.lineTo(x + 6.5, y2 + 13);
    ctx.stroke();
    // face
    dot(x - 2.4, y2 - 1.8, 0.95, "#26323c");
    dot(x + 2.4, y2 - 1.8, 0.95, "#26323c");
    ctx.beginPath();
    ctx.moveTo(x, y2 - 0.5);
    ctx.lineTo(x + 6.5, y2 + 1);
    ctx.lineTo(x, y2 + 1.7);
    ctx.fillStyle = "#ef8a35";
    ctx.fill();
    // hat
    ctx.fillStyle = "#144664";
    ctx.fillRect(x - 8, y2 - r2 - 0.5, 16, 2);
    ctx.fillRect(x - 5, y2 - r2 - 9, 10, 9);
    ctx.fillStyle = "#d1453b";
    ctx.fillRect(x - 5, y2 - r2 - 3, 10, 2.2);
  }

  function draw() {
    ctx.clearRect(0, 0, width, HEIGHT);
    for (const f of flakes) {
      ctx.globalAlpha = clamp(f.y / 30, 0, 1) * 0.9;
      dot(f.x, f.y, f.r, "#a9cbe4");
    }
    ctx.globalAlpha = 1;

    // settled snow
    ctx.beginPath();
    ctx.moveTo(0, HEIGHT - depth[0]);
    for (let i = 1; i < depth.length; i++) ctx.lineTo(i * COL, HEIGHT - depth[i]);
    ctx.strokeStyle = "#b3cfe3";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.lineTo(width, HEIGHT);
    ctx.lineTo(0, HEIGHT);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, HEIGHT - MAX_DEPTH, 0, HEIGHT);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(1, "#dcebf6");
    ctx.fillStyle = g;
    ctx.fill();

    snowman();

    const ready = s.stage === 3 || s.stage > 0 || snowMean() > 2.5;
    const x = s.fx * width;
    const r = s.stage === 3 ? TARGET_R[0] : s.r;
    const y = HEIGHT - depthAt(x) * 0.5 - r + 1;
    if (ready && s.stage < 3) {
      ball(x, y, r);
      ctx.strokeStyle = "#bfd6e8";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.55, s.spin, s.spin + 1.7);
      ctx.stroke();
    }
    const hit = Math.max(r, 9);
    handle.style.display = ready ? "block" : "none";
    handle.style.width = handle.style.height = `${hit * 2}px`;
    handle.style.transform = `translate(${x - hit}px, ${Math.min(y, HEIGHT - hit) - hit}px)`;
    handle.title = s.stage === 3
      ? "Drag to move me. Double-click to build a new snowman."
      : "Drag me through the snow to build a snowman";
  }

  function snowMean() {
    let sum = 0;
    for (const d of depth) sum += d;
    return sum / (depth.length || 1);
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - last < 30) return; // about 30 fps is plenty
    const dt = Math.min(0.06, (now - last) / 1000);
    last = now;
    if (!width) return;
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.y += f.v * dt;
      f.sway += dt * 1.4;
      f.x += Math.sin(f.sway) * 9 * dt;
      if (f.y >= HEIGHT - depthAt(f.x)) {
        settle(f.x, f.r * 1.3);
        flakes[i] = newFlake(false);
      }
    }
    smooth();
    if (hop > 0) hop = calm ? 0 : Math.max(0, hop - dt * 2.5);
    draw();
  }

  function sync() {
    cancelAnimationFrame(raf);
    if (onScreen) raf = requestAnimationFrame(frame);
  }

  const localX = (e) => e.clientX - canvas.getBoundingClientRect().left;
  const down = (e) => {
    if (e.button) return;
    drag = { dx: localX(e) - s.fx * width };
    handle.setPointerCapture(e.pointerId);
    handle.style.cursor = "grabbing";
  };
  const move = (e) => { if (drag) roll(localX(e) - drag.dx); };
  const up = () => {
    if (!drag) return;
    drag = null;
    handle.style.cursor = "grab";
    release();
  };
  const again = () => {
    if (s.stage !== 3) return;
    settle(s.baseFx * width, 8);
    s.stage = 0;
    s.r = START_R;
  };
  const keepFocus = (e) => e.preventDefault(); // leave the table's keyboard focus alone

  handle.addEventListener("pointerdown", down);
  handle.addEventListener("pointermove", move);
  handle.addEventListener("pointerup", up);
  handle.addEventListener("pointercancel", up);
  handle.addEventListener("dblclick", again);
  handle.addEventListener("mousedown", keepFocus);
  const ro = new ResizeObserver(resize);
  ro.observe(canvas.parentElement);
  const io = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    sync();
  });
  io.observe(canvas);
  resize();
  sync();

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    io.disconnect();
    handle.removeEventListener("pointerdown", down);
    handle.removeEventListener("pointermove", move);
    handle.removeEventListener("pointerup", up);
    handle.removeEventListener("pointercancel", up);
    handle.removeEventListener("dblclick", again);
    handle.removeEventListener("mousedown", keepFocus);
    if (depth.length) saved = { depth, s };
  };
}

function SnowScene() {
  const canvasRef = useRef(null);
  const handleRef = useRef(null);
  useEffect(() => startSnow(canvasRef.current, handleRef.current), []);
  return (
    <>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      <div
        ref={handleRef}
        className="pointer-events-auto absolute left-0 top-0 hidden cursor-grab touch-none rounded-full"
      />
    </>
  );
}

/** Place inside a `relative` box, directly on top of the table. */
export default function TableSnow() {
  const id = useId();
  useEffect(() => {
    owners.push(id);
    notify();
    return () => {
      owners.splice(owners.indexOf(id), 1);
      notify();
    };
  }, [id]);
  const show = useSyncExternalStore(subscribe, () => owners[0] === id && inSeason(), () => false);
  const hidden = useSyncExternalStore(subscribe, isOff, () => false);
  if (!show) return null;

  return (
    <div
      data-table-snow
      className="pointer-events-none absolute inset-x-0 bottom-full z-[5] select-none print:hidden"
      style={{ height: HEIGHT }}
    >
      {!hidden && <SnowScene />}
      <button
        type="button"
        tabIndex={-1}
        onClick={toggleOff}
        onMouseDown={(e) => e.preventDefault()}
        aria-label={hidden ? "Turn snow on" : "Turn snow off"}
        title={hidden ? "Turn snow on" : "Turn snow off"}
        className="pointer-events-auto absolute bottom-0 right-1 cursor-pointer rounded-full p-0.5 text-[#5b8fb3] opacity-60 hover:opacity-100"
      >
        <Snowflake size={12} />
      </button>
    </div>
  );
}
