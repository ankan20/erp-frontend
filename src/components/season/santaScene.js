import { fxQuality, markSlow } from "@/lib/fxQuality";

/**
 * Christmas night, painted on two canvases: Santa's sleigh and eight reindeer cross in front
 * of a full moon, above snowy hills.
 *   back  — sky, stars, moon, clouds, hills
 *   front — the sleigh team, gold dust, near snow
 * With `gifts`, presents fall from the sleigh (on the back canvas, so behind the logo).
 * Units of the drawings are about one pixel on a 1300 px wide window.
 */
const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
// same picture every time
function seeded(seed) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }

function sheet(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}
function fade(g, stops) { stops.forEach(([at, c]) => g.addColorStop(at, c)); return g; }

// ─── scenery
function paintSky(W, H, moon) {
  const c = sheet(W, H), g = c.getContext("2d"), rnd = seeded(77);
  g.fillStyle = fade(g.createLinearGradient(0, 0, 0, H), [[0, "#040a1a"], [0.35, "#0a1c3b"], [0.68, "#1d3f68"], [0.86, "#4a6d90"], [1, "#7f98ae"]]);
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) {
    const y = rnd() ** 1.6 * H * 0.72;
    g.globalAlpha = (0.25 + rnd() * 0.65) * (1 - y / H);
    g.fillStyle = rnd() > 0.8 ? "#ffe9c4" : "#dbe9ff";
    g.beginPath(); g.arc(rnd() * W, y, 0.4 + rnd() * 0.9, 0, TAU); g.fill();
  }
  g.globalAlpha = 1;
  // glow
  g.globalCompositeOperation = "lighter";
  g.fillStyle = fade(g.createRadialGradient(moon.x, moon.y, moon.r * 0.8, moon.x, moon.y, moon.r * 3.4),
    [[0, "rgba(255,236,190,0.50)"], [0.18, "rgba(226,214,190,0.22)"], [0.5, "rgba(120,160,210,0.10)"], [1, "rgba(0,0,0,0)"]]);
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = "source-over";
  // the moon: cloudy grey seas and fine grain from layered noise, darker towards the edge
  const r = moon.r, N = Math.min(520, Math.round(r * 2)), m = sheet(N, N), p = m.getContext("2d");
  const grid = Float32Array.from({ length: 4096 }, () => rnd());
  const noise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const at = (a, b) => grid[(a & 63) + (b & 63) * 64];
    return lerp(lerp(at(xi, yi), at(xi + 1, yi), u), lerp(at(xi, yi + 1), at(xi + 1, yi + 1), u), v);
  };
  const layers = (x, y) => noise(x, y) * 0.5 + noise(x * 2.1 + 9, y * 2.1 + 4) * 0.26 + noise(x * 4.3 + 21, y * 4.3) * 0.14 + noise(x * 9 + 3, y * 9 + 17) * 0.1;
  const px = p.createImageData(N, N);
  // a few young craters with bright rays
  const rays = [[0.2, 0.74, 0.5], [-0.42, 0.12, 0.26], [0.5, -0.1, 0.16]];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const nx = (x / N) * 2 - 1, ny = (y / N) * 2 - 1, d = nx * nx + ny * ny;
    if (d > 1) continue;
    const z = Math.sqrt(1 - d), bulge = 1 / (0.62 + z * 0.38); // surface curves away at the rim
    const sx = nx * bulge * 1.9 + 12.3, sy = ny * bulge * 1.9 + 7.1;
    const seas = smooth(0.47, 0.64, layers(sx + noise(sx * 1.7, sy * 1.7) * 0.7, sy)) * smooth(-1.05, 0.1, 0.45 - ny);
    let light = 0.985 - seas * 0.24 + (noise(sx * 16, sy * 16) - 0.5) * 0.07 + (noise(sx * 34, sy * 34) - 0.5) * 0.05;
    for (const [cx, cy, s] of rays) {
      const ex = nx - cx, ey = ny - cy, e = Math.hypot(ex, ey);
      const streak = 0.5 + 0.5 * noise(Math.atan2(ey, ex) * 5 + 30, s * 40);
      light += Math.max(0, 1 - e / s) ** 2 * 0.12 * streak + (e < s * 0.05 ? 0.06 : 0);
    }
    light *= 0.74 + 0.26 * Math.pow(z, 0.55);
    const o = (y * N + x) * 4, edge = clamp((1 - Math.sqrt(d)) * N * 0.5, 0, 1);
    px.data[o] = 255 * Math.min(1, light * 1.0);
    px.data[o + 1] = 246 * Math.min(1, light * 0.985);
    px.data[o + 2] = 222 * Math.min(1, light * (0.95 + seas * 0.06));
    px.data[o + 3] = 255 * edge;
  }
  p.putImageData(px, 0, 0);
  g.imageSmoothingQuality = "high";
  g.drawImage(m, moon.x - r, moon.y - r, r * 2, r * 2);
  return c;
}

