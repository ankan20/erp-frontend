import { ACTION_EVENT } from "@/lib/dataSync";
import { fxQuality, markSlow } from "@/lib/fxQuality";
import { scrolledBy } from "./scrolledBy";

/**
 * Snow for the whole window. Flakes fall over every page and settle on the top edge of
 * tables and along the bottom of the screen.
 *
 *  - press on settled snow and drag: a snowball forms under the cursor and grows as it rolls
 *  - drag a ball anywhere and drop it on another one: it stays there; two make a snowman, three a big one with a scarf
 *  - a very large ball dropped on a snowman crushes him into a heap of snow
 *  - snowmen watch the cursor and react when something is saved, approved, rejected …
 *    (ACTION_EVENT); with no snowman around, one pops up from the snow for a moment
 *  - moving a ball carries whatever stands on it; double-click breaks it up
 *
 * Snow on a table is drawn on a small canvas placed inside the page's scrolling area, so the
 * browser moves it together with the table. Snowmen stand on the big window canvas (they may
 * overlap the header) and step over to the table's canvas while the page is scrolling.
 *
 * Weak devices ("lite") keep the settled snow and all the play, but draw only while something moves: with the page
 * at rest nothing runs except a look around once a second. Their falling flakes are a few CSS ones (SeasonRoot).
 * Strong ones watch their own speed and are switched to that mode when they cannot keep up.
 *
 * The canvas never catches the mouse. The window listeners take a press only when it is on
 * a ball or on snow, and never when a button, link or field is under settled snow.
 */
const COL = 4;            // px per snow column
const MAX_DEPTH = 13;
const START_DEPTH = 6;    // enough to play with straight away
const MIN_R = 9;
const MAX_R = 46;
const CRUSH_R = 32;       // a ball this big flattens a snowman
const MAX_HEAP = 48;
const MAX_BALLS = 15;
const GRAVITY = 1500;
const SINK = 0.72;        // how closely stacked balls sit together

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const CONTROL = "button,a,input,select,textarea,label,[role=button],[role=option],[role=menuitem],[contenteditable=true]";
// first match wins; url is the API path
const REACTIONS = [
  [/approve/i, { mood: "party", text: "Approved!" }],
  [/reject/i, { mood: "sad", text: "Rejected…" }],
  [/reback/i, { mood: "sad", text: "Sent back" }],
  [/cancel|reverse/i, { mood: "sad", text: "Cancelled" }],
  [/submit/i, { mood: "party", text: "Submitted!" }],
];
function reactionTo({ method, url, ok }) {
  if (!ok) return { mood: "oops", text: "Oops!" };
  const known = REACTIONS.find(([re]) => re.test(url));
  if (known) return known[1];
  if (method === "DELETE" || /delete/i.test(url)) return { mood: "wow", text: "Deleted!" };
  if (method === "POST") return { mood: "happy", text: "Saved!" };
  return { mood: "happy", text: "Updated!" };
}
const DIALOG = "[role=dialog],[role=alertdialog]";

