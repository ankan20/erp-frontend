// Helpers for the flat node list the backend sends ({ id, parentId, designation, team, users }).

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