function paintCloud(w, h, seed, tint) {
  const c = sheet(w, h), g = c.getContext("2d"), rnd = seeded(seed);
  for (let i = 0; i < 70; i++) {
    const k = rnd(), x = w * (0.14 + 0.72 * k), arch = Math.sin(k * Math.PI);
    const r = h * (0.1 + 0.2 * rnd()) * (0.5 + arch * 0.7), y = h * 0.66 - rnd() * h * 0.3 * arch;
    g.fillStyle = fade(g.createRadialGradient(x, y, 0, x, y, r), [[0, `rgba(${tint},0.17)`], [1, `rgba(${tint},0)`]]);
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return c;
}

function pine(g, x, y, h, dark, snow) {
  g.fillStyle = dark;
  g.fillRect(x - h * 0.02, y - h * 0.08, h * 0.04, h * 0.1);
  for (let i = 0; i < 6; i++) {
    const top = y - h * (1 - i * 0.145), w = h * (0.07 + i * 0.045), low = top + h * 0.25;
    g.fillStyle = dark;
    g.beginPath(); g.moveTo(x, top);
    g.quadraticCurveTo(x + w * 0.35, low - h * 0.06, x + w, low); g.quadraticCurveTo(x, low - h * 0.045, x - w, low);
    g.quadraticCurveTo(x - w * 0.35, low - h * 0.06, x, top); g.fill();
    g.fillStyle = snow;
    g.beginPath(); g.moveTo(x, top);
    g.quadraticCurveTo(x + w * 0.35, low - h * 0.06, x + w, low); g.quadraticCurveTo(x + w * 0.35, low - h * 0.055, x + w * 0.1, top + h * 0.13); g.closePath(); g.fill();
  }
}
function paintHills(W, H) {
  const c = sheet(W, H), g = c.getContext("2d"), rnd = seeded(19);
  const ridge = (base, amp, s) => (x) => H * (base - amp * (Math.sin(x / W * 5.2 + s) * 0.6 + Math.sin(x / W * 11 + s * 2.3) * 0.28 + Math.sin(x / W * 27 + s) * 0.07));
  const fill = (f, stops, top) => {
    g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, f(x)); g.lineTo(W, H); g.closePath();
    g.fillStyle = fade(g.createLinearGradient(0, H * top, 0, H), stops); g.fill();
  };
  const far = ridge(0.83, 0.05, 1.2), mid = ridge(0.89, 0.035, 3.6), near = ridge(0.955, 0.03, 5.4), u = clamp(H / 850, 0.55, 1.3);
  fill(far, [[0, "#8aa6c0"], [1, "#48698c"]], 0.76);
  for (let i = 0; i < 80; i++) { const x = rnd() * W; pine(g, x, far(x) + 3, (13 + rnd() * 17) * u, "#2b4867", "rgba(210,226,240,0.35)"); }
  fill(mid, [[0, "#b9cddd"], [0.5, "#7d9ab4"], [1, "#4b6b8b"]], 0.85);
  const hx = W * 0.8, hy = mid(hx) + 4; // a cottage with its lights on
  g.save(); g.translate(hx, hy); g.scale(u, u);
  g.fillStyle = "#2a2430"; g.fillRect(-20, -20, 40, 22); g.fillRect(9, -42, 6, 14);
  g.fillStyle = "#eaf2f8"; g.beginPath(); g.moveTo(-27, -18); g.quadraticCurveTo(-8, -34, 0, -38); g.quadraticCurveTo(8, -34, 27, -18); g.closePath(); g.fill();
  g.shadowColor = "#ffb64d"; g.shadowBlur = 16; g.fillStyle = "#ffd27a"; g.fillRect(-13, -13, 8, 8); g.fillRect(4, -13, 8, 8);
  g.restore();
  for (let i = 0; i < 34; i++) { const x = rnd() * W; if (Math.abs(x - hx) > 50 * u) pine(g, x, mid(x) + 5, (30 + rnd() * 38) * u, "#172c44", "rgba(222,235,246,0.5)"); }
  fill(near, [[0, "#e9f1f7"], [0.4, "#b4c8d9"], [1, "#6f8ca8"]], 0.92);
  for (const x of [0.03, 0.075, 0.125, 0.9, 0.945, 0.985]) pine(g, W * x, near(W * x) + 12, (95 + rnd() * 75) * u, "#0b1a2b", "rgba(232,241,249,0.6)");
  return c;
}

