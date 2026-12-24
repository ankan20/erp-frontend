/**
 * Snow for the whole window. Flakes fall over every page and settle on the top edge of
 * tables and along the bottom of the screen.
 *
 *  - press on settled snow and drag: a snowball forms under the cursor and grows as it rolls
 *  - drag a ball anywhere and drop it on another one: it stays there; two make a snowman, three a big one with a scarf
 *  - moving a ball carries whatever stands on it; double-click breaks it up
 *
 * The canvas never catches the mouse. The window listeners take a press only when it is on
 * a ball or on snow, and never when a button, link or field is under settled snow.
 */
const COL = 4;            // px per snow column
const MAX_DEPTH = 13;
const START_DEPTH = 6;    // enough to play with straight away
const MIN_R = 9;
const MAX_R = 25;
const MAX_BALLS = 15;
const GRAVITY = 1500;
const SINK = 0.72;        // how closely stacked balls sit together

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const CONTROL = "button,a,input,select,textarea,label,[role=button],[role=option],[role=menuitem],[contenteditable=true]";
const DIALOG = "[role=dialog],[role=alertdialog]";

export function startSnow(canvas, { isDark }) {
  const ctx = canvas.getContext("2d");
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W = 0, H = 0, raf = 0, last = 0, scanAt = 0, busy = true;
  let flakes = [];
  let balls = [];        // { x, y, r, vx, vy, on, off, spin, ledge }
  let ledges = [];       // { el, x, w, y, depth }
  let drag = null;       // { ball, dx, dy, trail } or { ledge, x, y } until the ball forms
  let dialogOpen = false;
  let hovering = false;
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
  function scan() {
    dialogOpen = [...document.querySelectorAll(DIALOG)].some((d) => d.offsetWidth > 0 && d.getAttribute("data-state") !== "closed");
    const found = [];
    if (!dialogOpen) {
      for (const t of document.querySelectorAll("table")) {
        if (found.length >= 5) break;
        const el = frameOf(t);
        const r = el.getBoundingClientRect();
        if (r.width < 260 || r.height < 60 || found.some((f) => f.el === el || f.el.contains(el)) || !visibleTop(el, r)) continue;
        const depth = fit(depths.get(el), r.width);
        depths.set(el, depth);
        found.push({ el, x: r.left, w: r.width, y: r.top, depth });
      }
    }
    for (const b of balls) if (b.ledge && b.ledge !== floor) b.ledge = found.find((f) => f.el === b.ledge.el) || null;
    ledges = found;
  }
  function follow() {
    for (const l of ledges) {
      const r = l.el.getBoundingClientRect();
      const dx = r.left - l.x, dy = r.top - l.y;
      if (dx || dy) for (const b of balls) if (b.ledge === l && b !== drag?.ball) { b.x += dx; b.y += dy; }
      l.x = r.left; l.y = r.top;
    }
  }
  const all = () => [...ledges, floor];
  const over = (l, x) => x >= l.x && x <= l.x + l.w;
  const col = (l, x) => clamp(Math.floor((x - l.x) / COL), 0, l.depth.length - 1);
  const depthAt = (l, x) => l.depth[col(l, x)] || 0;
  function settle(l, x, amount) {
    const c = col(l, x);
    for (let k = -2; k <= 2; k++) {
      const i = c + k;
      if (i >= 0 && i < l.depth.length) l.depth[i] = Math.min(MAX_DEPTH, l.depth[i] + amount * (1 - Math.abs(k) / 3));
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

  // ─── physics
  function step(dt) {
    let moving = false;
    for (const b of balls) {
      if (b.on || b === drag?.ball) continue;
      const was = b.y + b.r;
      b.vy = b.ledge ? 0 : b.vy + GRAVITY * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.spin += (b.vx * dt) / b.r;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.4; }
      if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx) * 0.4; }
      if (b.ledge && !over(b.ledge, b.x)) b.ledge = null; // rolled off the edge

      if (!b.ledge && b.vy > 0) {
        const hit = balls.find((o) => o !== b && !above(o) && o !== drag?.ball && rootOf(o) !== b
          && Math.hypot(b.x - o.x, b.y - o.y) < b.r + o.r && b.y < o.y - o.r * 0.35);
        if (hit && stackOn(b, hit)) { moving = true; continue; }
        for (const l of all()) {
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
        if (o === b || o.on || o === drag?.ball) continue;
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
    for (const l of all()) {
      if (!over(l, b.x) || Math.abs(b.y + b.r - l.y) > b.r + 10) continue;
      const a = col(l, Math.min(fromX, b.x)), z = col(l, Math.max(fromX, b.x));
      if (a === z) return;
      let taken = 0;
      for (let i = a; i <= z; i++) { const bite = Math.max(0, l.depth[i] - 1.5) * 0.55; l.depth[i] -= bite; taken += bite * COL; }
      // grows with the distance too, so rolling back and forth keeps working
      b.r = Math.min(MAX_R, Math.sqrt(b.r * b.r + taken / 3 + Math.abs(b.x - fromX) * 0.35));
      return;
    }
  }

  // ─── mouse / touch
  const ballAt = (x, y, slack = 7) => {
    for (let i = balls.length - 1; i >= 0; i--) if (Math.hypot(x - balls[i].x, y - balls[i].y) < balls[i].r + slack) return balls[i];
    return null;
  };
  const snowAt = (x, y, target) => {
    if (dialogOpen || balls.length >= MAX_BALLS) return null;
    const l = all().find((g) => over(g, x) && depthAt(g, x) > 1.5 && y > g.y - depthAt(g, x) - 7 && y < g.y + (g === floor ? 0 : 3));
    if (!l) return null;
    // never take a press meant for something clickable
    if (target?.closest?.(CONTROL) || (target instanceof Element && !hovering && getComputedStyle(target).cursor === "pointer")) return null;
    return l;
  };
  function setCursor(name) {
    hovering = !!name;
    if (name) document.documentElement.setAttribute("data-snow-cursor", name);
    else document.documentElement.removeAttribute("data-snow-cursor");
  }
  function grab(ball, x, y) {
    ball.on = null;
    ball.ledge = null;
    ball.vx = ball.vy = 0;
    drag = { ball, dx: ball.x - x, dy: ball.y - y, trail: [] };
    setCursor("grabbing");
  }
  function press(x, y, target) {
    if (dialogOpen) return false;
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
    const under = ledges.find((l) => over(l, b.x) && b.y > l.y - b.r && y < l.y + 16);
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
    swallowClick = false;
    if (e.button || e.pointerType === "touch") return;
    if (press(e.clientX, e.clientY, e.target)) { swallowClick = true; eat(e); }
  };
  const onMouseDown = (e) => { if (drag) eat(e); }; // no text selection while dragging
  const onMove = (e) => {
    if (e.pointerType === "touch") return;
    if (drag) { if (!e.buttons) return letGo(); moveTo(e.clientX, e.clientY); e.stopPropagation(); return; }
    const can = !dialogOpen && (ballAt(e.clientX, e.clientY) || snowAt(e.clientX, e.clientY, e.target));
    if (!!can !== hovering) setCursor(can ? "grab" : null);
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
  };
  const onTouchStart = (e) => {
    const t = e.touches[0];
    if (e.touches.length === 1 && press(t.clientX, t.clientY, e.target)) eat(e);
  };
  const onTouchMove = (e) => { if (drag) { eat(e); moveTo(e.touches[0].clientX, e.touches[0].clientY); } };
  const onTouchEnd = (e) => { if (drag) { eat(e); letGo(); } };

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
    const g = ctx.createLinearGradient(0, l.y - MAX_DEPTH, 0, l.y);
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
  function twig(x0, y0, side, len) {
    const x1 = x0 + side * len, y1 = y0 - len * 0.55;
    ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
    ctx.moveTo(x0 + side * len * 0.68, y0 - len * 0.37); ctx.lineTo(x1 + side, y1 + len * 0.36);
    ctx.moveTo(x0 + side * len * 0.68, y0 - len * 0.37); ctx.lineTo(x0 + side * len * 0.72, y1 - len * 0.22);
  }
  // two balls: the lower one is the body; three: arms on the middle one, and a scarf
  function dress(stack, ink) {
    const head = stack[stack.length - 1], mid = stack[stack.length - 2];
    const m = mid.r, r = head.r;
    ctx.strokeStyle = isDark() ? "#a5744d" : "#7a5236";
    ctx.lineWidth = Math.max(1.5, m * 0.1);
    ctx.lineCap = "round";
    ctx.beginPath();
    twig(mid.x - m * 0.85, mid.y - m * 0.1, -1, m * 1.25);
    twig(mid.x + m * 0.85, mid.y - m * 0.1, 1, m * 1.25);
    ctx.stroke();
    stack.forEach((b) => drawBall(b, ink, true));
    for (const k of [-0.15, 0.25, 0.62]) dot(mid.x, mid.y + m * k, m * 0.09, "#2f3d48");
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
    dot(head.x - r * 0.33, head.y - r * 0.25, r * 0.12, "#222e38");
    dot(head.x + r * 0.33, head.y - r * 0.25, r * 0.12, "#222e38");
    for (const a of [0.75, 1.2, 1.65, 2.1]) dot(head.x + Math.cos(a) * r * 0.52, head.y + Math.sin(a) * r * 0.48, r * 0.055, "#222e38");
    ctx.beginPath();
    ctx.moveTo(head.x, head.y - r * 0.1);
    ctx.lineTo(head.x + r * 0.95, head.y + r * 0.1);
    ctx.lineTo(head.x, head.y + r * 0.2);
    ctx.fillStyle = "#ee8432";
    ctx.fill();
    // hat
    ctx.save();
    ctx.translate(head.x, head.y - r * 0.72);
    ctx.rotate(-0.07);
    ctx.fillStyle = isDark() ? "#3a4650" : "#26323b";
    ctx.fillRect(-r * 1.05, -r * 0.14, r * 2.1, r * 0.24);
    ctx.fillRect(-r * 0.66, -r * 1.2, r * 1.32, r * 1.15);
    ctx.fillStyle = "#cf3a32";
    ctx.fillRect(-r * 0.66, -r * 0.44, r * 1.32, r * 0.3);
    ctx.restore();
  }
  function draw() {
    const ink = isDark() ? INK.dark : INK.light;
    ctx.clearRect(0, 0, W, H);
    for (const f of flakes) {
      ctx.globalAlpha = f.alpha;
      if (f.star) crystal(f, ink); else dot(f.x, f.y, f.r, ink.flake);
    }
    ctx.globalAlpha = 1;
    if (dialogOpen) return; // nothing over an open form
    for (const l of all()) pile(l, ink);
    for (const b of balls) {
      if (b.on) continue;
      const s = stackOf(b);
      if (s.length > 1) dress(s, ink); else s.forEach((o) => drawBall(o, ink));
    }
    if (drag?.ball) { // where it will land
      const t = dropTarget(drag.ball);
      if (t && stackOf(t).length < 3) {
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = isDark() ? "#f2d58a" : "#2f7fb5";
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
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    Object.assign(floor, { w: W, y: H, depth: fit(floor.depth, W) });
    flakes = calm ? [] : Array.from({ length: clamp(Math.round((W * H) / 17000), 22, 90) }, () => newFlake(true));
    for (const b of balls) { b.x = clamp(b.x, b.r, W - b.r); if (b.ledge === floor) b.ledge = null; }
    busy = true;
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - last < (busy || drag ? 10 : 30)) return; // 30 fps is plenty for drifting snow
    const dt = Math.min(0.04, (now - last) / 1000);
    last = now;
    if (now > scanAt) {
      scanAt = now + 400;
      scan();
      for (const l of all()) for (let i = 1; i < l.depth.length - 1; i++) l.depth[i] += ((l.depth[i - 1] + l.depth[i + 1]) / 2 - l.depth[i]) * 0.2;
    }
    follow();
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i], was = f.y;
      f.y += f.v * dt;
      f.sway += dt * 1.3;
      f.turn += dt * 0.5;
      f.x += Math.sin(f.sway) * 10 * dt;
      const l = dialogOpen ? null : all().find((g) => over(g, f.x) && was <= g.y - depthAt(g, f.x) && f.y > g.y - depthAt(g, f.x));
      if (l) settle(l, f.x, f.r * 1.4);
      if (l || f.y > H + 8) flakes[i] = newFlake(false);
    }
    if (!dialogOpen) busy = step(dt);
    draw();
  }

  const opts = { capture: true };
  const hard = { capture: true, passive: false };
  const events = [
    ["pointerdown", onDown, opts], ["mousedown", onMouseDown, opts], ["pointermove", onMove, opts],
    ["pointerup", onUp, opts], ["pointercancel", onUp, opts], ["click", onClick, opts], ["dblclick", onDouble, opts],
    ["touchstart", onTouchStart, hard], ["touchmove", onTouchMove, hard], ["touchend", onTouchEnd, hard], ["touchcancel", onTouchEnd, hard],
    ["resize", resize, undefined],
  ];
  events.forEach(([n, fn, o]) => window.addEventListener(n, fn, o));
  resize();
  raf = requestAnimationFrame(frame);
  return () => {
    cancelAnimationFrame(raf);
    events.forEach(([n, fn, o]) => window.removeEventListener(n, fn, o));
    setCursor(null);
  };
}
