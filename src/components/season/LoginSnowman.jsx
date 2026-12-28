"use client";

import { useEffect, useRef } from "react";
import { useFxLite } from "@/lib/fxQuality";
import { useSeason } from "./SeasonControls";

/**
 * Snowman on the login page.
 *  - looks at the mouse, or at the field being filled in
 *  - password typed as dots: leans over and points at the field, trying to read it
 *  - password shown: covers his eyes, but typing tempts him: a small gap, then a proper
 *    look with one eye, and he hides quickly when you stop typing or the mouse comes near.
 *    Timing and eye are different each time.
 *  - wrong login: sad
 * On weak devices he does all of this too, but stands still (and costs nothing) while there is nothing to react to.
 * Only told how many characters there are, never the password itself.
 */
const REST = { lx: 46, ly: 100, rx: 154, ry: 100, lean: 0, lidL: 0, lidR: 0, ex: 0, ey: 0, turn: 1, mouth: 1, think: 0 };
const between = (a, b) => a + Math.random() * (b - a);
const SHOULDER = { lx: 71, ly: 122, rx: 129, ry: 122 };
const HEAD = { x: 100, y: 78 };

export default function LoginSnowman({ formRef, field, passwordLength, showPassword, failed }) {
  const { inSeason, snow } = useSeason();
  const on = inSeason && snow;
  const lite = useFxLite();
  const svg = useRef(null);
  const live = useRef({ typedAt: -1e9 });
  const wake = useRef(null);

  useEffect(() => {
    Object.assign(live.current, { field, showPassword, failed, hasPassword: passwordLength > 0 });
    wake.current?.();
  }, [field, showPassword, failed, passwordLength]);
  useEffect(() => {
    if (passwordLength) { live.current.typedAt = performance.now(); wake.current?.(); }
  }, [passwordLength]);
  useEffect(() => {
    if (!on) return;
    const root = svg.current;
    const part = Object.fromEntries([...root.querySelectorAll("[data-p]")].map((n) => [n.dataset.p, n]));
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mouse = { x: null, y: null };
    const onMove = (e) => { mouse.x = e.clientX; mouse.y = e.clientY; wake.current(); };
    window.addEventListener("pointermove", onMove, { passive: true });
    let now = { ...REST };
    let raf = 0;
    let last = performance.now();
    let nap = 0; // weak device: standing still until something happens
    const drawn = new Map();
    const set = (name, attr, value) => { // only what changed is written, so a still snowman is not painted again
      const key = `${name} ${attr}`, v = String(value);
      if (drawn.get(key) === v) return;
      drawn.set(key, v);
      part[name].setAttribute(attr, v);
    };

    const toward = (x, y) => {
      const r = root.getBoundingClientRect();
      const dx = x - (r.left + ((HEAD.x + 50) / 260) * r.width), dy = y - (r.top + (HEAD.y / 240) * r.height);
      const d = Math.hypot(dx, dy) || 1;
      return { x: dx / d, y: dy / d, near: Math.min(1, d / 90) };
    };
    const fieldDir = (name) => {
      const r = formRef.current?.querySelector(`[name="${name}"]`)?.getBoundingClientRect();
      return r ? toward(Math.min(r.right - 30, r.left + r.width * 0.7), r.top + r.height / 2) : { x: -1, y: 0, near: 1 };
    };

    // Sneaking a look while his hands are over his eyes.
    // hide → tempted → gap → look → (caught) → hide
    let sneak = { stage: "hide", until: 0, side: "r", seen: 0 };
    const go = (stage, t, ms, more) => { sneak = { ...sneak, stage, until: t + ms, ...more }; };
    const stepSneak = (t, s) => {
      const typing = t - s.typedAt < 1000;
      const r = root.getBoundingClientRect();
      const watched = mouse.x !== null && mouse.x > r.left && mouse.x < r.right && mouse.y > r.top && mouse.y < r.bottom;
      const peeking = sneak.stage === "gap" || sneak.stage === "look";
      if (peeking && (!typing || watched)) return go("caught", t, between(700, 1300));
      if (sneak.stage === "hide") {
        // needs a new key press after he last looked
        if (t > sneak.until && typing && !watched && s.typedAt > sneak.seen) {
          go("tempted", t, between(150, 750), { side: Math.random() < 0.7 ? "r" : "l" });
        }
      } else if (t > sneak.until) {
        if (sneak.stage === "tempted") go("gap", t, between(250, 700));
        else if (sneak.stage === "gap") {
          if (Math.random() < 0.25) go("hide", t, between(200, 600), { seen: t }); // loses his nerve
          else go("look", t, between(700, 2000));
        } else go("hide", t, between(350, 1700), { seen: t });
      }
    };

    const frame = (t) => {
      raf = requestAnimationFrame(frame);
      if (lite && t - last < 30) return;
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      const s = live.current;
      const want = { ...REST };
      const covering = s.showPassword && s.hasPassword;
      const spying = !covering && !s.showPassword && s.hasPassword && t - s.typedAt < 2600;

      const dir = covering || spying || s.field === "password" ? fieldDir("password")
        : s.field === "loginId" ? fieldDir("loginId")
        : mouse.x === null ? { x: 0, y: 0, near: 0 } : toward(mouse.x, mouse.y);
      want.ex = dir.x * dir.near;
      want.ey = dir.y * dir.near;

      if (covering) {
        stepSneak(t, s);
        const { stage, side } = sneak;
        const out = side === "r" ? 1 : -1; // which way the slipping hand goes
        Object.assign(want, { lx: 88, ly: 76, rx: 112, ry: 76, lidL: 1, lidR: 1, mouth: 0.25, turn: 0.15 }); // head still, so the hands stay on the eyes
        const slip = (dx, dy, lid) => {
          want[`${side}x`] += dx * out;
          want[`${side}y`] += dy;
          want[side === "r" ? "lidR" : "lidL"] = lid;
        };
        if (stage === "tempted") want.lean = dir.x * 2.5;
        if (stage === "gap") {
          slip(4, 9, 0.62);
          Object.assign(want, { lean: dir.x * 4, mouth: 0 });
        }
        if (stage === "look") {
          slip(9, 21, 0.08);
          // the eye runs along the letters
          Object.assign(want, { lean: dir.x * 8, mouth: 0.9, turn: 0.35, ex: want.ex + (calm ? 0 : Math.sin(t / 150) * 0.3) });
        }
        if (stage === "caught") Object.assign(want, { lean: -dir.x * 6, mouth: -0.35, ex: -want.ex });
      } else if (spying) {
        // one hand shades the eyes, the other points: "what is that?"
        const jab = calm ? 0 : Math.sin(t / 130) * 5;
        const px = dir.x * (62 + jab), py = dir.y * (62 + jab);
        const left = dir.x <= 0;
        Object.assign(want, { lean: dir.x * 9, lidL: 0.28, lidR: 0.28, mouth: 0.1, think: 1 });
        if (left) Object.assign(want, { lx: SHOULDER.lx + px, ly: SHOULDER.ly + py, rx: 121, ry: 60 });
        else Object.assign(want, { rx: SHOULDER.rx + px, ry: SHOULDER.ry + py, lx: 79, ly: 60 });
      } else if (s.failed) {
        Object.assign(want, { lx: 58, ly: 146, rx: 142, ry: 146, mouth: -1, lidL: 0.3, lidR: 0.3, lean: calm ? 0 : Math.sin(t / 160) * 2.5 });
      } else if (!calm && !lite) {
        want.ry += Math.sin(t / 900) * 3;
        want.ly += Math.sin(t / 900 + 1) * 3;
        if (t % 9000 < 1500) { want.rx = 156 + Math.sin(t / 90) * 7; want.ry = 78; } // hello
      }
      if (!covering && t % 4300 < 130) want.lidL = want.lidR = 1; // blink

      const pace = !covering ? 13 : sneak.stage === "caught" ? 30 : sneak.stage === "gap" ? 7 : 11; // creeps out, snaps back
      const ease = calm ? 1 : 1 - Math.exp(-pace * dt);
      const lids = calm ? 1 : 1 - Math.exp(-26 * dt);
      const before = now;
      now = Object.fromEntries(Object.keys(now).map((k) => [k, now[k] + (want[k] - now[k]) * (k.startsWith("lid") ? lids : ease)]));

      set("body", "transform", `rotate(${now.lean.toFixed(2)} 100 190)`);
      // the whole head turns towards what he looks at: it tips from the neck, the face slides round
      const hx = now.ex * now.turn, hy = now.ey * now.turn;
      set("head", "transform", `translate(${(hx * 4).toFixed(2)} ${(hy * 2).toFixed(2)}) rotate(${(hx * 9).toFixed(2)} 100 104)`);
      set("face", "transform", `translate(${(100 + hx * 9).toFixed(2)} ${(hy * 6).toFixed(2)}) scale(${(1 - Math.abs(hx) * 0.16).toFixed(3)} 1) translate(-100 0)`);
      // carrot: long from the side, round and short from the front
      const nx = hx * 22, ny = hy * 13 + 1.5, nl = Math.hypot(nx, ny) || 1, wx = (-ny / nl) * 4, wy = (nx / nl) * 4;
      set("nose", "d", `M${(100 + wx).toFixed(1)} ${(81 + wy).toFixed(1)}L${(100 + nx).toFixed(1)} ${(81 + ny).toFixed(1)}L${(100 - wx).toFixed(1)} ${(81 - wy).toFixed(1)}Z`);
      for (const [side, cx] of [["L", 90], ["R", 110]]) {
        const open = 1 - now[`lid${side}`];
        set(`eye${side}`, "ry", (6.6 * Math.max(0.06, open)).toFixed(2));
        set(`pupil${side}`, "cx", (cx + now.ex * 3).toFixed(2));
        set(`pupil${side}`, "cy", (73 + now.ey * 2.6 * open).toFixed(2));
        set(`pupil${side}`, "ry", (3.5 * Math.max(0, open)).toFixed(2));
      }
      set("mouth", "d", `M90 ${(90 - now.mouth).toFixed(1)}Q100 ${(90 + now.mouth * 7).toFixed(1)} 110 ${(90 - now.mouth).toFixed(1)}`);
      for (const side of ["l", "r"]) {
        const hx = now[`${side}x`], hy = now[`${side}y`], sx = SHOULDER[`${side}x`], sy = SHOULDER[`${side}y`];
        // elbow bends outward when the hand comes in to the face
        const bend = Math.max(0, 46 - Math.hypot(hx - sx, hy - sy) * 0.6) * (side === "l" ? -1 : 1);
        set(`${side}Arm`, "d", `M${sx} ${sy}Q${((sx + hx) / 2 + bend).toFixed(1)} ${((sy + hy) / 2 + 8).toFixed(1)} ${hx.toFixed(1)} ${hy.toFixed(1)}`);
        const turn = (Math.atan2(hy - sy, hx - sx) * 180) / Math.PI + 90;
        set(`${side}Hand`, "transform", `translate(${hx.toFixed(1)} ${hy.toFixed(1)}) rotate(${turn.toFixed(1)})`);
      }
      // the pointing hand sticks a finger out
      set("lFinger", "opacity", spying && dir.x <= 0 ? 1 : 0);
      set("rFinger", "opacity", spying && dir.x > 0 ? 1 : 0);
      set("think", "opacity", now.think.toFixed(2));

      const still = !covering && !spying && !s.failed && Object.keys(now).every((k) => Math.abs(now[k] - before[k]) < 0.01);
      if (lite && still) {
        cancelAnimationFrame(raf);
        nap = setTimeout(() => wake.current?.(), 4300 - (t % 4300) + 10); // the next blink
      }
    };
    wake.current = () => {
      if (!nap) return;
      clearTimeout(nap);
      nap = 0;
      last = performance.now() - 33;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(nap);
      wake.current = null;
      window.removeEventListener("pointermove", onMove);
    };
  }, [on, lite, formRef]);

  if (!on) return null;
  const mitten = (side) => (
    <g key={side} data-p={`${side}Hand`}>
      <rect data-p={`${side}Finger`} x="-3" y="-20" width="6" height="14" rx="3" fill="#2f8f5b" opacity="0" />
      <circle r="10.5" fill="#2f8f5b" />
      <circle cx={side === "l" ? 8 : -8} cy="1" r="4.6" fill="#2f8f5b" />
      <rect x="-7.5" y="7" width="15" height="5.5" rx="2.5" fill="#fff4e6" />
    </g>
  );

  return (
    <div data-keep-colors="art" aria-hidden className="pointer-events-none fixed bottom-1 right-0 z-20 w-[130px] sm:w-[170px] lg:absolute lg:-left-10 lg:bottom-9 lg:right-auto lg:w-[225px]">
      <svg ref={svg} viewBox="-50 0 260 240" className="block h-auto w-full overflow-visible">
        <defs>
          <radialGradient id="login-snow" cx="0.34" cy="0.28" r="0.8">
            <stop offset="0" stopColor="#fff" />
            <stop offset="0.6" stopColor="#eef6fb" />
            <stop offset="1" stopColor="#b3cede" />
          </radialGradient>
        </defs>
        <ellipse cx="100" cy="232" rx="78" ry="9" fill="#f4fafd" stroke="#bfd6e4" />
        <g data-p="body">
          <g fill="url(#login-snow)" stroke="#a9c6d8">
            <circle cx="100" cy="189" r="43" />
            <circle cx="100" cy="128" r="33" />
          </g>
          <g fill="#2f3d48">
            <circle cx="100" cy="120" r="2.8" /><circle cx="100" cy="132" r="2.8" /><circle cx="100" cy="144" r="2.8" />
          </g>
          <g data-p="head">
          <circle cx="100" cy="78" r="27" fill="url(#login-snow)" stroke="#a9c6d8" />
          <g data-p="face">
            <ellipse data-p="eyeL" cx="90" cy="73" rx="6.2" ry="6.6" fill="#fff" stroke="#22303a" strokeWidth="1.5" />
            <ellipse data-p="eyeR" cx="110" cy="73" rx="6.2" ry="6.6" fill="#fff" stroke="#22303a" strokeWidth="1.5" />
            <ellipse data-p="pupilL" cx="90" cy="73" rx="3.3" ry="3.5" fill="#22303a" />
            <ellipse data-p="pupilR" cx="110" cy="73" rx="3.3" ry="3.5" fill="#22303a" />
            <path data-p="mouth" d="M90 89Q100 97 110 89" fill="none" stroke="#22303a" strokeWidth="2" strokeLinecap="round" />
            <path data-p="nose" d="M100 77L82 82L100 85Z" fill="#ee8432" />
            <circle cx="100" cy="81" r="4" fill="#ee8432" />
          </g>
          <g transform="rotate(-5 100 56)">
            <rect x="72" y="52" width="56" height="6.5" rx="3" fill="#26323b" />
            <rect x="82" y="22" width="36" height="32" rx="2" fill="#26323b" />
            <rect x="82" y="44" width="36" height="8" fill="#cf3a32" />
          </g>
          </g>
          <g stroke="#cf3a32" strokeLinecap="round" fill="none">
            <path d="M78 99Q100 113 122 99" strokeWidth="9" />
            <path d="M113 105L120 130" strokeWidth="8" />
          </g>
          <g fill="none" stroke="#7a5236" strokeWidth="5" strokeLinecap="round">
            <path data-p="lArm" /><path data-p="rArm" />
          </g>
          {["l", "r"].map(mitten)}
        </g>
        <g data-p="think" opacity="0">
          <circle cx="137" cy="50" r="3" fill="#fff" stroke="#a9c6d8" />
          <circle cx="146" cy="40" r="4.5" fill="#fff" stroke="#a9c6d8" />
          <rect x="140" y="4" width="66" height="28" rx="14" fill="#fff" stroke="#a9c6d8" />
          <g fill="#22303a"><circle cx="154" cy="18" r="3" /><circle cx="165" cy="18" r="3" /><circle cx="176" cy="18" r="3" /></g>
          <text x="185" y="24.5" fontSize="18" fontWeight="700" fill="#cf3a32">?</text>
        </g>
      </svg>
    </div>
  );
}