// ─── reindeer
function limb(g, x, y, a1, l1, w0, w1, a2, l2, w2, color) {
  const kx = x + Math.sin(a1) * l1, ky = y + Math.cos(a1) * l1, fx = kx + Math.sin(a2) * l2, fy = ky + Math.cos(a2) * l2;
  g.fillStyle = color;
  const part = (ax, ay, bx, by, wa, wb) => {
    const d = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / d, ny = (bx - ax) / d;
    g.beginPath();
    g.moveTo(ax + nx * wa, ay + ny * wa); g.lineTo(bx + nx * wb, by + ny * wb);
    g.arc(bx, by, wb, Math.atan2(ny, nx), Math.atan2(-ny, -nx), true);
    g.lineTo(ax - nx * wa, ay - ny * wa); g.arc(ax, ay, wa, Math.atan2(-ny, -nx), Math.atan2(ny, nx), true);
    g.fill();
  };
  part(x, y, kx, ky, w0, w1);
  part(kx, ky, fx, fy, w1 * 0.95, w2);
  g.save(); // hoof
  g.translate(fx, fy); g.rotate(-a2); g.fillStyle = "#15100d";
  g.beginPath(); g.moveTo(-w2 * 1.1, -1); g.lineTo(w2 * 1.2, -1); g.lineTo(w2 * 2.1, 5); g.lineTo(-w2 * 1.2, 5); g.closePath(); g.fill();
  g.restore();
}
const BODY = new Array(1); // the outline is built once in the browser
function bodyPath() {
  return (BODY[0] ??= new Path2D("M-50-9C-45-23-24-25 2-20C18-17 29-23 37-35C43-46 49-57 57-63C62-69 70-70 75-65C81-59 90-54 96-49.500C100-46 98-40.500 92-40C85-39 77-41 71-40.500C65-35 62-25 59-13C57-1 49 10 36 12.500C15 15-6 7-20 8.500C-32 13-46 11-51 2C-53-2-52-6-50-9Z"));
}
function antler(g, dx, shade) {
  g.save(); g.translate(dx, 0);
  g.strokeStyle = shade; g.lineCap = "round"; g.lineJoin = "round";
  const line = (w, d) => { g.lineWidth = w; g.stroke(new Path2D(d)); };
  line(3.3, "M63-67C57-76 46-84 43-97");
  line(2.6, "M43-97C41-109 48-118 59-124");
  line(1.8, "M59-124C64-127 68-131 70-136M54-121C53-128 55-133 59-138");
  line(2, "M47-88C42-89 37-92 34-97M43-101C37-103 33-108 32-114M45-110C41-114 40-119 41-125");
  line(2.1, "M62-70C66-78 73-81 80-81M71-80C74-84 78-86 82-87");
  g.restore();
}
function reindeer(g, phase, { far, lead }) {
  const coat = far ? "#4a3223" : "#6b472f", under = far ? "#33221a" : "#4b3122";
  const front = (p, x, y, c) => { const s = Math.sin(p); limb(g, x, y, 0.35 + s * 0.85, 25, 6.6, 3.7, 0.35 + s * 0.85 - 0.12 - Math.max(0, Math.cos(p)) * 1.25, 25, 2.2, c); };
  const hind = (p, x, y, c) => { const s = Math.sin(p); limb(g, x, y, 0.05 + s * 0.75, 25, 9.5, 4.3, -0.5 + s * 0.75 - Math.max(0, Math.cos(p)) * 0.6, 28, 2.3, c); };
  g.save();
  g.rotate(Math.sin(phase + 0.7) * 0.045); // rocks as it gallops
  front(phase + 0.55, 38, 4, under); hind(phase + 2.65, -36, 1, under); // far legs
  antler(g, 5, far ? "#5e4a34" : "#8b7050");
  // tail
  g.fillStyle = "#d9c7ab"; g.beginPath(); g.moveTo(-47, -12); g.quadraticCurveTo(-60, -20, -57, -7); g.quadraticCurveTo(-55, 0, -48, -1); g.fill();
  const body = bodyPath();
  g.fillStyle = fade(g.createLinearGradient(0, -68, 0, 14), far ? [[0, "#5e4331"], [0.6, "#453022"], [1, "#2a1c15"]] : [[0, "#96704f"], [0.5, "#74503a"], [0.8, "#50352a"], [1, "#33221b"]]);
  g.fill(body);
  g.save(); g.clip(body);
  const soft = (x, y, r, c) => { g.fillStyle = fade(g.createRadialGradient(x, y, 0, x, y, r), [[0, c], [1, "rgba(0,0,0,0)"]]); g.fillRect(x - r, y - r, r * 2, r * 2); };
  soft(-34, -8, 20, "rgba(176,134,98,0.4)"); soft(34, -6, 20, "rgba(170,128,94,0.32)"); soft(2, 14, 34, "rgba(20,12,9,0.5)"); soft(-14, 12, 20, "rgba(20,12,9,0.4)");
  // pale winter ruff on throat and chest
  g.lineCap = "round";
  for (let i = 0; i < 44; i++) {
    const k = i / 43, x = lerp(69, 47, k) - (i % 4) * 2.4, y = lerp(-41, 6, k);
    g.strokeStyle = i % 3 ? "rgba(214,194,164,0.26)" : "rgba(150,120,90,0.3)"; g.lineWidth = 2.6;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - 1, y + 5, x - 5, y + 9); g.stroke();
  }
  for (let i = 0; i < 40; i++) { // coat
    const x = -46 + (i * 37 % 88), y = -18 + (i * 23 % 26);
    g.strokeStyle = i % 2 ? "rgba(30,18,12,0.2)" : "rgba(214,176,138,0.17)"; g.lineWidth = 0.9;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 2.2); g.stroke();
  }
  soft(94, -45, 10, "rgba(30,20,16,0.6)");
  g.restore();
  hind(phase + 2.1, -37, -1, coat); front(phase, 37, 2, coat); // near legs
  antler(g, 0, far ? "#7d6547" : "#c4a679");
  // ear, eye
  g.fillStyle = coat; g.beginPath(); g.moveTo(59, -61); g.quadraticCurveTo(47, -70, 42, -64); g.quadraticCurveTo(47, -56, 59, -57); g.fill();
  g.fillStyle = "#120b08"; g.beginPath(); g.ellipse(74.500, -57.500, 2, 1.7, 0.4, 0, TAU); g.fill();
  g.fillStyle = "rgba(255,244,220,0.9)"; g.beginPath(); g.arc(75.200, -58.200, 0.6, 0, TAU); g.fill();
  // harness: collar with bells, girth, blanket
  g.fillStyle = fade(g.createLinearGradient(0, -24, 0, 2), [[0, "#a32129"], [1, "#5a0d14"]]);
  g.beginPath(); g.moveTo(-14, -23.500); g.quadraticCurveTo(2, -21.500, 14, -19.500); g.quadraticCurveTo(17, -8, 13, 1); g.quadraticCurveTo(0, 4, -13, 0); g.quadraticCurveTo(-17, -12, -14, -23.500); g.fill();
  g.strokeStyle = "#d9ae55"; g.lineWidth = 1.3; g.stroke();
  g.strokeStyle = "#4a1115"; g.lineWidth = 3; g.beginPath(); g.moveTo(20, -20); g.quadraticCurveTo(25, -4, 21, 12); g.stroke();
  g.strokeStyle = "#8c1c22"; g.lineWidth = 4.2; g.beginPath(); g.moveTo(37, -34); g.quadraticCurveTo(44, -16, 58, -13); g.stroke();
  for (let i = 0; i < 5; i++) {
    const k = i / 4, x = (1 - k) ** 2 * 37 + 2 * k * (1 - k) * 44 + k * k * 58, y = (1 - k) ** 2 * -34 + 2 * k * (1 - k) * -16 + k * k * -13 + 1.500;
    g.fillStyle = fade(g.createRadialGradient(x - 0.7, y - 0.7, 0, x, y, 2.4), [[0, "#fff3c4"], [0.5, "#e0b04c"], [1, "#7d5514"]]);
    g.beginPath(); g.arc(x, y, 2.3, 0, TAU); g.fill();
  }
  if (lead) { g.fillStyle = "#ff4a3a"; g.beginPath(); g.arc(96.500, -45.500, 3.2, 0, TAU); g.fill(); }
  g.restore();
}

