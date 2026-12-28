// Mischief with the character of the day: poke it, pick it up and throw it, double-click to squash it.
// Poke it three times and it leaves in its own way, then finds its way back (EXITS).
// Same manners as the snow (snowEngine.js): only listeners on the window, and a press on a button, link or field
// under the character always goes to that control. Frames are only drawn while it is held or in the air.
const CONTROL = "button,a,input,select,textarea,label,[role=button],[role=option],[role=menuitem],[role=tab],[contenteditable=true],[role=dialog],[role=alertdialog],.fixed.inset-0";
/** Does a click here mean something to the page? Buttons and fields, and also rows, tiles and charts. */
export function isControl(el) {
  if (!el?.closest) return false;
  return !!el.closest(CONTROL) || !!el.closest("table,canvas,[draggable=true]") || getComputedStyle(el).cursor === "pointer";
}
const GRAVITY = 2700;
const HOP = "cubic-bezier(.3, 1.4, .5, 1)";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// burst: what flies about · out / back: how it goes and returns (transform and opacity only)
const EXITS = {
  poof: { burst: "smoke", out: [[{ transform: "none", opacity: 1 }, { transform: "scale(1.35)", opacity: 0 }], 260], away: 1100,
    back: [[{ transform: "translate3d(-88vw, -46vh, 0) rotate(-12deg)", opacity: 1 }, { transform: "translate3d(-52vw, -20vh, 0) rotate(9deg)", offset: 0.4 }, { transform: "translate3d(-18vw, -34vh, 0) rotate(-7deg)", offset: 0.75 }, { transform: "none" }], 2300, "ease-in-out"] },
  shutdown: { burst: "stars", out: [[{ transform: "none" }, { transform: "rotate(-5deg)", offset: 0.1 }, { transform: "rotate(6deg)", offset: 0.2 }, { transform: "rotate(-7deg)", offset: 0.3 }, { transform: "rotate(5deg)", offset: 0.4 }, { transform: "rotate(0)", offset: 0.55 }, { transform: "translate3d(0, 34px, 0) rotate(88deg)" }], 1100], away: 900,
    back: [[{ transform: "translate3d(0, 34px, 0) rotate(88deg)" }, { transform: "rotate(-8deg)", offset: 0.7 }, { transform: "none" }], 700] },
  trapdoor: { burst: "smoke", out: [[{ transform: "none" }, { transform: "translate3d(0, -22px, 0)", offset: 0.35 }, { transform: "translate3d(0, 150%, 0) scale(.9, 1.2)" }], 620, "ease-in"], away: 1200,
    back: [[{ transform: "translate3d(0, 150%, 0)" }, { transform: "translate3d(0, 60%, 0)", offset: 0.3 }, { transform: "translate3d(0, 60%, 0)", offset: 0.5 }, { transform: "none" }], 1500] },
  moult: { burst: "sprites", out: [[{ transform: "none" }, { transform: "rotate(360deg) scale(.7)" }, { transform: "translate3d(-30px, -112vh, 0) rotate(380deg) scale(.7)" }], 1300, "ease-in"], away: 700,
    back: [[{ transform: "translate3d(-40vw, -100vh, 0)" }, { transform: "translate3d(-22vw, -40vh, 0) rotate(12deg)", offset: 0.5 }, { transform: "none" }], 1700, "ease-out"] },
  drift: { burst: null, out: [[{ transform: "none" }, { transform: "translate3d(-60px, -40vh, 0) rotate(200deg)", offset: 0.4 }, { transform: "translate3d(40px, -115vh, 0) rotate(560deg) scale(.5)" }], 2400, "ease-in"], away: 500,
    back: [[{ transform: "translate3d(0, -110vh, 0) rotate(-9deg)" }, { transform: "translate3d(-18px, -70vh, 0) rotate(8deg)", offset: 0.35 }, { transform: "translate3d(14px, -32vh, 0) rotate(-7deg)", offset: 0.7 }, { transform: "none" }], 2600, "linear"] },
  balloon: { burst: "sprites", out: [[{ transform: "none" }, { transform: "scale(1.25)", offset: 0.35 }, { transform: "scale(1.2)", offset: 0.45 }, { transform: "scale(1.7)", offset: 0.93, opacity: 1 }, { transform: "scale(1.9)", opacity: 0 }], 1100], away: 1000,
    back: [[{ transform: "translate3d(0, 120%, 0)", opacity: 1 }, { transform: "none" }], 500, HOP] },
  wilt: { burst: null, out: [[{ transform: "none" }, { transform: "rotate(16deg) scale(1, .8)", offset: 0.5 }, { transform: "scale(1.15, .12)" }], 1200, "ease-in"], away: 900,
    back: [[{ transform: "scale(1.15, .12)" }, { transform: "scale(.88, 1.25)", offset: 0.7 }, { transform: "none" }], 900] },
  blast: { burst: "smoke", out: [[{ transform: "none" }, { transform: "scale(1.15, .8)", offset: 0.5 }, { transform: "translate3d(0, -118vh, 0) scale(.85, 1.25)" }], 700, "ease-in"], away: 900,
    back: [[{ transform: "translate3d(0, -118vh, 0) scale(.85, 1.25)" }, { transform: "scale(1.3, .6)", offset: 0.6 }, { transform: "scale(.94, 1.08)", offset: 0.8 }, { transform: "none" }], 650, "ease-in"] },
  pounce: { burst: "stars", out: [[{ transform: "none" }, { transform: "scale(1.2, .7)", offset: 0.3 }, { transform: "translate3d(-34vw, -42vh, 0) rotate(-26deg)", offset: 0.65 }, { transform: "translate3d(-78vw, 130%, 0) rotate(18deg)" }], 1200], away: 600,
    back: [[{ transform: "translate3d(20vw, 0, 0)" }, { transform: "translate3d(12vw, -20px, 0)", offset: 0.25 }, { transform: "translate3d(6vw, 0, 0)", offset: 0.5 }, { transform: "translate3d(2vw, -14px, 0)", offset: 0.75 }, { transform: "none" }], 900, "linear"] },
};