export function startSnow(canvas, { isDark }) {
  const screen = canvas.getContext("2d");
  let ctx = screen; // where the drawing functions draw
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lite = fxQuality() === "lite";
  let asleep = false, nap = 0; // lite only: waiting for something to happen
  let stale = true;            // the settled snow has to be drawn again
  let wasDark = null, wasMoving = false, wasDialog = false;
  // the page under the snow is on the move
  let slid = false;            // … and the snow has not been fitted to the new width yet
  let slidAt = -1e9;           // the side menu opens or closes, so tables change their width on every frame
  let drift = 0;               // how far the page has scrolled away under the flakes; they follow softly (strong devices)
  let dpr = 1, W = 0, H = 0, raf = 0, last = 0, scanAt = 0, busy = true;
  let flakes = [];
  let balls = [];        // { x, y, r, vx, vy, on, off, spin, ledge }
  let ledges = [];       // { el, x, w, y, depth, caps, shown, sheet, host }
  let scrolledAt = -1e9;
  let drag = null;       // { ball, dx, dy, trail } or { ledge, x, y } until the ball forms
  let dialogOpen = false;
  let hovering = false;
  let crush = null;      // { stack, big, t, x, base, tall, el }
  let bits = [];         // flying snow and confetti
  let debris = [];       // hat, carrot … left on a heap
  let act = null;        // { mood, text, t, guest }
  let lastInput = -1e9;
  const eye = { x: null, y: null, tx: null, ty: null };
  const depths = new WeakMap();
  const floor = { el: null, x: 0, w: 0, y: 0, depth: new Float32Array(0) };

  // ─── places snow can lie
  function fit(old, w) {
    const n = Math.ceil(w / COL) + 1;
    if (old?.length === n) return old;
    return Float32Array.from({ length: n }, (_, i) =>
      old?.length ? old[Math.floor((i / n) * old.length)] : START_DEPTH - 1.5 + Math.sin(i * 0.21) + Math.sin(i * 0.077 + 2));
  }

  // The box whose top edge the snow sits on: the table's own scroll frame if it has one.
  function frameOf(table) {
    const keyed = table.closest("[data-key-table]");
    if (keyed) return keyed;
    const p = table.parentElement;
    return p && /auto|scroll|hidden/.test(getComputedStyle(p).overflow) && p.firstElementChild === table ? p : table;
  }
  function visibleTop(el, r) {
    // hidden under the page header once scrolled past
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      if (p.scrollHeight > p.clientHeight + 1 && r.top < p.getBoundingClientRect().top - 2) return false;
    }
    return r.top > 20 && r.top < H - 60;
  }
  // The scrolling area the table moves in. Boxes that only clip, right at the table's top, are skipped.
  function hostOf(el, r) {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      if (!/auto|scroll/.test(getComputedStyle(p).overflowY)) continue;
      if (p.scrollHeight > p.clientHeight + 1 || r.top - p.getBoundingClientRect().top + p.scrollTop >= 60) return p;
    }
    return document.body;
  }
  function attach(l, host, isStatic) {
    if (l.host !== host || !l.sheet?.isConnected) {
      detach(l);
      l.host = host;
      l.sheet = document.createElement("canvas");
      l.sheet.className = "season-table-snow";
      l.sheet.setAttribute("aria-hidden", "true");
      l.pen = l.sheet.getContext("2d");
      if (isStatic) host.setAttribute("data-snow-host", "");
      host.prepend(l.sheet); // first, so "last child" spacing rules of the page do not change
    }
  }
  // Called after the page is laid out and before it is painted, so the snow never shows beside its table. Only the
  // element is stretched; the snow is drawn again once the table has its final width (fit() stretches the same way).
  // Runs only while a size changes, so it costs a resting page nothing.
  const slides = new ResizeObserver(() => {
    slidAt = performance.now();
    slid = true;
    for (const l of ledges) {
      if (!l.sheet?.style.top || !l.el.isConnected) continue;
      const r = l.el.getBoundingClientRect(), h = l.host.getBoundingClientRect();
      const dx = r.left - l.x, dy = r.top - l.y;
      if (dx || dy) for (const b of balls) if (b.ledge === l && b !== drag?.ball) { b.x += dx; b.y += dy; place(b); }
      l.x = r.left; l.y = r.top;
      l.left = r.left - h.left - l.host.clientLeft + l.host.scrollLeft;
      l.top = r.top - h.top - l.host.clientTop + l.host.scrollTop - l.tall;
      Object.assign(l.sheet.style, { left: `${l.left}px`, top: `${l.top}px`, width: `${r.width}px` });
    }
  });
  function detach(l) {
    l.sheet?.remove();
    if (l.host && !l.host.querySelector(":scope > .season-table-snow")) l.host.removeAttribute("data-snow-host");
    l.sheet = l.host = null;
  }
  // Snow stays low where a field or button sits right above the table.
  function capsFor(l, r) {
    const caps = new Float32Array(l.depth.length).fill(MAX_DEPTH);
    const near = l.el.parentElement?.parentElement || l.el.parentElement;
    for (const c of near?.querySelectorAll(CONTROL) || []) {
      if (l.el.contains(c)) continue; // the table's own buttons are below its edge
      const b = c.getBoundingClientRect();
      const gap = r.top - b.bottom;
      if (!b.width || gap < -4 || gap > MAX_DEPTH + 5 || b.right < r.left || b.left > r.right) continue;
      const room = clamp(gap - 4, 1.5, MAX_DEPTH);
      const from = Math.max(0, Math.floor((b.left - r.left - 10) / COL)), to = Math.min(caps.length - 1, Math.ceil((b.right - r.left + 10) / COL));
      for (let i = from; i <= to; i++) caps[i] = Math.min(caps[i], room);
    }
    return caps;
  }
  function scan() {
    dialogOpen = [...document.querySelectorAll(DIALOG)].some((d) => d.offsetWidth > 0 && d.getAttribute("data-state") !== "closed");
    let found = [];
    if (dialogOpen) found = ledges.filter((l) => l.el.isConnected); // behind the form: leave as they are
    else {
      const seen = new Set();
      for (const t of document.querySelectorAll("table")) {
        const el = frameOf(t);
        if (seen.has(el) || [...seen].some((o) => o.contains(el))) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 260 || r.height < 60 || r.width > W * 4) continue; // far wider than the window: no canvas can cover it
        seen.add(el);
        found.push({ el, r, shown: visibleTop(el, r) });
      }
      found = found.sort((a, b) => b.shown - a.shown).slice(0, 6).map(({ el, r, shown }) => {
        const l = ledges.find((o) => o.el === el) || { el, x: r.left, y: r.top };
        l.depth = fit(depths.get(el), r.width);
        depths.set(el, l.depth);
        l.w = r.width;
        l.shown = shown;
        l.caps = capsFor(l, r);
        for (let i = 0; i < l.depth.length; i++) if (l.caps[i] < MAX_DEPTH) l.depth[i] = Math.min(l.depth[i], l.caps[i]);
        const host = hostOf(el, r);
        return { l, host, isStatic: getComputedStyle(host).position === "static" };
      });
      // all measuring is done: now the changes, or each table would make the browser lay out the page again
      found = found.map(({ l, host, isStatic }) => { attach(l, host, isStatic); return l; });
    }
    if (found.length !== ledges.length || found.some((l) => !ledges.includes(l))) stale = true;
    for (const l of ledges) if (!found.includes(l)) slides.unobserve(l.el);
    for (const l of found) if (!ledges.includes(l)) slides.observe(l.el);
    for (const l of ledges) if (!found.includes(l)) detach(l);
    for (const b of balls) if (b.ledge && b.ledge !== floor && !found.includes(b.ledge)) b.ledge = null;
    ledges = found;
  }
  function follow() {
    for (const l of ledges) {
      const r = l.el.getBoundingClientRect();
      const dx = r.left - l.x, dy = r.top - l.y;
      if (dx || dy) {
        for (const b of balls) if (b.ledge === l && b !== drag?.ball) { b.x += dx; b.y += dy; place(b); }
        l.x = r.left; l.y = r.top;
        l.shown = visibleTop(l.el, r);
        if (balls.length) stale = true;
      }
      if (!l.sheet) continue;
      // where the table is inside its scrolling area; does not change by scrolling
      const tall = balls.some((b) => b.ledge === l) ? 270 : MAX_HEAP + 14;
      const h = l.host.getBoundingClientRect();
      const left = r.left - h.left - l.host.clientLeft + l.host.scrollLeft;
      const top = r.top - h.top - l.host.clientTop + l.host.scrollTop - tall;
      if (Math.abs(left - (l.left ?? 1e9)) > 0.4 || Math.abs(top - (l.top ?? 1e9)) > 0.4 || l.sheetW !== l.w || l.tall !== tall || !l.sheet.style.top) {
        Object.assign(l, { left, top, sheetW: l.w, tall });
        Object.assign(l.sheet.style, { left: `${left}px`, top: `${top}px`, width: `${l.w}px`, height: `${tall}px` });
        l.sheet.width = Math.round(l.w * dpr);
        l.sheet.height = Math.round(tall * dpr);
        stale = true;
      }
    }
  }
  const all = () => [...ledges, floor];
  const open = () => [...ledges.filter((l) => l.shown), floor]; // not scrolled under the header
  const over = (l, x) => x >= l.x && x <= l.x + l.w;
  const col = (l, x) => clamp(Math.floor((x - l.x) / COL), 0, l.depth.length - 1);
  const depthAt = (l, x) => l.depth[col(l, x)] || 0;
  function settle(l, x, amount) {
    const c = col(l, x);
    for (let k = -2; k <= 2; k++) {
      const i = c + k;
      if (i >= 0 && i < l.depth.length) l.depth[i] = Math.max(0, Math.min(Math.max(l.caps?.[i] ?? MAX_DEPTH, l.depth[i]), l.depth[i] + amount * (1 - Math.abs(k) / 3)));
    }
  }

  // ─── stacks
  const above = (b) => balls.find((o) => o.on === b);
  const rootOf = (b) => { while (b.on) b = b.on; return b; };
  function stackOf(b) { const s = [rootOf(b)]; for (let n; (n = above(s[s.length - 1]));) s.push(n); return s; }
  function place(b) { // sit every ball of the stack on the one below
    for (let n = above(b); n; n = above(b)) {
      n.off *= 0.86; // slides to the middle
      n.x = b.x + n.off;
      n.y = b.y - (b.r + n.r) * SINK;
      b = n;
    }
  }
  const topOf = (b) => { const s = stackOf(b); return s[s.length - 1]; };
  function stackOn(b, target) {
    const carried = 1 + (above(b) ? stackOf(above(b)).length - stackOf(above(b)).indexOf(above(b)) : 0);
    if (stackOf(target).length + carried > 3) return false;
    b.on = target;
    b.off = clamp(b.x - target.x, -target.r * 0.8, target.r * 0.8);
    b.ledge = null;
    b.vx = b.vy = 0;
    place(rootOf(target));
    return true;
  }

  // Dropping near the top of another ball is enough; no need to aim.
  function dropTarget(b) {
    let best = null;
    for (const o of balls) {
      if (o === b || rootOf(o) === rootOf(b) || above(o)) continue;
      const dx = Math.abs(b.x - o.x), dy = o.y - b.y;
      if (dx < o.r + b.r * 0.5 && dy > -o.r * 0.3 && dy < (o.r + b.r) * 1.7 && (!best || dx < Math.abs(b.x - best.x))) best = o;
    }
    return best;
  }

  // ─── crushing
  const crushes = (b, target) => b.r >= CRUSH_R && stackOf(target).length > 1 && b.r > target.r * 1.25;
  function startCrush(big, target) {
    const stack = stackOf(target), root = stack[0], base = root.y + root.r;
    crush = { stack, big, t: 0, x: root.x, base, tall: base - (target.y - target.r), el: (root.ledge || floor).el };
    big.vx = big.vy = 0;
    big.ledge = null;
  }
  const flatness = () => { const k = Math.min(1, crush.t); return 1 - 0.8 * k * k; };
  function stepCrush(dt) {
    const c = crush;
    c.t += dt / 0.2;
    c.big.x += (c.x - c.big.x) * 0.3;
    c.big.y = c.base - c.tall * flatness() - c.big.r;
    place(c.big);
    if (c.t < 1) return;
    crush = null;
    balls = balls.filter((b) => !c.stack.includes(b));
    const l = all().find((g) => g.el === c.el) || floor;
    const area = c.stack.reduce((sum, b) => sum + Math.PI * b.r * b.r, 0);
    const wide = clamp(Math.sqrt(area) * 0.55, 24, 64);
    const high = Math.min(MAX_HEAP, (area * 0.7) / (wide * 2.5));
    for (let i = 0; i < l.depth.length; i++) {
      const d = (l.x + i * COL - c.x) / wide;
      if (Math.abs(d) < 3) l.depth[i] = Math.min(MAX_HEAP, l.depth[i] + high * Math.exp(-d * d / 2) * (0.9 + Math.random() * 0.2));
    }
    const at = c.x - l.x;
    debris = debris.filter((d) => d.el !== l.el || Math.abs(d.at - at) > 90);
    const r = c.stack[c.stack.length - 1].r;
    debris.push(
      { el: l.el, at: at - wide * 0.3, kind: "twig", turn: -0.6, r, age: 0 }, { el: l.el, at: at + wide * 0.75, kind: "twig", turn: 0.7, r, age: 0 },
      { el: l.el, at: at + wide * 0.28, kind: "carrot", turn: 0.5, r, age: 0 }, { el: l.el, at: at - wide * 0.05, kind: "hat", turn: -0.35, r, age: 0 },
    );
    for (let i = 0; i < (calm ? 0 : 46); i++) {
      const a = -Math.PI * Math.random();
      const v = 90 + Math.random() * 260;
      bits.push({ x: c.x + (Math.random() - 0.5) * wide, y: c.base - 8, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 1.5 + Math.random() * 4, life: 1.1 });
    }
    c.big.vy = -330; // bounces off to the side
    c.big.vx = (c.x > W / 2 ? -1 : 1) * 210;
  }

  // ─── reactions
  const GUEST_X = () => W * 0.5;
  function react(e) {
    if (performance.now() - lastInput > 12000) return; // background saves are not the user's doing
    const next = reactionTo(e.detail);
    if (act && act.text === next.text && act.t < 2.4) return; // bulk actions: once is enough
    const men = balls.filter((b) => !b.on && above(b));
    act = { ...next, t: 0, guest: !men.length || dialogOpen };
    if (next.mood === "party" && !calm) {
      const spots = act.guest ? [{ x: GUEST_X(), y: H - 90 }] : men.map((b) => ({ x: b.x, y: topOf(b).y }));
      for (const s of spots) for (let i = 0; i < 34; i++) {
        const a = -Math.PI * (0.15 + Math.random() * 0.7), v = 160 + Math.random() * 260;
        bits.push({ x: s.x, y: s.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 2 + Math.random() * 2.5, life: 1.7, wait: act.guest ? 0.35 : 0,
          color: ["#e0483f", "#f1c24b", "#4fb573", "#5aa9e0"][i % 4], turn: Math.random() * 6 });
      }
    }
    busy = true;
    wake();
  }
  // The page moves, so the snow in front of it moves too: near flakes nearly as much, far ones less.
  const tops = new WeakMap();
  const onScroll = (e) => {
    scrolledAt = performance.now();
    if (balls.length) wake(); // settled snow scrolls with its table by itself; only what stands on it is moved here
    if (!flakes.length) return;
    const by = scrolledBy(e, tops);
    if (by && Math.abs(by) <= H) drift = clamp(drift + by, -220, 220);
  };
  // A little on every frame: moving as far as a fast scroll does at once looks like flicker.
  function followPage(dt) {
    if (Math.abs(drift) < 0.5) { drift = 0; return; }
    const part = clamp(drift * (1 - Math.exp(-9 * dt)), -16, 16);
    drift -= part;
    for (const f of flakes) {
      f.y -= part * (0.35 + f.r * 0.2);
      if (f.y < -12) { f.y += H + 16; f.x = Math.random() * W; }
      else if (f.y > H + 6) { f.y -= H + 14; f.x = Math.random() * W; }
    }
  }
  const onInput = () => { lastInput = performance.now(); };

  // ─── physics
  function step(dt) {
    let moving = false;
    for (const b of balls) {
      if (b.on || b === drag?.ball || b === crush?.big || crush?.stack.includes(b)) continue;
      const was = b.y + b.r;
      b.vy = b.ledge ? 0 : b.vy + GRAVITY * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.spin += (b.vx * dt) / b.r;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.4; }
      if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx) * 0.4; }
      if (b.ledge && !over(b.ledge, b.x)) b.ledge = null; // rolled off the edge

      if (!b.ledge && b.vy > 0) {
        const hit = !crush && balls.find((o) => o !== b && !above(o) && o !== drag?.ball && rootOf(o) !== b
          && Math.hypot(b.x - o.x, b.y - o.y) < b.r + o.r && b.y < o.y - o.r * 0.35);
        if (hit && crushes(b, hit)) { startCrush(b, hit); moving = true; continue; }
        if (hit && stackOn(b, hit)) { moving = true; continue; }
        for (const l of open()) {
          const rest = l.y - depthAt(l, b.x) * 0.4;
          if (!over(l, b.x) || b.y + b.r < rest || (l !== floor && was > l.y + 6)) continue;
          b.y = rest - b.r;
          if (b.vy > 260) b.vy *= -0.22;
          else { b.vy = 0; b.ledge = l; }
          b.vx *= 0.8;
          break;
        }
      }
      if (b.ledge) {
        b.y = b.ledge.y - depthAt(b.ledge, b.x) * 0.4 - b.r;
        b.vx *= Math.exp(-5 * dt);
        if (Math.abs(b.vx) < 3) b.vx = 0;
      }
      // side by side balls push apart
      for (const o of balls) {
        if (o === b || o.on || o === drag?.ball || o === crush?.big) continue;
        const dx = b.x - o.x, gap = b.r + o.r - Math.hypot(dx, b.y - o.y);
        if (gap > 0.5) { const push = Math.sign(dx || 1) * Math.min(gap, 6) * 0.5; b.x += push; o.x -= push; b.vx += push * 4; }
      }
      place(b);
      if (b.vx || !b.ledge) moving = true;
    }
    return moving;
  }

  // Rolling along settled snow picks it up.
  function gather(b, fromX) {
    if (b.r >= MAX_R) return;
    for (const l of open()) {
      if (!over(l, b.x) || Math.abs(b.y + b.r - l.y) > b.r + 10) continue;
      const a = col(l, Math.min(fromX, b.x)), z = col(l, Math.max(fromX, b.x));
      if (a === z) return;
      let taken = 0;
      for (let i = a; i <= z; i++) { const bite = Math.max(0, l.depth[i] - 1.5) * 0.55; l.depth[i] -= bite; taken += bite * COL; }
      // grows with the distance too, so rolling back and forth keeps working
      b.r = Math.min(MAX_R, Math.sqrt(b.r * b.r + taken / 3 + Math.abs(b.x - fromX) * 0.55));
      return;
    }
  }

  // ─── mouse / touch
  const tucked = (b) => { const l = rootOf(b).ledge; return l && l !== floor && !l.shown; }; // scrolled out of sight
  const ballAt = (x, y, slack = 7) => {
    for (let i = balls.length - 1; i >= 0; i--) if (!tucked(balls[i]) && Math.hypot(x - balls[i].x, y - balls[i].y) < balls[i].r + slack) return balls[i];
    return null;
  };
  const snowAt = (x, y, target) => {
    if (dialogOpen || balls.length >= MAX_BALLS) return null;
    const l = open().find((g) => over(g, x) && depthAt(g, x) > 1.5 && y > g.y - depthAt(g, x) - 7 && y < g.y + (g === floor ? 0 : 3));
    if (!l) return null;
    // never take a press meant for something clickable
    if (target?.closest?.(CONTROL) || (target instanceof Element && !hovering && getComputedStyle(target).cursor === "pointer")) return null;
    return l;
  };
  // "grab" is put on the one element under the cursor: marking the whole page for it would restyle the whole page
  // each time the mouse crosses a table's edge. While something is held the whole page shows "grabbing".
  let handOn = null;
  function setCursor(name, el = null) {
    hovering = !!name;
    if (handOn && handOn !== el) { handOn.style.removeProperty("cursor"); handOn = null; }
    if (name === "grab") {
      if (el && !handOn) { handOn = el; el.style.setProperty("cursor", "grab", "important"); }
      name = null;
    }
    if (name) document.documentElement.setAttribute("data-snow-cursor", name);
    else if (document.documentElement.hasAttribute("data-snow-cursor")) document.documentElement.removeAttribute("data-snow-cursor");
  }
  function grab(ball, x, y) {
    ball.on = null;
    ball.ledge = null;
    ball.vx = ball.vy = 0;
    drag = { ball, dx: ball.x - x, dy: ball.y - y, trail: [] };
    setCursor("grabbing");
  }
  function press(x, y, target) {
    if (dialogOpen || crush) return false;
    const b = ballAt(x, y);
    if (b) { grab(b, x, y); return true; }
    const ledge = snowAt(x, y, target);
    if (!ledge) return false;
    drag = { ledge, x, y };
    return true;
  }
  function moveTo(x, y) {
    if (!drag) return;
    busy = true;
    if (!drag.ball) {
      if (Math.hypot(x - drag.x, y - drag.y) < 4) return;
      const ball = { x: drag.x, y: drag.ledge.y - MIN_R, r: MIN_R, vx: 0, vy: 0, on: null, off: 0, spin: 0, ledge: null };
      settle(drag.ledge, drag.x, -4);
      balls.push(ball);
      grab(ball, x, y);
      drag.dx = 0;
      drag.dy = -4;
    }
    const b = drag.ball;
    const fromX = b.x;
    b.x = clamp(x + drag.dx, b.r, W - b.r);
    b.y = clamp(y + drag.dy, b.r, H - b.r);
    // rolls on top of the table edge; pull clearly below it to take the ball through
    const under = ledges.find((l) => l.shown && over(l, b.x) && b.y > l.y - b.r && y < l.y + 16);
    if (under) b.y = under.y - depthAt(under, b.x) * 0.4 - b.r;
    b.spin += (b.x - fromX) / b.r;
    gather(b, fromX);
    place(b);
    drag.trail.push([performance.now(), b.x, b.y]);
    if (drag.trail.length > 6) drag.trail.shift();
  }
  function letGo() {
    const d = drag;
    drag = null;
    setCursor(null);
    if (!d?.ball) return;
    busy = true;
    const b = d.ball;
    const target = dropTarget(b);
    if (target && crushes(b, target)) { // comes down on his head
      b.x += (target.x - b.x) * 0.75;
      b.y = Math.min(b.y, target.y - (target.r + b.r) * 0.95);
      b.vy = 260;
      place(b);
      return;
    }
    if (target && stackOn(b, target)) return;
    const recent = d.trail.filter((t) => performance.now() - t[0] < 90);
    if (recent.length > 1) {
      const [t0, x0, y0] = recent[0], [t1, x1, y1] = recent[recent.length - 1];
      const s = Math.max(0.03, (t1 - t0) / 1000);
      b.vx = clamp((x1 - x0) / s, -500, 500) * 0.35;
      b.vy = clamp((y1 - y0) / s, -700, 300) * 0.35;
    }
  }

  let swallowClick = false;
  const eat = (e) => { if (e.cancelable) e.preventDefault(); e.stopPropagation(); };
  const onDown = (e) => {
    onInput();
    swallowClick = false;
    if (e.button || e.pointerType === "touch") return;
    if (press(e.clientX, e.clientY, e.target)) { swallowClick = true; eat(e); wake(); }
  };
  const onMouseDown = (e) => { if (drag) eat(e); }; // no text selection while dragging
  const onMove = (e) => {
    eye.tx = e.clientX;
    eye.ty = e.clientY;
    if (e.pointerType === "touch") return;
    if (drag) { wake(); if (!e.buttons) return letGo(); moveTo(e.clientX, e.clientY); e.stopPropagation(); return; }
    if (balls.length > 1) wake(); // snowmen look at the cursor
    const can = !dialogOpen && (ballAt(e.clientX, e.clientY) || snowAt(e.clientX, e.clientY, e.target));
    const on = can && e.target instanceof Element ? e.target : null;
    if (!!can !== hovering || (on && on !== handOn)) setCursor(can ? "grab" : null, on);
  };
  const onUp = (e) => { if (drag && e.pointerType !== "touch") { letGo(); eat(e); } };
  const onClick = (e) => { if (swallowClick) { swallowClick = false; eat(e); } };
  const onDouble = (e) => {
    const b = !dialogOpen && ballAt(e.clientX, e.clientY);
    if (!b) return;
    eat(e);
    const up = above(b);
    if (up) { up.on = null; up.vy = 0; }
    const l = rootOf(b).ledge || floor;
    settle(l, b.x, b.r * 0.5);
    balls = balls.filter((o) => o !== b);
    busy = true;
    wake();
  };
  // Listened to only while snow is held: a page-wide "touchmove" that may stop scrolling makes the phone ask this
  // script before every scroll.
  const holdTouch = (on) => {
    const set = on ? "addEventListener" : "removeEventListener";
    window[set]("touchmove", onTouchMove, { capture: true, passive: false });
    for (const name of ["touchend", "touchcancel"]) window[set](name, onTouchEnd, { capture: true, passive: false });
  };
  const onTouchStart = (e) => {
    onInput();
    const t = e.touches[0];
    eye.tx = t.clientX;
    eye.ty = t.clientY;
    if (e.touches.length === 1 && press(t.clientX, t.clientY, e.target)) { eat(e); holdTouch(true); }
  };
  const onTouchMove = (e) => { if (drag) { wake(); eat(e); moveTo(e.touches[0].clientX, e.touches[0].clientY); } };
  const onTouchEnd = (e) => { holdTouch(false); if (drag) { eat(e); letGo(); } };

  // ─── drawing
  const INK = {
    light: { flake: "#8fb9d8", edge: "#9dbfd8", shade: "#c9deee", mid: "#f1f8fd", pile: "#dbeaf5" },
    dark: { flake: "#ffffff", edge: "#dbe9f2", shade: "#a9c6d8", mid: "#eaf4fa", pile: "#c3d9e6" },
  };
  function dot(x, y, r, color) { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fillStyle = color; ctx.fill(); }
  function crystal(f, ink) {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.turn);
    ctx.strokeStyle = ink.flake;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      ctx.moveTo(0, 0); ctx.lineTo(0, -f.r * 2);
      ctx.moveTo(-f.r * 0.6, -f.r * 1.8); ctx.lineTo(0, -f.r * 1.2); ctx.lineTo(f.r * 0.6, -f.r * 1.8);
      ctx.rotate(Math.PI / 3);
    }
    ctx.stroke();
    ctx.restore();
  }
  function pile(l, ink) {
    const n = l.depth.length, x = (i) => Math.min(l.x + i * COL, l.x + l.w);
    ctx.beginPath();
    ctx.moveTo(l.x, l.y - l.depth[0]);
    for (let i = 1; i < n; i++) ctx.lineTo(x(i), l.y - l.depth[i]);
    ctx.strokeStyle = ink.edge;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.lineTo(l.x + l.w, l.y + 0.5);
    ctx.lineTo(l.x, l.y + 0.5);
    ctx.closePath();
    let top = MAX_DEPTH;
    for (const d of l.depth) if (d > top) top = d;
    const g = ctx.createLinearGradient(0, l.y - top, 0, l.y);
    g.addColorStop(0, "#fff");
    g.addColorStop(1, ink.pile);
    ctx.fillStyle = g;
    ctx.fill();
  }
  function drawBall(b, ink, plain) {
    const { x, y, r } = b;
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.42, r * 0.1, x, y, r);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.62, ink.mid);
    g.addColorStop(1, ink.shade);
    dot(x, y, r, g);
    ctx.strokeStyle = ink.edge;
    ctx.lineWidth = 1;
    ctx.stroke();
    if (plain) return;
    // small dents, so you can see it roll
    for (const [a, d] of [[0, 0.5], [2.2, 0.62], [4.1, 0.4]]) {
      dot(x + Math.cos(b.spin + a) * r * d, y + Math.sin(b.spin + a) * r * d, r * 0.09, ink.shade);
    }
  }
  function twig(x0, y0, side, len, lift = 0.55) {
    const x1 = x0 + side * len, y1 = y0 - len * lift;
    ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
    ctx.moveTo(x0 + side * len * 0.68, y0 - len * lift * 0.68); ctx.lineTo(x1 + side, y1 + len * 0.36);
    ctx.moveTo(x0 + side * len * 0.68, y0 - len * lift * 0.68); ctx.lineTo(x0 + side * len * 0.72, y1 - len * 0.22);
  }
  // two balls: the lower one is the body; three: arms on the middle one, and a scarf
  function hat(r) { // drawn around the middle of the brim
    ctx.fillStyle = isDark() ? "#3a4650" : "#26323b";
    ctx.fillRect(-r * 1.05, -r * 0.14, r * 2.1, r * 0.24);
    ctx.fillRect(-r * 0.66, -r * 1.2, r * 1.32, r * 1.15);
    ctx.fillStyle = "#cf3a32";
    ctx.fillRect(-r * 0.66, -r * 0.44, r * 1.32, r * 0.3);
  }
  function dress(stack, ink, mood) {
    const head = stack[stack.length - 1], mid = stack[stack.length - 2];
    const m = mid.r, r = head.r;
    ctx.strokeStyle = isDark() ? "#a5744d" : "#7a5236";
    ctx.lineWidth = Math.max(1.5, m * 0.1);
    ctx.lineCap = "round";
    ctx.beginPath();
    const wave = calm || !mood || !act ? 0 : Math.sin(act.t * 16) * 0.35; // no act while being crushed
    const lift = mood === "party" || mood === "wow" ? 1.15 : mood === "sad" || mood === "oops" ? -0.55 : 0.55;
    twig(mid.x - m * 0.85, mid.y - m * 0.1, -1, m * 1.25, lift + (mood === "party" ? wave : 0));
    twig(mid.x + m * 0.85, mid.y - m * 0.1, 1, m * 1.25, lift + (mood === "party" || mood === "happy" ? wave + (mood === "happy" ? 0.5 : 0) : 0));
    ctx.stroke();
    // looks at the cursor (−1 … 1 each way): the whole head turns, not only the eyes
    let lx = 0, ly = 0;
    if (eye.x !== null) {
      const dx = eye.x - head.x, dy = eye.y - head.y, d = Math.hypot(dx, dy) || 1, near = Math.min(1, d / 90);
      lx = (dx / d) * near;
      ly = (dy / d) * near;
    }
    stack.forEach((b) => { if (b !== head) drawBall(b, ink, true); });
    for (const k of [-0.15, 0.25, 0.62]) dot(mid.x, mid.y + m * k, m * 0.09, "#2f3d48");
    ctx.save(); // the head tips and leans from the neck
    ctx.translate(head.x + lx * r * 0.14, head.y + r + ly * r * 0.06);
    ctx.rotate(lx * 0.17);
    ctx.translate(-head.x, -head.y - r);
    drawBall(head, ink, true);
    if (stack.length === 3) { // scarf
      ctx.strokeStyle = "#cf3a32";
      ctx.lineWidth = r * 0.42;
      ctx.beginPath();
      ctx.arc(head.x, head.y + r * 0.08, r * 0.92, 0.42, 2.72);
      ctx.moveTo(head.x + r * 0.6, head.y + r * 0.85);
      ctx.lineTo(head.x + r * 0.95, head.y + r * 1.8);
      ctx.stroke();
    }
    // face
    const COAL = "#222e38";
    const fx = head.x + lx * r * 0.36, fy = head.y + ly * r * 0.24;
    const slim = 1 - Math.abs(lx) * 0.2; // a turned face looks narrower
    const shut = (performance.now() + stack[0].r * 997) % 4300 < 130;
    for (const side of [-1, 1]) {
      const ex = fx + side * r * 0.34 * slim, ey = fy - r * 0.24;
      ctx.strokeStyle = COAL;
      ctx.lineWidth = Math.max(1, r * 0.07);
      if (shut || mood === "party") { // closed: a blink, or happy ^ ^
        ctx.beginPath();
        if (mood === "party") ctx.arc(ex, ey + r * 0.1, r * 0.2, Math.PI * 1.12, Math.PI * 1.88);
        else { ctx.moveTo(ex - r * 0.2, ey); ctx.lineTo(ex + r * 0.2, ey); }
        ctx.stroke();
        continue;
      }
      const big = mood === "wow" || mood === "oops" ? 1.25 : 1;
      dot(ex, ey, r * 0.23 * big, "#fff");
      ctx.stroke();
      dot(ex + lx * r * 0.1, ey + ly * r * 0.1, r * 0.125, COAL);
      if (mood === "sad" || mood === "oops") {
        ctx.beginPath();
        ctx.moveTo(ex - r * 0.24, ey - r * (0.38 - side * -0.1));
        ctx.lineTo(ex + r * 0.24, ey - r * (0.38 - side * 0.1));
        ctx.stroke();
      }
    }
    if (mood === "sad" && !calm) dot(fx - r * 0.42, fy + ((act.t * 1.2) % 1) * r * 0.9, r * 0.09, "#5aa9e0"); // tear
    if (mood === "wow" || mood === "oops") dot(fx, fy + r * 0.52, r * 0.14, COAL);
    else {
      const sad = mood === "sad";
      for (const a of [0.75, 1.2, 1.65, 2.1]) dot(fx + Math.cos(a) * r * 0.5 * slim, fy + (sad ? r * 0.98 - Math.sin(a) * r * 0.48 : Math.sin(a) * r * 0.5), r * 0.06, COAL);
    }
    // the carrot points where he looks: long from the side, round and short from the front
    const nx = lx * r * 0.85, ny = ly * r * 0.5 + r * 0.05, nl = Math.hypot(nx, ny) || 1, thick = r * 0.15, cy = fy + r * 0.07;
    ctx.beginPath();
    ctx.arc(fx, cy, thick, 0, 6.2832);
    ctx.moveTo(fx - (ny / nl) * thick, cy + (nx / nl) * thick);
    ctx.lineTo(fx + nx, cy + ny);
    ctx.lineTo(fx + (ny / nl) * thick, cy - (nx / nl) * thick);
    ctx.fillStyle = "#ee8432";
    ctx.fill();
    // hat
    ctx.save();
    ctx.translate(head.x + lx * r * 0.08, head.y - r * (0.72 - ly * 0.07));
    ctx.rotate(-0.07);
    hat(r);
    ctx.restore();
    ctx.restore(); // head
  }

  // hop, shake … while something is being celebrated or mourned
  function perform(stack, ink) {
    const mood = act && act.t < 2.6 ? act.mood : null;
    let dx = 0, dy = 0;
    if (mood && !calm) {
      const t = act.t, fade = Math.max(0, 1 - t / 2.2), r = stack[0].r;
      if (mood === "party") dy = -Math.abs(Math.sin(t * 7)) * r * 0.9 * fade;
      if (mood === "happy") dy = -Math.abs(Math.sin(t * 6)) * r * 0.5 * Math.max(0, 1 - t / 1.1);
      if (mood === "wow") dy = -Math.max(0, Math.sin(t * 9)) * r * 0.7 * Math.max(0, 1 - t / 0.5);
      if (mood === "sad") dx = Math.sin(t * 5) * r * 0.12 * fade;
      if (mood === "oops") dx = Math.sin(t * 26) * r * 0.22 * Math.max(0, 1 - t / 0.8);
    }
    ctx.save();
    ctx.translate(dx, dy);
    dress(stack, ink, mood);
    ctx.restore();
    if (mood) bubble(stack[stack.length - 1], dy);
  }
  function bubble(head, dy) {
    const show = Math.min(1, act.t * 6, (2.6 - act.t) * 5);
    ctx.save();
    ctx.globalAlpha = clamp(show, 0, 1);
    ctx.font = "600 13px system-ui, sans-serif";
    const w = ctx.measureText(act.text).width + 20, h = 25;
    const right = head.x + head.r * 1.5 + w < W - 8;
    const x = right ? head.x + head.r * 1.5 : head.x - head.r * 1.5 - w;
    const y = clamp(head.y + dy * 0.3 - head.r * 1.4 - h / 2, 6, H - h - 6);
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 12);
    ctx.moveTo(right ? x + 8 : x + w - 8, y + h - 2);
    ctx.lineTo(right ? x - 3 : x + w + 3, y + h + 6);
    ctx.lineTo(right ? x + 18 : x + w - 18, y + h - 2);
    ctx.fillStyle = "#fffdf6";
    ctx.shadowColor = "rgb(0 0 0 / 0.3)";
    ctx.shadowBlur = 7;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = { sad: "#8a4b16", oops: "#b3261e", wow: "#8a4b16" }[act.mood] || "#1f6b40";
    ctx.textBaseline = "middle";
    ctx.fillText(act.text, x + 10, y + h / 2 + 0.5);
    ctx.restore();
  }
  // No snowman on the page: a small one comes up out of the snow, reacts and goes down again.
  function guest(ink) {
    const up = clamp(Math.min(act.t * 3.2, (3 - act.t) * 3.2), 0, 1);
    const x = GUEST_X(), low = H + (1 - up * (2 - up)) * 125;
    const a = { x, y: low - 20, r: 24 }, b = { x, y: a.y - 42 * SINK - 2, r: 19 }, c = { x, y: b.y - 34 * SINK - 2, r: 16 };
    perform([a, b, c], ink);
  }
  function drawBits() {
    for (const p of bits) {
      if (p.wait > 0) continue;
      ctx.globalAlpha = clamp(p.life * 1.6, 0, 1);
      if (p.color) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.turn);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2);
        ctx.restore();
      } else dot(p.x, p.y, p.r, isDark() ? "#f4fafd" : "#c3dcee");
    }
    ctx.globalAlpha = 1;
  }
  function drawDebris(l) {
    for (const d of debris) {
      if (d.el !== l.el) continue;
      const x = l.x + d.at;
      ctx.save();
      ctx.globalAlpha = clamp((45 - d.age) / 4, 0, 1);
      ctx.translate(x, l.y - depthAt(l, x) + 1);
      ctx.rotate(d.turn);
      if (d.kind === "hat") hat(d.r);
      else if (d.kind === "carrot") {
        ctx.beginPath();
        ctx.moveTo(0, -d.r * 0.18); ctx.lineTo(d.r * 1.05, -d.r * 0.02); ctx.lineTo(0, d.r * 0.18);
        ctx.fillStyle = "#ee8432";
        ctx.fill();
      } else {
        ctx.strokeStyle = isDark() ? "#a5744d" : "#7a5236";
        ctx.lineWidth = 2.4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(0, 6); ctx.lineTo(0, -d.r * 1.2);
        ctx.moveTo(0, -d.r * 0.7); ctx.lineTo(d.r * 0.4, -d.r * 1.1);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  function drawStack(b, ink) {
    const s = stackOf(b);
    if (crush?.stack[0] === b) { // squashed flat
      const f = flatness();
      ctx.save();
      ctx.translate(crush.x, crush.base);
      ctx.scale(1 + (1 - f) * 0.7, f);
      ctx.translate(-crush.x, -crush.base);
      dress(s, ink, "wow");
      ctx.restore();
    } else if (s.length > 1) perform(s, ink);
    else s.forEach((o) => drawBall(o, ink));
  }
  function draw(scrolling, piles) {
    const ink = isDark() ? INK.dark : INK.light;
    const roots = balls.filter((b) => !b.on);
    const bound = new Set(); // drawn on a table's own canvas this time
    for (const l of ledges) {
      if (!l.sheet) continue;
      const own = scrolling || dialogOpen || !l.shown; // what stands on it is drawn here too
      if (own) for (const b of roots) if (b.ledge === l && b !== drag?.ball) bound.add(b);
      if (!piles) continue; // a table's snow changes slowly
      ctx = l.pen;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, l.sheet.width, l.sheet.height);
      // window coordinates, moved so the table's top edge is the bottom of this canvas
      ctx.setTransform(dpr, 0, 0, dpr, -l.x * dpr, (l.tall - l.y) * dpr);
      pile(l, ink);
      drawDebris(l);
      if (own) for (const b of roots) if (b.ledge === l && bound.has(b)) drawStack(b, ink);
    }
    ctx = screen;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);
    for (const f of flakes) {
      ctx.globalAlpha = f.alpha;
      if (f.star) crystal(f, ink); else dot(f.x, f.y, f.r, ink.flake);
    }
    ctx.globalAlpha = 1;
    if (dialogOpen) { // nothing over an open form, except a short reaction
      if (act?.guest) { guest(ink); drawBits(); }
      return;
    }
    if (act?.guest) guest(ink); // behind the snow he comes out of
    pile(floor, ink);
    drawDebris(floor);
    for (const b of roots) if (!bound.has(b)) drawStack(b, ink);
    drawBits();
    if (drag?.ball) { // where it will land; red = this will crush him
      const t = dropTarget(drag.ball);
      const smash = t && crushes(drag.ball, t);
      if (t && (smash || stackOf(t).length < 3)) {
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = smash ? "#e5483d" : isDark() ? "#f2d58a" : "#2f7fb5";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(t.x, t.y - (t.r + drag.ball.r) * SINK, drag.ball.r + 2, 0, 6.2832);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }

  // ─── loop
  const newFlake = (anywhere) => {
    const near = Math.random();
    return {
      x: Math.random() * W, y: anywhere ? Math.random() * H : -8, star: near > 0.86,
      r: 1 + near * 1.9, v: 22 + near * 38, alpha: 0.35 + near * 0.55, sway: Math.random() * 6.28, turn: Math.random() * 6.28,
    };
  };
  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, lite ? 1 : 1.5); // soft shapes: more sharpness costs a lot and is not seen
    for (const l of ledges) l.sheetW = 0; // redo the table canvases too
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    Object.assign(floor, { w: W, y: H, depth: fit(floor.depth, W) });
    flakes = calm || lite ? [] : Array.from({ length: clamp(Math.round((W * H) / 17000), 22, 90) }, () => newFlake(true));
    for (const b of balls) { b.x = clamp(b.x, b.r, W - b.r); if (b.ledge === floor) b.ledge = null; }
    busy = stale = true;
    wake();
  }

  // Too slow for the full snow? The time between frames over 1.5 seconds, without the longest stop in it (opening a big
  // form is no sign of a weak device). Three bad stretches in a row are. The first seconds of a page do not count.
  let begun = 0, seen = 0, from = 0, n = 0, worst = 0, bad = 0;
  function measure(now) {
    const gap = now - seen;
    seen = now;
    begun ||= now;
    if (now - begun < 5000) return;
    if (!from || gap > 3000) { from = now; n = worst = 0; return; } // starts, or the tab was away
    n += 1;
    worst = Math.max(worst, gap);
    if (now - from < 1500 || n < 3) return;
    bad = (now - from - worst) / (n - 1) > 27 ? bad + 1 : 0;
    from = now;
    n = worst = 0;
    if (bad >= 3) markSlow(); // SeasonRoot starts the light version
  }

  const alive = () => (busy && !dialogOpen) || drag || act || crush || bits.length > 0;
  function wake() {
    if (!asleep) return;
    asleep = false;
    clearTimeout(nap);
    last = performance.now() - 16;
    raf = requestAnimationFrame(frame);
  }
  function sleep() {
    cancelAnimationFrame(raf);
    asleep = true;
    nap = setTimeout(wake, 1000); // has a table come or gone?
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!lite) measure(now);
    const scrolling = now - scrolledAt < 160;
    // Settled snow and what stands on it scroll with their table by themselves, so scrolling needs no extra frames.
    if (now - last < (scrolling && lite ? 0 : busy || drag || act || crush || bits.length ? 10 : 30)) return; // 30 fps is plenty for drifting snow
    const dt = Math.min(0.04, (now - last) / 1000);
    last = now;
    const live = alive() || scrolling;
    // looking for tables reads a lot of layout: not in the middle of a slide or a scroll, but right after it
    const moving = now - slidAt < 120 || (!lite && scrolling && !slid && now - scanAt < 1500);
    if (slid && !moving) { slid = false; scanAt = 0; }
    const looked = now > scanAt && !moving;
    if (looked) {
      scanAt = now + (lite ? 900 : 400);
      scan();
      for (const l of all()) for (let i = 1; i < l.depth.length - 1; i++) l.depth[i] += ((l.depth[i - 1] + l.depth[i + 1]) / 2 - l.depth[i]) * 0.2;
      for (const l of all()) for (let i = 0; i < l.depth.length; i++) if (l.depth[i] > MAX_DEPTH) l.depth[i] -= (l.depth[i] - MAX_DEPTH) * 0.003; // heaps melt slowly
      for (const d of debris) d.age += 0.4;
      debris = debris.filter((d) => d.age < 45);
    }
    if ((live || looked) && !(moving && now - slidAt < 120)) follow(); // reads the layout, so not on every frame
    if (eye.tx !== null) {
      const k = eye.x === null ? 1 : 1 - Math.exp(-14 * dt);
      eye.x = (eye.x ?? 0) + (eye.tx - (eye.x ?? 0)) * k;
      eye.y = (eye.y ?? 0) + (eye.ty - (eye.y ?? 0)) * k;
    }
    if (act) { act.t += dt; if (act.t > 3) act = null; }
    for (const p of bits) {
      if (p.wait > 0) { p.wait -= dt; continue; }
      p.life -= dt;
      p.vy += (p.color ? 420 : 700) * dt;
      if (p.color) { p.vx *= Math.exp(-1.6 * dt); p.vy = Math.min(p.vy, 130); p.turn += dt * 7; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    bits = bits.filter((p) => p.life > 0 && p.y < H + 10);
    if (crush) stepCrush(dt);
    const spots = dialogOpen ? [] : open();
    if (drift) followPage(dt);
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i], was = f.y;
      f.y += f.v * dt;
      f.sway += dt * 1.3;
      f.turn += dt * 0.5;
      f.x += Math.sin(f.sway) * 10 * dt;
      const l = spots.find((g) => over(g, f.x) && was <= g.y - depthAt(g, f.x) && f.y > g.y - depthAt(g, f.x));
      if (l) settle(l, f.x, f.r * 1.4);
      if (l || f.y > H + 8) flakes[i] = newFlake(false);
    }
    if (!dialogOpen) busy = step(dt);
    const dark = isDark();
    if (dark !== wasDark || scrolling !== wasMoving || dialogOpen !== wasDialog) {
      wasDark = dark; wasMoving = scrolling; wasDialog = dialogOpen;
      stale = true;
    }
    const looking = balls.length > 1 && eye.tx !== null && Math.hypot(eye.tx - eye.x, eye.ty - eye.y) > 0.5;
    const piles = lite ? live || stale : alive() || stale || looked;
    if (!lite || piles || looking) draw(scrolling, piles);
    stale = false;
    if (lite && !alive() && !looking && !(scrolling && balls.length)) { // awake until the scrolling is over
      if (live) stale = true; // one last picture, of everything at rest
      sleep();
    }
  }

  const opts = { capture: true };
  const hard = { capture: true, passive: false };
  const events = [
    ["pointerdown", onDown, opts], ["mousedown", onMouseDown, opts], ["pointermove", onMove, opts],
    ["pointerup", onUp, opts], ["pointercancel", onUp, opts], ["click", onClick, opts], ["dblclick", onDouble, opts],
    ["touchstart", onTouchStart, hard],
    ["keydown", onInput, opts], ["scroll", onScroll, { capture: true, passive: true }], [ACTION_EVENT, react, undefined], ["resize", resize, undefined],
  ];
  events.forEach(([n, fn, o]) => window.addEventListener(n, fn, o));
  resize();
  raf = requestAnimationFrame(frame);
  return () => {
    cancelAnimationFrame(raf);
    clearTimeout(nap);
    events.forEach(([n, fn, o]) => window.removeEventListener(n, fn, o));
    holdTouch(false);
    slides.disconnect();
    ledges.forEach(detach);
    setCursor(null);
  };
}