// ─── sleigh and Santa
const GOLD = [[0, "#fff0b8"], [0.35, "#e3b558"], [0.7, "#a87422"], [1, "#6d4712"]];
function fur(g, pts, r) { // soft white trim along a line of points
  const rnd = seeded(5);
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 1; k += 0.16) {
    const x = lerp(pts[i][0], pts[i + 1][0], k), y = lerp(pts[i][1], pts[i + 1][1], k);
    for (let j = 0; j < 3; j++) {
      const px = x + (rnd() - 0.5) * r * 0.9, py = y + (rnd() - 0.5) * r * 0.9, pr = r * (0.45 + rnd() * 0.3);
      g.fillStyle = fade(g.createRadialGradient(px, py - pr * 0.4, 0, px, py, pr), [[0, "rgba(255,253,248,0.95)"], [0.7, "rgba(222,226,234,0.8)"], [1, "rgba(180,190,206,0)"]]);
      g.fillRect(px - pr, py - pr, pr * 2, pr * 2);
    }
  }
}
function gift(g, x, y, w, h, a, c1, c2, rib) {
  g.save(); g.translate(x, y); g.rotate(a);
  g.fillStyle = fade(g.createLinearGradient(-w / 2, -h, w / 2, 0), [[0, c1], [1, c2]]); g.fillRect(-w / 2, -h, w, h);
  g.fillStyle = rib; g.fillRect(-1.700, -h, 3.4, h); g.fillRect(-w / 2, -h * 0.62, w, 3);
  g.strokeStyle = rib; g.lineWidth = 1.800; g.beginPath(); g.ellipse(-4, -h - 3, 4.2, 2.4, 0.5, 0, TAU); g.ellipse(4, -h - 3, 4.2, 2.4, -0.5, 0, TAU); g.stroke();
  g.restore();
}
function sleigh(g, t) {
  g.lineCap = "round"; g.lineJoin = "round";
  // runners
  const gold = fade(g.createLinearGradient(0, -20, 0, 28), GOLD);
  g.strokeStyle = gold; g.lineWidth = 3.600;
  for (const [a, b] of [[-54, -62], [-30, -28], [30, 28], [52, 62]]) { g.beginPath(); g.moveTo(a, -4); g.bezierCurveTo(a, 8, b - 6, 10, b, 22); g.stroke(); }
  g.lineWidth = 5; g.stroke(new Path2D("M-104 19C-70 25 60 25 92 21C126 16 136-16 114-25C101-29 96-13 107-10"));
  // sack and presents
  gift(g, -66, -96, 21, 20, -0.25, "#2f6b57", "#143b31", "#e9d6a0"); gift(g, -42, -104, 17, 17, 0.12, "#33568c", "#16294a", "#f0e3c0"); gift(g, -52, -110, 13, 15, -0.05, "#8d6a2a", "#4f3710", "#f6ead0");
  g.fillStyle = fade(g.createRadialGradient(-62, -82, 4, -56, -66, 48), [[0, "#8d6a4a"], [0.55, "#5d422d"], [1, "#2e1f15"]]);
  g.fill(new Path2D("M-88-44C-98-74-86-96-66-100C-54-103-42-100-36-92C-26-78-28-58-32-42Z"));
  g.strokeStyle = "rgba(24,14,8,0.45)"; g.lineWidth = 1.4; for (const d of ["M-66-98C-74-84-78-68-74-50", "M-56-100C-56-86-60-70-56-50", "M-46-97C-42-84-44-68-40-50"]) g.stroke(new Path2D(d));
  santa(g, t);
  // shell
  const shell = new Path2D("M-90-90C-106-58-98-16-58-4C-20 5 40 4 66-4C94-13 104-40 95-62C89-78 100-93 114-86C122-81 119-70 111-72C115-80 105-83 102-74C104-52 88-33 58-34C24-33-6-35-28-43C-54-54-68-76-71-100C-74-114-92-110-90-90Z");
  g.fillStyle = fade(g.createLinearGradient(0, -100, 0, 4), [[0, "#c4343a"], [0.45, "#94181f"], [0.8, "#5a0b12"], [1, "#30060a"]]); g.fill(shell);
  g.save(); g.clip(shell);
  g.strokeStyle = "rgba(255,190,170,0.35)"; g.lineWidth = 7; g.filter = "blur(3px)"; g.stroke(new Path2D("M-84-84C-88-52-70-32-34-24C0-18 50-18 84-34"));
  g.strokeStyle = "rgba(0,0,0,0.45)"; g.lineWidth = 12; g.stroke(new Path2D("M-96-40C-88-8-40 6 10 5C60 6 96-6 104-44"));
  g.filter = "none";
  g.strokeStyle = gold; g.lineWidth = 1.700; // gilded scrollwork
  for (const [x, s, f] of [[-46, 1, 1], [-8, 0.9, -1], [30, 0.9, 1], [66, 0.75, -1]]) {
    g.save(); g.translate(x, -17); g.scale(s * f, s);
    g.stroke(new Path2D("M-16 5C-10-9 6-11 9-2C10 5 1 7 0 1C0-3 5-3 5 0M-16 5C-20 9-25 5-22 1M9-2C13-9 18-8 20-4"));
    g.restore();
  }
  g.restore();
  g.strokeStyle = fade(g.createLinearGradient(0, -110, 0, -20), GOLD); g.lineWidth = 3;
  g.stroke(new Path2D("M111-72C115-80 105-83 102-74C104-52 88-33 58-34C24-33-6-35-28-43C-54-54-68-76-71-100C-74-114-92-110-90-90C-106-58-98-16-58-4"));
  g.lineWidth = 1.800; g.stroke(new Path2D("M-58-4C-20 5 40 4 66-4C94-13 104-40 95-62"));
  // lantern on the bow
  g.fillStyle = "#2a1c10"; g.fillRect(104, -66, 9, 13); g.fillStyle = "#ffd98a"; g.fillRect(105.500, -64, 6, 9);
}
function santa(g, t) {
  const red = (x0, y0, x1, y1) => fade(g.createLinearGradient(x0, y0, x1, y1), [[0, "#c9353a"], [0.5, "#971c22"], [1, "#4e0b11"]]);
  const sway = Math.sin(t * 2.2) * 0.03;
  g.save(); g.translate(8, -44); g.rotate(sway); g.translate(-8, 44);
  // coat
  g.fillStyle = fade(g.createRadialGradient(18, -88, 6, 6, -66, 52), [[0, "#cf3b3f"], [0.5, "#9b1d23"], [1, "#470a0f"]]);
  g.fill(new Path2D("M-26-34C-34-66-24-94 0-101C20-104 36-92 40-68C43-54 42-44 40-32Z"));
  g.strokeStyle = "rgba(40,4,8,0.5)"; g.lineWidth = 1.800; for (const d of ["M-14-88C-20-70-18-52-14-40", "M-2-60C-6-52-6-46-4-38", "M32-74C36-62 36-52 34-42"]) g.stroke(new Path2D(d));
  g.strokeStyle = "#17100c"; g.lineWidth = 6.500; g.stroke(new Path2D("M-26-50C-6-42 24-42 41-50"));
  g.strokeStyle = "#e0b04c"; g.lineWidth = 2; g.strokeRect(17, -50, 9, 8);
  fur(g, [[20, -92], [23, -76], [23, -52]], 9);
  // arm with the reins
  g.strokeStyle = red(20, -90, 50, -60); g.lineWidth = 16; g.stroke(new Path2D("M14-84C24-68 36-62 52-63"));
  g.strokeStyle = "rgba(255,170,160,0.25)"; g.lineWidth = 3; g.stroke(new Path2D("M16-89C27-74 38-68 50-69"));
  fur(g, [[53, -70], [55, -57]], 9);
  g.fillStyle = "#1a120e"; g.beginPath(); g.ellipse(62, -62, 7, 5.500, 0.2, 0, TAU); g.fill();
  // head
  g.fillStyle = fade(g.createRadialGradient(20, -119, 2, 13, -113, 17), [[0, "#f3c6a2"], [0.6, "#d79a75"], [1, "#8f5a42"]]);
  g.beginPath(); g.ellipse(14, -113, 13.500, 14.500, 0.05, 0, TAU); g.fill();
  g.fillStyle = "rgba(204,84,66,0.5)"; g.beginPath(); g.arc(19, -109, 4, 0, TAU); g.fill();
  g.fillStyle = "#dd9474"; g.beginPath(); g.ellipse(27.500, -111.500, 4, 3.300, 0.1, 0, TAU); g.fill();
  g.fillStyle = "#20140f"; g.beginPath(); g.ellipse(21.500, -116, 1.500, 1.200, 0, 0, TAU); g.fill();
  // beard: soft tufts over a full shape, blown back a little
  const wind = Math.sin(t * 5) * 1.500;
  g.fillStyle = fade(g.createLinearGradient(10, -110, 14, -72), [[0, "#fbfbfd"], [0.55, "#e3e8f0"], [1, "#b4bfcf"]]);
  g.fill(new Path2D(`M1-115C-5-101-6-86 ${2 + wind}-77C${9 + wind}-69 ${19 + wind}-70 ${25 + wind}-78C32-87 33-98 29-105C24-108 20-104 15-105C9-106 6-110 1-115Z`));
  fur(g, [[0, -108], [-2, -96], [1 + wind, -83], [12 + wind, -74], [23 + wind, -79], [29, -90], [30, -101]], 8);
  g.lineWidth = 1.300;
  for (let i = 0; i < 9; i++) { // a few waves of light and shade
    const x = 3 + i * 3; g.strokeStyle = i % 2 ? "rgba(128,142,166,0.28)" : "rgba(255,255,255,0.6)";
    g.beginPath(); g.moveTo(x, -101); g.bezierCurveTo(x - 4, -94, x + 3, -88, lerp(x, 14, 0.4) + wind, -79); g.stroke();
  }
  g.fillStyle = "#f7f8fb"; g.beginPath(); g.moveTo(14, -106); g.quadraticCurveTo(22, -110, 32, -104); g.quadraticCurveTo(24, -101, 14, -106); g.fill();
  g.strokeStyle = "#eef1f6"; g.lineWidth = 2; g.beginPath(); g.moveTo(18, -120.500); g.lineTo(25, -120); g.stroke();
  // hat, streaming behind
  const f1 = Math.sin(t * 6) * 3, f2 = Math.sin(t * 6 - 0.9) * 5;
  g.fillStyle = red(10, -146, -6, -118);
  g.fill(new Path2D(`M22-141C6-152-14 ${-148 + f1}-30 ${-131 + f2}C-20 ${-129 + f2}-6 ${-127 + f1} 3-121Z`));
  g.fill(new Path2D("M0-121C0-140 12-148 24-141C30-136 30-128 29-122C18-128 8-127 0-121Z"));
  g.strokeStyle = "rgba(40,4,8,0.4)"; g.lineWidth = 1.300; g.stroke(new Path2D(`M14-141C0-142-12 ${-138 + f1}-24 ${-130 + f2}`));
  fur(g, [[-1, -121.500], [12, -126.500], [30, -122.500]], 8);
  fur(g, [[-32, -128 + f2], [-31, -127 + f2]], 12);
  g.restore();
}

