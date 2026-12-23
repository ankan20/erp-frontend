"use client";

// The same chart as an indented, numbered list: for small screens, long names and keyboards.

import { Highlight } from "@/components/common/SearchCombobox";
import { FOUND } from "@/components/settings/role-designation/search";
import { isDepartment, paint, peopleIn, typeOf } from "./orgModel";

export default function OrgList({ model, projectId, words, hits, selectedId, onSelect }) {
  const rows = hits ? model.positions.filter((p) => hits.has(p.id)) : model.positions;
  return (
    <ul className="flex-1 min-w-0 overflow-auto border border-[#b5b5b5] bg-white">
      {rows.map((p) => {
        const dept = isDepartment(p);
        const { Icon } = typeOf(p);
        const people = dept ? [] : peopleIn(p, projectId);
        const open = p.departmentId ?? p.id;       // a designation opens its department
        return (
          <li key={p.id} className="border-b border-[#e3e8ed] last:border-b-0">
            <button
              type="button"
              onClick={() => onSelect(open)}
              aria-pressed={open === selectedId}
              className={`w-full flex items-center gap-2 py-[6px] pr-3 text-left text-[13px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#2b78c5] ${
                open === selectedId ? "bg-[#fdf0e3]" : "hover:bg-[#f3f8fc]"}`}
              style={{ paddingLeft: 12 + (p.level - 1) * 18 }}
            >
              {p.departmentId == null && <Icon size={16} className="shrink-0" style={{ color: paint(p, model.siteTeamId).solid }} />}
              <span className="shrink-0 tabular-nums text-[12px] text-[#64748b]">{p.number}</span>
              <span className={`min-w-0 ${p.departmentId == null ? "font-semibold" : ""}`}><Highlight text={p.title} words={words} markClassName={FOUND} /></span>
              <span className={`ml-auto min-w-0 max-w-[50%] truncate text-[12px] ${dept || people.length ? "text-[#475569]" : "text-[#9a5a12]"}`}>
                {dept ? model.teamName(p)
                  : people.length ? <Highlight text={people.map((x) => x.name).join(", ")} words={words} markClassName={FOUND} /> : "Vacant"}
              </span>
            </button>
          </li>
        );
      })}
      {!rows.length && <li className="py-10 text-center text-[13px] text-gray-500">Nothing matches this search.</li>}
    </ul>
  );
}
