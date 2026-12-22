// Helpers for the flat node list the backend sends ({ id, parentId, dx, dy, levelGap, childSide, designation, team, users }).

export const roleKey = (r) => `${r.designationId}:${r.teamId ?? ""}`;
export const roleLabel = (r) => (r.team ? `${r.designation} (${r.team})` : r.designation);
export const peopleOf = (r) => r.users.map((u) => u.name).join(", ") || "Vacant";

export function buildTree(nodes) {
  const by = new Map(nodes.map((n) => [n.id, { ...n, children: [] }]));
  const roots = [];
  for (const n of by.values()) (by.get(n.parentId)?.children || roots).push(n);
  return roots;
}

export function ancestorIds(nodes, id) {
  const parent = new Map(nodes.map((n) => [n.id, n.parentId]));
  const out = [];
  for (let p = parent.get(id); p != null && !out.includes(p); p = parent.get(p)) out.push(p);
  return out;
}

export const descendantIds = (nodes, id) =>
  new Set(nodes.filter((n) => ancestorIds(nodes, n.id).includes(id)).map((n) => n.id));

/** { id: level } — 0 = top. A card with levelGap 2 is drawn a level lower (grandchild), whoever it reports to. */
export function levelsOf(nodes) {
  const by = new Map(nodes.map((n) => [n.id, n]));
  const out = {};
  const level = (n) => (out[n.id] ??= by.has(n.parentId) ? level(by.get(n.parentId)) + (n.levelGap || 1) : 0);
  nodes.forEach(level);
  return out;
}

// ─── canvas layout ───────────────────────────────────────────────
export const CARD_W = 170;
export const AVATAR = 84;                 // the circle; lines at the sides meet its middle
const CARD_H = 142;                       // until the real height is measured
const GAP_X = 26;
const GAP_Y = 58;
const GAP_SIDE = 64;                      // senior → column of cards beside it
const GAP_STACK = 22;                     // between cards of such a column
const HALF = CARD_W / 2;

// Where the people below a card go. Automatic: a tail end with several people and nobody under
// them opens to the outside (first card of a row → left, last → right), the rest go below.
function sideFor(node, kids, index, count) {
  if (node.childSide) return node.childSide;
  if (count < 2 || kids.length < 2 || kids.some((k) => k.children.length)) return "bottom";
  return index === 0 ? "left" : index === count - 1 ? "right" : "bottom";
}

/**
 * Where every visible card goes: rows per level, cards beside their senior where asked, plus how far
 * each card was dragged (a drag carries the whole branch).
 *   heights { id: px } · drag { id, dx, dy } | null (a card being dragged now)
 * → Map id → { node, x, y, h, level, beside }  (x, y = top left; beside = left | right | null)
 */
export function layoutTree(roots, closed, heights, drag) {
  const kidsOf = (n) => (closed.has(n.id) ? [] : n.children);
  const h = (n) => heights[n.id] || CARD_H;
  const plan = new Map();                 // id → { level, dir, left, right, kids: […] }
  const rowH = [];

  // a card inside a side column, with its own people further out: size of the block
  const column = (n, level) => {
    const kids = kidsOf(n).map((k) => column(k, level + (k.levelGap || 1)));
    const inner = stackSize(kids);
    plan.set(n.id, { level, kids: kidsOf(n), inner });
    return { n, w: CARD_W + (kids.length ? GAP_SIDE + inner.w : 0), h: Math.max(h(n), inner.h), skip: (n.levelGap || 1) - 1 };
  };
  const stackSize = (blocks) => ({
    blocks,
    w: Math.max(0, ...blocks.map((b) => b.w + b.skip * (CARD_W + GAP_SIDE))),
    h: blocks.reduce((sum, b, i) => sum + b.h + (i ? GAP_STACK : 0), 0),
  });

  // a card standing in a level row: how far its branch reaches to the left and right of its middle
  const measure = (n, level, index, count) => {
    rowH[level] = Math.max(rowH[level] || 0, h(n));
    const kids = kidsOf(n);
    const dir = kids.length ? sideFor(n, kids, index, count) : "bottom";
    const p = { level, dir, kids, left: HALF, right: HALF };
    plan.set(n.id, p);
    if (dir !== "bottom") {
      p.inner = stackSize(kids.map((k) => column(k, level + (k.levelGap || 1))));
      p[dir] = HALF + GAP_SIDE + p.inner.w;
    } else if (kids.length) {
      let at = 0;
      p.at = kids.map((k, i) => {
        const b = measure(k, level + (k.levelGap || 1), i, kids.length);
        const mid = at + b.left;
        at = mid + b.right + GAP_X;
        return mid;
      });
      const mid = (p.at[0] + p.at[p.at.length - 1]) / 2;
      p.at = p.at.map((x) => x - mid);
      p.left = Math.max(HALF, mid);
      p.right = Math.max(HALF, at - GAP_X - mid);
    }
    return p;
  };
  const tops = roots.map((r) => measure(r, 0, 0, 1));
  const rowY = [];
  for (let i = 0, y = 0; i < rowH.length; i += 1) { rowY[i] = y; y += (rowH[i] || CARD_H) + GAP_Y; }

  const out = new Map();
  // cx = middle of the card, y = its top, both before any dragging; ox, oy = dragged so far
  const put = (n, cx, y, ox, oy, beside) => {
    const mx = ox + (n.dx || 0) + (drag?.id === n.id ? drag.dx : 0);
    const my = oy + (n.dy || 0) + (drag?.id === n.id ? drag.dy : 0);
    const p = plan.get(n.id);
    out.set(n.id, { node: n, x: cx - HALF + mx, y: y + my, h: h(n), level: p.level, beside });
    if (!p.kids.length) return;
    const dir = beside || p.dir;
    if (dir === "bottom") {
      p.kids.forEach((k, i) => put(k, cx + p.at[i], rowY[plan.get(k.id).level], mx, my, null));
      return;
    }
    const sign = dir === "left" ? -1 : 1;
    // centred on the circle, but kept clear of the cards higher up; one asked for by hand may have a
    // neighbour right above it, so it starts lower
    let top = y + (beside ? h(n) : AVATAR) / 2 - p.inner.h / 2;     // in a column: the block it was given
    if (!beside) top = Math.max(top, n.childSide ? y : rowY[Math.max(0, p.level - 1)]);
    for (const b of p.inner.blocks) {
      const kx = cx + sign * (HALF + GAP_SIDE + HALF + b.skip * (CARD_W + GAP_SIDE));
      put(b.n, kx, top + (b.h - h(b.n)) / 2, mx, my, dir);
      top += b.h + GAP_STACK;
    }
  };
  let left = 0;
  roots.forEach((r, i) => {
    put(r, left + tops[i].left, rowY[0], 0, 0, null);
    left += tops[i].left + tops[i].right + GAP_X * 2;
  });
  return out;
}

