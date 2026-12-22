// The suggested tree of a project that has none is edited on the page only, until Save. These do to
// the page's data what the backend does to a saved tree (app/modules/hr/org/service.py).
import { roleKey } from "./orgTree";

const patch = (d, id, change) => ({ ...d, nodes: d.nodes.map((n) => (n.id === id ? { ...n, ...change } : n)) });
const role = ({ designationId, designation, teamId, team, users }) => ({ designationId, designation, teamId, team, users });

export const draftOps = {
  add(d, { role: r, placement, ref, levelGap }) {
    const id = Math.min(0, ...d.nodes.map((n) => n.id)) - 1;
    const between = placement === "parent";
    const node = {
      ...role(r), id, inSettings: true, childSide: null,
      parentId: placement === "root" ? null : placement === "child" ? ref.id : ref.parentId,
      dx: between ? ref.dx : 0, dy: between ? ref.dy : 0,
      levelGap: placement === "child" ? levelGap || 1 : placement === "parallel" ? ref.levelGap : 1,
    };
    const nodes = between
      ? d.nodes.flatMap((n) => (n.id === ref.id
        ? [node, { ...n, parentId: id, dx: 0, dy: 0, levelGap: Math.max(1, n.levelGap - 1) }] : [n]))
      : [...d.nodes, node];
    return { ...d, nodes, unplaced: d.unplaced.filter((x) => roleKey(x) !== roleKey(r)) };
  },
  move: (d, { id, parentId }) => {
    const n = { ...d.nodes.find((x) => x.id === id), parentId, dx: 0, dy: 0, levelGap: 1 };
    return { ...d, nodes: [...d.nodes.filter((x) => x.id !== id), n] };
  },
  // a designation was created (old = null), renamed or given another person
  setRole(d, old, fresh) {
    if (!old) return { ...d, unplaced: [...d.unplaced, role(fresh)] };
    const swap = (x) => (roleKey(x) === roleKey(old) ? { ...x, ...role(fresh) } : x);
    return { ...d, nodes: d.nodes.map(swap), unplaced: d.unplaced.map(swap) };
  },
  dropRole(d, old) {
    const node = d.nodes.find((n) => roleKey(n) === roleKey(old));
    const next = node ? draftOps.remove(d, { id: node.id }) : d;
    return { ...next, unplaced: next.unplaced.filter((x) => roleKey(x) !== roleKey(old)) };
  },
  look: (d, { id, ...change }) => patch(d, id, change),
  place: (d, { id, dx, dy }) => patch(d, id, { dx, dy }),
  arrange: (d) => ({ ...d, nodes: d.nodes.map((n) => ({ ...n, dx: 0, dy: 0 })) }),
  remove: (d, { id }) => {
    const gone = d.nodes.find((n) => n.id === id);
    return {
      ...d,
      nodes: d.nodes.filter((n) => n.id !== id).map((n) => (n.parentId === id ? { ...n, parentId: gone.parentId, dx: 0, dy: 0 } : n)),
      unplaced: [...d.unplaced, role(gone)],
    };
  },
};