// ─── falling presents
const WRAPS = [
  ["#b3262e", "#6d0f16", "#f0cf7f"], ["#1f6d54", "#0c3a2d", "#f3e3b6"], ["#2b528f", "#132a50", "#e9eef7"],
  ["#c79a3a", "#7a5614", "#8f1a22"], ["#e8e2d6", "#a79f92", "#b3262e"],
];
function paintGift([light, dark, ribbon], shape) { // a wrapped box seen slightly from above, 100 × 100
  const c = sheet(200, 200), g = c.getContext("2d");
  g.scale(2, 2);
  const w = shape === 1 ? 64 : 52, h = shape === 2 ? 50 : 38, d = 15, x = 50 - (w + d) / 2, y = 92 - h;
  const face = (pts, a, b) => {
    g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.closePath();
    g.fillStyle = fade(g.createLinearGradient(pts[0][0], pts[0][1], pts[2][0], pts[2][1]), [[0, a], [1, b]]); g.fill();
  };
  const top = y - d * 0.75, lid = 10;
  face([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], light, dark); // front
  face([[x + w, y], [x + w + d, top], [x + w + d, top + h], [x + w, y + h]], dark, "#0b0a10"); // side
  g.fillStyle = "rgba(255,255,255,0.09)"; // pattern on the paper
  for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(x + 6 + (i * 17) % (w - 8), y + 14 + (i * 11) % (h - 16), 1.5, 0, TAU); g.fill(); }
  const mid = x + w * 0.5, rw = 8;
  const band = fade(g.createLinearGradient(mid - rw / 2, 0, mid + rw / 2, 0), [[0, ribbon], [0.35, "#fff8e2"], [1, ribbon]]);
  g.fillStyle = band; g.fillRect(mid - rw / 2, y, rw, h);
  g.globalAlpha = 0.5; face([[x + w + d * 0.36, y - d * 0.27], [x + w + d * 0.64, y - d * 0.48], [x + w + d * 0.64, y - d * 0.48 + h], [x + w + d * 0.36, y - d * 0.27 + h]], ribbon, "#2a1a10"); g.globalAlpha = 1;
  g.fillStyle = "rgba(0,0,0,0.28)"; g.fillRect(x, y + lid, w, 2.5); // shadow under the lid
  face([[x - 2, y - 2], [x + w + 2, y - 2], [x + w + 2, y + lid], [x - 2, y + lid]], light, dark);
  face([[x + w + 2, y - 2], [x + w + d + 2, top - 2], [x + w + d + 2, top + lid], [x + w + 2, y + lid]], dark, "#0b0a10");
  face([[x - 2, y - 2], [x + d - 2, top - 2], [x + w + d + 2, top - 2], [x + w + 2, y - 2]], "#ffffff", light); // moonlit top
  g.globalAlpha = 0.45; face([[x - 2, y - 2], [x + d - 2, top - 2], [x + w + d + 2, top - 2], [x + w + 2, y - 2]], light, light); g.globalAlpha = 1;
  g.fillStyle = band; g.fillRect(mid - rw / 2, y - 2, rw, lid + 2);
  g.beginPath(); g.moveTo(mid - rw / 2, y - 2); g.lineTo(mid - rw / 2 + d, top - 2); g.lineTo(mid + rw / 2 + d, top - 2); g.lineTo(mid + rw / 2, y - 2); g.fillStyle = ribbon; g.fill();
  // bow
  const bx = mid + d / 2, by = (y + top) / 2 - 3;
  for (const s of [-1, 1]) {
    g.fillStyle = fade(g.createRadialGradient(bx + s * 9, by - 9, 1, bx + s * 9, by - 7, 13), [[0, "#fff6dc"], [0.5, ribbon], [1, "#4a2c12"]]);
    g.beginPath(); g.moveTo(bx, by); g.bezierCurveTo(bx + s * 4, by - 19, bx + s * 24, by - 19, bx + s * 20, by - 6); g.bezierCurveTo(bx + s * 17, by + 1, bx + s * 6, by + 2, bx, by); g.fill();
    g.fillStyle = "rgba(40,20,8,0.45)"; g.beginPath(); g.ellipse(bx + s * 12, by - 7, 5, 3, s * -0.3, 0, TAU); g.fill();
  }
  g.fillStyle = ribbon; g.beginPath(); g.arc(bx, by - 2, 4, 0, TAU); g.fill();
  return c;
}

