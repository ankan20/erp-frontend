// What dropping something on the chart means. The chart asks it for the hint while dragging and
// for the change on release, so the two never disagree. null = nothing can be dropped here.
//
// item: { type: "node", id }                         a card of the chart
//       { type: "new", kind: designation | department | post }   from "Drag to add"
// zone: "before" | "into" | "after"
import { isDepartment } from "./orgModel";

export function planDrop(model, item, target, zone) {
  if (!item || !target) return null;
  const { access } = model;
  const inDept = target.departmentId != null;
  const department = isDepartment(target) ? target : model.byId.get(target.departmentId);

  if (item.type === "new" && item.kind === "designation") {
    if (!department || !model.canAdd(department)) return null;
    return { text: inDept ? `New designation under ${target.title}` : `New designation in ${target.title}`, do: "add-designation", department, parentId: target.id };
  }
  if (item.type === "new") {
    if (!access.manage || inDept || (item.kind === "post" && isDepartment(target))) return null;
    return { text: `New ${item.kind} under ${target.title}`, do: "add-unit", parent: target, kind: item.kind };
  }
  const p = model.byId.get(item.id);
  if (!p || p.id === target.id || model.isBelow(target.id, p.id)) return null;
  const beside = zone !== "into" && target.parentId != null;
  if (p.departmentId != null) {                             // a designation: inside departments only
    if (!department || !model.canShape(p) || !model.canAdd(department)) return null;
    if (isDepartment(target)) {
      if (p.parentId === target.id) return null;
      return { text: `${p.title} moves to ${target.title}`, do: "place", id: p.id, parentId: target.id };
    }
  } else {                                                  // a department or post
    if (!access.manage || inDept) return null;
    if (!beside && isDepartment(target) && !isDepartment(p)) return null;
    if (beside && !isDepartment(p) && isDepartment(model.byId.get(target.parentId))) return null;
  }
  if (!beside) {
    if (p.parentId === target.id) return null;
    return { text: `${p.title} will report to ${target.title}`, do: "place", id: p.id, parentId: target.id };
  }
  const row = model.children(target.parentId).filter((x) => x.id !== p.id);
  return {
    text: `${p.title} ${zone} ${target.title}`, do: "place", id: p.id, parentId: target.parentId,
    index: row.findIndex((x) => x.id === target.id) + (zone === "after" ? 1 : 0),
  };
}
