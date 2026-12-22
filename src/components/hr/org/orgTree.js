// Helpers for the flat node list the backend sends ({ id, parentId, dx, dy, designation, team, users }).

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

// ─── canvas layout ───────────────────────────────────────────────
export const CARD_W = 200;
const CARD_H = 76;                        // until the real height is measured
const GAP_X = 40;
const GAP_Y = 72;

/**
 * Where every visible card goes: a tidy tree (children centred under their senior, one row per
 * level) plus how far each card was dragged. A drag carries the whole branch.
 *   heights { id: px } · drag { id, dx, dy } | null (a card being dragged now)
 * → Map id → { node, x, y, h }  (x, y = top left)
 */
export function layoutTree(roots, closed, heights, drag) {
  const kids = (n) => (closed.has(n.id) ? [] : n.children);
  const h = (n) => heights[n.id] || CARD_H;

  const width = new Map();
  const rowH = [];
  const measure = (n, depth) => {
    rowH[depth] = Math.max(rowH[depth] || 0, h(n));
    const below = kids(n).reduce((sum, k, i) => sum + measure(k, depth + 1) + (i ? GAP_X : 0), 0);
    width.set(n.id, Math.max(CARD_W, below));
    return width.get(n.id);
  };
  roots.forEach((r) => measure(r, 0));
  const rowY = rowH.map((_, d) => rowH.slice(0, d).reduce((s, v) => s + v + GAP_Y, 0));

  const out = new Map();
  const place = (n, depth, left, ox, oy) => {
    const mx = ox + (n.dx || 0) + (drag?.id === n.id ? drag.dx : 0);
    const my = oy + (n.dy || 0) + (drag?.id === n.id ? drag.dy : 0);
    const w = width.get(n.id);
    out.set(n.id, { node: n, x: left + (w - CARD_W) / 2 + mx, y: rowY[depth] + my, h: h(n) });
    const list = kids(n);
    const below = list.reduce((s, k, i) => s + width.get(k.id) + (i ? GAP_X : 0), 0);
    let at = left + (w - below) / 2;
    for (const k of list) {
      place(k, depth + 1, at, mx, my);
      at += width.get(k.id) + GAP_X;
    }
  };
  let left = 0;
  for (const r of roots) {
    place(r, 0, left, 0, 0);
    left += width.get(r.id) + GAP_X * 2;
  }
  return out;
}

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

/**
 * The line from a senior's card to a card below it, leaving from the side that faces it: normally
 * the bottom, the left / right when the card was dragged beside it, the top when dragged above.
 *   boss, card = layoutTree entries → { d, end }
 */
export function linkLine(boss, card) {
  const mid = (p) => ({ x: p.x + CARD_W / 2, y: p.y + p.h / 2 });
  const line = (a, end, dir) => ({ d: curve(a, end, dir), end });
  if (card.y >= boss.y + boss.h + 24) {
    return line({ x: mid(boss).x, y: boss.y + boss.h }, { x: mid(card).x, y: card.y }, "bottom");
  }
  if (card.x >= boss.x + CARD_W + 16) return line({ x: boss.x + CARD_W, y: mid(boss).y }, { x: card.x, y: mid(card).y }, "right");
  if (card.x + CARD_W <= boss.x - 16) return line({ x: boss.x, y: mid(boss).y }, { x: card.x + CARD_W, y: mid(card).y }, "left");
  return line({ x: mid(boss).x, y: boss.y }, { x: mid(card).x, y: card.y + card.h }, "top");
}