// ─── the show
export function startSanta(back, front, { gifts = false, onDone }) {
  const seconds = gifts ? 9.2 : 7.5, tail = gifts ? 2.1 : 0.7; // time to let the last presents land
  const bg = back.getContext("2d"), fg = front.getContext("2d");
  let W, H, dpr, S, moon, sky, hills, clouds, team, rim, raf = 0, t0 = 0, last = 0, done = false;
  const lite = fxQuality() === "lite"; // weak device: the same flight at screen sharpness 1, 30 frames, less dust and snow
  let frames = 0;
  let shrink = 1, sum = 0, n = 0; // the picture gets coarser until the device keeps up
  let dust = [];
  let flakes = [];
  let presents = []; // { x, y, vx, vy, turn, spin, size, img, land, rest }
  let puffs = [];
  let nextGift = 0.9, dropped = 0;
  const wrapped = gifts ? WRAPS.map((w, i) => paintGift(w, i % 3)) : [];
  const glow = sheet(64, 64), gg = glow.getContext("2d");
  gg.fillStyle = fade(gg.createRadialGradient(32, 32, 0, 32, 32, 32), [[0, "rgba(255,246,214,1)"], [0.25, "rgba(255,212,128,0.75)"], [1, "rgba(255,170,60,0)"]]);
  gg.fillRect(0, 0, 64, 64);

  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    dpr = (lite ? 1 : Math.min(window.devicePixelRatio || 1, 1.75)) * shrink;
    for (const c of [back, front]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    S = clamp((W * 0.6) / 780, 0.4, 1.6);
    moon = { x: W * 0.5, y: H * 0.36, r: Math.min(W * 0.36, H * 0.29) };
    const big = (fn) => { // paint scenery at screen sharpness
      const c = fn(W * dpr, H * dpr);
      return c;
    };
    sky = big((w, h) => paintSky(w, h, { x: moon.x * dpr, y: moon.y * dpr, r: moon.r * dpr }));
    hills = big(paintHills);
    clouds = [
      { img: paintCloud(900, 260, 11, "214,226,240"), x: -0.12, y: 0.4, w: 0.75, v: 0.016, a: 0.75 },
      { img: paintCloud(900, 240, 29, "190,206,228"), x: 0.52, y: 0.5, w: 0.7, v: 0.011, a: 0.8 },
      { img: paintCloud(900, 220, 53, "160,180,210"), x: 0.2, y: 0.06, w: 0.55, v: 0.008, a: 0.45 },
    ];
    team = sheet(W * dpr, H * dpr);
    rim = sheet(W * dpr, H * dpr);
    const rnd = seeded(3);
    flakes = Array.from({ length: lite ? clamp(Math.round(W / 34), 12, 40) : clamp(Math.round(W / 14), 30, 110) }, () => ({ x: rnd() * W, y: rnd() * H, r: 0.7 + rnd() ** 3 * 3.2, v: 24 + rnd() * 46, s: rnd() * TAU }));
  }

  const pathY = (x) => { const k = (x - moon.x) / (W * 0.5); return moon.y + moon.r * 0.22 - k * H * 0.085 + k * k * H * 0.05 + Math.sin(k * 5) * H * 0.012; };
  const spot = (x) => ({ x, y: pathY(x), a: Math.atan2(pathY(x + 6) - pathY(x - 6), 12) });
  const world = (p, lx, ly) => { const c = Math.cos(p.a), s = Math.sin(p.a); return [p.x + (lx * c - ly * s) * S, p.y + (lx * s + ly * c) * S]; };

  function drawTeam(g, t, k) {
    const PAIR = 132, FIRST = 218, length = FIRST + PAIR * 3 + 100;
    const x0 = lerp(-(length - 100) * S - 60, W + 150 * S, k); // where the sleigh is
    const car = spot(x0);
    const pairs = [0, 1, 2, 3].map((i) => {
      const p = spot(x0 + (FIRST + i * PAIR) * S);
      p.y += Math.sin(t * 5 - i * 0.9) * 3 * S;
      return p;
    });
    const put = (p, dx, dy, fn) => { g.save(); g.translate(p.x + dx * S, p.y + dy * S); g.rotate(p.a); g.scale(S, S); fn(); g.restore(); };
    const rope = (from, to, w, c, sag) => { g.strokeStyle = c; g.lineWidth = w * S; g.beginPath(); g.moveTo(...from); g.quadraticCurveTo((from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + sag * S, ...to); g.stroke(); };
    pairs.forEach((p, i) => put(p, 13, -11, () => reindeer(g, t * 10.5 - i * 1.25 + 0.9, { far: true })));
    const hand = world(car, 66, -62);
    pairs.forEach((p, i) => rope(i ? world(pairs[i - 1], 20, -10) : world(car, 98, -34), world(p, 14, -8), 2.2, "#3a1512", 3));
    pairs.forEach((p, i) => put(p, 0, 0, () => reindeer(g, t * 10.5 - i * 1.25, { lead: i === 3 })));
    rope(hand, world(pairs[0], 38, -34), 1.4, "#54231b", 12);
    pairs.slice(1).forEach((p, i) => rope(world(pairs[i], 38, -34), world(p, 38, -34), 1.4, "#54231b", 9));
    put(car, 0, Math.sin(t * 3.1) * 2, () => sleigh(g, t));
    return { car, pairs };
  }

  // A present leaves the sleigh and comes down beside the logo, never behind it.
  function drop(car, n) {
    const [x, y] = world(car, -96, -40), size = Math.max(S, 0.62) * (40 + ((n * 7) % 5) * 5);
    const land = H * (0.9 + ((n * 37) % 10) * 0.008), pull = H * 0.42;
    const vy = -H * 0.05, fall = (-vy + Math.sqrt(vy * vy + 2 * pull * Math.max(10, land - y))) / pull;
    let to = clamp(x + (n % 2 ? 26 : -40) * S, size, W - size);
    const clear = Math.min(W * 0.36, 175);
    if (Math.abs(to - W / 2) < clear) to = W / 2 + (to < W / 2 ? -1 : 1) * (clear + ((n * 29) % 50));
    const open = (v) => (W > 900 ? clamp(v, W * 0.16, W * 0.865) : clamp(v, size * 0.6, W - size * 0.6)); // clear of the big pines
    const free = (v) => Math.abs(v - W / 2) >= clear * 0.95 && presents.every((p) => Math.abs(p.to - v) > size * 0.95);
    to = open(to);
    for (let k = 1; k < 24 && !free(to); k++) { // nearest open spot
      const next = open(to + (k % 2 ? 1 : -1) * k * size * 0.3);
      if (free(next)) { to = next; break; }
    }
    presents.push({ to, x, y, vx: (to - x) / fall, vy, pull, land, size, img: wrapped[n % wrapped.length], turn: 0, spin: ((n % 2 ? 1 : -1) * (1 + (n % 3) * 0.5) * TAU * 0.5) / fall, rest: 0, tilt: ((n * 13) % 7 - 3) * 0.05 });
  }
  function drawPresents(dt) {
    presents.sort((a, b) => a.land - b.land);
    for (const p of presents) {
      if (!p.rest) {
        p.vy += p.pull * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.turn += p.spin * dt;
        if (Math.random() < 0.5) dust.push({ x: p.x, y: p.y, vx: 0, vy: 10, life: 0.8, d: 1.2, r: 1.5 + Math.random() * 2, p: Math.random() * TAU });
        if (p.y >= p.land) {
          p.y = p.land; p.rest = 0.001;
          for (let i = 0; i < 16; i++) puffs.push({ x: p.x + (Math.random() - 0.5) * p.size, y: p.land, vx: (Math.random() - 0.5) * 130, vy: -30 - Math.random() * 90, r: 1.5 + Math.random() * 4, life: 0.8 });
        }
      } else p.rest += dt;
      const squash = p.rest ? Math.exp(-p.rest * 7) * Math.cos(p.rest * 22) * 0.2 : 0;
      bg.save();
      if (p.rest) { // sunk a little into the snow, with a shadow
        bg.fillStyle = "rgba(24,48,80,0.35)"; bg.beginPath(); bg.ellipse(p.x + p.size * 0.1, p.land, p.size * 0.52, p.size * 0.1, 0, 0, TAU); bg.fill();
        bg.translate(p.x, p.land + p.size * 0.06); bg.rotate(p.tilt); bg.scale(1 + squash, 1 - squash);
        bg.drawImage(p.img, -p.size / 2, -p.size * 0.93, p.size, p.size);
      } else {
        bg.translate(p.x, p.y - p.size * 0.4); bg.rotate(p.turn);
        bg.drawImage(p.img, -p.size / 2, -p.size * 0.6, p.size, p.size);
      }
      bg.restore();
      if (p.rest) { // snow heaped against it
        for (const [dx, dy, w] of [[-0.24, 0.06, 0.3], [0.04, 0.085, 0.36], [0.28, 0.05, 0.24]]) {
          bg.save();
          bg.translate(p.x + dx * p.size, p.land + dy * p.size);
          bg.scale(w * p.size * Math.min(1, p.rest * 6), p.size * 0.085);
          bg.fillStyle = fade(bg.createRadialGradient(0, 0, 0, 0, 0, 1), [[0, "rgba(206,221,233,1)"], [0.55, "rgba(190,208,223,0.85)"], [1, "rgba(170,192,211,0)"]]);
          bg.fillRect(-1, -1, 2, 2);
          bg.restore();
        }
      }
    }
    for (const p of puffs) {
      p.life -= dt; p.vy += 240 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      bg.globalAlpha = clamp(p.life * 1.5, 0, 0.85); bg.fillStyle = "#f3f8fc"; bg.beginPath(); bg.arc(p.x, p.y, p.r, 0, TAU); bg.fill();
    }
    bg.globalAlpha = 1;
    puffs = puffs.filter((p) => p.life > 0);
  }

  function frame(now) {
    if (done) return;
    raf = requestAnimationFrame(frame);
    if (lite && last && now - last < 30) return;
    t0 ||= now;
    frames += 1;
    if (last && now - last < 400) { sum += now - last; n += 1; }
    if (n === 24) {
      const ms = sum / n;
      sum = n = 0;
      if (ms > (lite ? 46 : 28)) {
        if (shrink > 0.5) { shrink *= 0.7; resize(); }
        else if (ms > 90) { markSlow(); done = true; cancelAnimationFrame(raf); onDone(); return; } // a slide show: straight to the page
      }
    }
    const t = (now - t0) / 1000, dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (t > seconds) { if (!lite && !document.hidden && frames / t < 32) markSlow(); done = true; cancelAnimationFrame(raf); onDone(); return; }

    // back
    bg.setTransform(1, 0, 0, 1, 0, 0);
    bg.drawImage(sky, 0, 0);
    bg.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const c of clouds) {
      const w = Math.max(W, 700) * c.w, h = w * 0.28;
      bg.globalAlpha = c.a;
      bg.drawImage(c.img, (c.x + c.v * t) * W, c.y * H - h * 0.5, w, h);
    }
    bg.globalAlpha = 1;
    bg.setTransform(1, 0, 0, 1, 0, 0);
    bg.drawImage(hills, 0, 0);

    // team, on its own sheet so moonlight can be laid on it
    const g = team.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, team.width, team.height);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const { car, pairs } = drawTeam(g, t, clamp((t - 0.25) / (seconds - tail), 0, 1));
    if (gifts) {
      if (t > nextGift && car.x > 70 * S && car.x < W * 0.98) { drop(car, dropped++); nextGift = t + 0.42; }
      bg.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawPresents(dt);
    }
    // edge light: the shape minus itself moved down
    if (!lite) {
    const r = rim.getContext("2d");
    r.globalCompositeOperation = "source-over";
    r.clearRect(0, 0, rim.width, rim.height);
    r.drawImage(team, 0, 0);
    r.globalCompositeOperation = "destination-out";
    r.drawImage(team, -0.7 * S * dpr, 1.7 * S * dpr);
    r.globalCompositeOperation = "source-in";
    r.fillStyle = "#ffe6b0";
    r.fillRect(0, 0, rim.width, rim.height);
    }
    // night over the colours; darkest in front of the moon
    g.globalCompositeOperation = "source-atop";
    g.fillStyle = fade(g.createRadialGradient(moon.x, moon.y, moon.r * 0.3, moon.x, moon.y, moon.r * 1.9), [[0, "rgba(16,16,34,0.5)"], [0.5, "rgba(14,20,42,0.38)"], [1, "rgba(12,24,52,0.2)"]]);
    g.fillRect(0, 0, W, H);

    // front
    fg.setTransform(1, 0, 0, 1, 0, 0);
    fg.clearRect(0, 0, front.width, front.height);
    fg.setTransform(dpr, 0, 0, dpr, 0, 0);
    const spill = (p, lx, ly, n) => {
      for (let i = 0; i < n; i++) {
        const [x, y] = world(p, lx + (Math.random() - 0.5) * 60, ly);
        dust.push({ x, y, vx: -30 - Math.random() * 60, vy: 6 + Math.random() * 34, life: 1, d: 0.45 + Math.random() * 0.6, r: (1 + Math.random() ** 2 * 5) * S, p: Math.random() * TAU });
      }
    };
    if (dt) { spill(car, -90, 18, lite ? 2 : 4); if (Math.random() < 0.7) spill(pairs[(Math.random() * 4) | 0], 0, 48, 1); }
    fg.globalCompositeOperation = "lighter";
    for (const p of dust) {
      p.life -= dt * p.d; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt * 0.8;
      fg.globalAlpha = clamp(p.life, 0, 1) * (0.55 + 0.45 * Math.sin(t * 14 + p.p));
      fg.drawImage(glow, p.x - p.r * 1.6, p.y - p.r * 1.6, p.r * 3.2, p.r * 3.2);
    }
    dust = dust.filter((p) => p.life > 0);
    fg.globalCompositeOperation = "source-over";
    fg.globalAlpha = 1;
    fg.setTransform(1, 0, 0, 1, 0, 0);
    fg.drawImage(team, 0, 0);
    fg.globalAlpha = 0.85;
    if (!lite) fg.drawImage(rim, 0, 0);
    fg.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Rudolph's nose and the lantern
    fg.globalCompositeOperation = "lighter";
    const lamp = (x, y, rad, c, a) => { fg.globalAlpha = a; fg.fillStyle = fade(fg.createRadialGradient(x, y, 0, x, y, rad), [[0, c], [1, "rgba(0,0,0,0)"]]); fg.fillRect(x - rad, y - rad, rad * 2, rad * 2); };
    lamp(...world(pairs[3], 96, -46), 24 * S, "rgba(255,70,50,1)", 0.6 + 0.2 * Math.sin(t * 5));
    lamp(...world(car, 108, -59), 34 * S, "rgba(255,190,90,1)", 0.55);
    fg.globalCompositeOperation = "source-over";
    fg.fillStyle = "#f4f9ff";
    for (const f of flakes) {
      f.y += f.v * dt; f.s += dt; f.x += Math.sin(f.s) * 12 * dt;
      if (f.y > H + 5) { f.y = -5; f.x = Math.random() * W; }
      fg.globalAlpha = f.r > 2 ? 0.4 : 0.75;
      fg.beginPath(); fg.arc(f.x, f.y, f.r, 0, TAU); fg.fill();
    }
    fg.globalAlpha = 1;
  }

  resize();
  window.addEventListener("resize", resize);
  raf = requestAnimationFrame(frame);
  return () => { done = true; cancelAnimationFrame(raf); window.removeEventListener("resize", resize); };
}