/** box = the fixed holder, body = what is drawn in it, who = { exit, last, back, ouch, wheee }, react = shows a line. */
export function startPlay({ box, body, who, react }) {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let busy = false, held = null, raf = 0, pokes = 0, pokedAt = 0, dead = false, hover = false;
  let x = 0, y = 0, turn = 0;
  const place = () => { box.style.transform = x || y || turn ? `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${turn.toFixed(1)}deg)` : ""; };
  const animate = (el, [frames, duration, easing = "ease-out"]) => el.animate(frames, { duration, easing, fill: "forwards" });
  const over = (e) => {
    const r = body.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return false;
    return !isControl(e.target);
  };

  async function leave() {
    busy = true;
    pokes = 0;
    const exit = EXITS[who.exit];
    react("wow", who.last, exit.burst);
    const out = animate(body, exit.out);
    await out.finished.catch(() => {});
    if (dead) return;
    await wait(exit.away);
    if (dead) return;
    const back = animate(body, exit.back);
    out.cancel();
    await back.finished.catch(() => {});
    back.cancel();
    if (dead) return;
    busy = false;
    react("happy", who.back);
  }
  function poke() {
    const now = performance.now();
    pokes = now - pokedAt < 1600 ? pokes + 1 : 1;
    pokedAt = now;
    if (calm) return react("wow", who.ouch[0]);
    if (pokes >= 3) return leave();
    react("wow", who.ouch[(pokes - 1) % who.ouch.length]);
    body.animate([{ transform: "scale(1)" }, { transform: "scale(1.16, .84) rotate(-5deg)" }, { transform: "scale(.94, 1.08) rotate(3deg)" }, { transform: "scale(1)" }], { duration: 380, easing: "ease-out" });
  }
  async function squash(text = who.ouch[0], burst = "stars") {
    react("sad", text, burst);
    await body.animate([{ transform: "scale(1)" }, { transform: "scale(1.5, .16)", offset: 0.12 }, { transform: "scale(1.45, .2)", offset: 0.62 }, { transform: "scale(.84, 1.2)", offset: 0.8 }, { transform: "scale(1)" }], { duration: 1300, easing: "ease-out" }).finished.catch(() => {});
  }
  async function goHome() {
    const from = box.style.transform || "none";
    x = y = turn = 0;
    place();
    await box.animate([{ transform: from }, { transform: "none" }], { duration: 650, easing: "cubic-bezier(.4, 0, .2, 1)" }).finished.catch(() => {});
    busy = false;
  }

  function fly(vx, vy) {
    busy = true;
    react("wow", who.wheee);
    const r = box.getBoundingClientRect();
    const left = x - r.left, right = x + window.innerWidth - r.right;
    let last = performance.now(), spin = vx * 0.35, landed = false;
    const step = (now) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      vy += GRAVITY * dt; x += vx * dt; y += vy * dt; turn += spin * dt;
      if (x < left || x > right) { x = Math.max(left, Math.min(right, x)); vx *= -0.6; spin *= -0.7; }
      if (y > 0) {
        const hit = vy;
        y = 0; vy *= -0.42; vx *= 0.62; spin *= 0.4; turn *= 0.4;
        if (!landed && hit > 1000) landed = true;
        if (Math.abs(vy) < 160) { turn = 0; place(); raf = 0; settle(landed); return; }
      }
      place();
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  async function settle(hard) {
    if (hard) await squash(who.ouch[1] || who.ouch[0]);
    if (!dead) await goHome();
  }

  const onDown = (e) => {
    if (e.button || busy || held || !over(e)) return;
    e.preventDefault(); // no text selection while playing
    held = { id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false, track: [], drag: e.pointerType !== "touch" && !calm };
  };
  const onMove = (e) => {
    if (!held) {
      if (e.pointerType === "touch") return;
      // it stands at the bottom edge: nothing to measure while the cursor is anywhere else
      const now = !busy && e.clientY > window.innerHeight - 240 && over(e);
      if (now !== hover) { hover = now; document.documentElement.style.cursor = now ? "grab" : ""; }
      return;
    }
    if (e.pointerId !== held.id || !held.drag) return;
    const dx = e.clientX - held.sx, dy = e.clientY - held.sy;
    if (!held.moved && Math.hypot(dx, dy) < 6) return;
    if (!held.moved) { held.moved = true; box.setAttribute("data-held", ""); document.documentElement.style.cursor = "grabbing"; }
    held.track.push([e.timeStamp, e.clientX, e.clientY]);
    if (held.track.length > 5) held.track.shift();
    x = dx; y = Math.min(0, dy);
    turn = Math.max(-28, Math.min(28, (held.track.at(-1)[1] - held.track[0][1]) * 0.5));
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; place(); });
  };
  const onUp = (e) => {
    if (!held || e.pointerId !== held.id) return;
    const { moved, track } = held;
    held = null;
    box.removeAttribute("data-held");
    document.documentElement.style.cursor = "";
    hover = false;
    if (!moved) return e.type === "pointerup" ? poke() : undefined;
    const [a, b] = [track[0], track.at(-1)];
    const t = Math.max(0.016, (b[0] - a[0]) / 1000);
    cancelAnimationFrame(raf);
    const fast = e.timeStamp - b[0] < 90;
    const cap = (v) => Math.max(-1700, Math.min(1700, v)); // high enough to be fun, low enough to stay in view
    fly(fast ? cap((b[1] - a[1]) / t) : 0, fast ? cap((b[2] - a[2]) / t) : 0);
  };
  const onDouble = (e) => { if (!busy && !calm && over(e)) { pokes = 0; busy = true; squash().then(() => { busy = false; }); } };

  window.addEventListener("pointerdown", onDown, true);
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
  window.addEventListener("dblclick", onDouble);
  return {
    /** true while it should not duck away from the cursor */
    playing: () => busy || !!held,
    stop() {
      dead = true;
      cancelAnimationFrame(raf);
      document.documentElement.style.cursor = "";
      body.getAnimations().forEach((a) => a.cancel());
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("dblclick", onDouble);
    },
  };
}