// ─── lines ───────────────────────────────────────────────────────

/** Soft S-curve between two points. `dir` = way the line leaves the first one. */
export function curve(a, b, dir = "bottom") {
  const sign = dir === "bottom" || dir === "right" ? 1 : -1;
  if (dir === "bottom" || dir === "top") {
    const k = Math.max(34, Math.abs(b.y - a.y) * 0.55) * sign;
    return `M${a.x},${a.y} C${a.x},${a.y + k} ${b.x},${b.y - k} ${b.x},${b.y}`;
  }
  const k = Math.max(34, Math.abs(b.x - a.x) * 0.55) * sign;
  return `M${a.x},${a.y} C${a.x + k},${a.y} ${b.x - k},${b.y} ${b.x},${b.y}`;
}

/** Straight line with rounded corners. The first bend is close to the senior, so brothers share it. */
export function elbow(a, b, dir = "bottom") {
  const up = dir === "bottom" || dir === "top";
  const span = up ? b.y - a.y : b.x - a.x;
  const bend = Math.sign(span || 1) * Math.min(Math.abs(span) / 2, up ? GAP_Y / 2 : HALF - AVATAR / 2 + GAP_SIDE / 2);   // beside: clear of the pill
  const across = up ? b.x - a.x : b.y - a.y;
  if (Math.abs(across) < 1) return `M${a.x},${a.y} L${b.x},${b.y}`;
  const r = Math.min(14, Math.abs(bend), Math.abs(across) / 2);
  const s = Math.sign(bend) * r, t = Math.sign(across) * r;
  return up
    ? `M${a.x},${a.y} V${a.y + bend - s} Q${a.x},${a.y + bend} ${a.x + t},${a.y + bend} H${b.x - t} Q${b.x},${a.y + bend} ${b.x},${a.y + bend + s} V${b.y}`
    : `M${a.x},${a.y} H${a.x + bend - s} Q${a.x + bend},${a.y} ${a.x + bend},${a.y + t} V${b.y - t} Q${a.x + bend},${b.y} ${a.x + bend + s},${b.y} H${b.x}`;
}

/**
 * The line from a senior's card to a card below it, leaving from the side that faces it.
 *   boss, card = layoutTree entries · draw = elbow | curve → path
 */
export function linkLine(boss, card, draw = elbow) {
  const mid = (p) => ({ x: p.x + HALF, y: p.y + AVATAR / 2 });
  const a = mid(boss), b = mid(card), r = AVATAR / 2;
  const right = b.x - a.x >= AVATAR + 24, left = a.x - b.x >= AVATAR + 24;
  const isBelow = card.y >= boss.y + boss.h + 20;
  const side = card.beside === "right" && right ? "right" : card.beside === "left" && left ? "left"
    : isBelow ? "bottom" : right ? "right" : left ? "left" : "top";
  if (side === "right") return draw({ x: a.x + r, y: a.y }, { x: b.x - r, y: b.y }, side);
  if (side === "left") return draw({ x: a.x - r, y: a.y }, { x: b.x + r, y: b.y }, side);
  if (side === "bottom") return draw({ x: a.x, y: boss.y + boss.h }, { x: b.x, y: card.y }, side);
  return draw({ x: a.x, y: boss.y }, { x: b.x, y: card.y + card.h }, side);
}

// ─── colours ─────────────────────────────────────────────────────
export const levelColor = (colors, level) => colors[Math.min(level, colors.length - 1)];

/** Black or white text, whichever reads better on the colour (WCAG luminance). */
export function textOn(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? "#1b2430" : "#ffffff";
}
