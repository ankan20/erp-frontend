"use client";

import { Fragment } from "react";
import { ShieldCheck, UserRound } from "lucide-react";
import { Highlight } from "@/components/common/SearchCombobox";
import { FOUND, matchesAll, searchWords } from "./search";

/** Designations of one section (HO / SITE) with their page rights, by department and with the
 *  numbers of the organization chart. A row opens its rights. */
export default function DesignationSection({ title, note, nodes, departments, query, onRights }) {
  const vacant = nodes.filter((n) => !n.people.length).length;
  const words = searchWords(query);
  const people = (n) => n.people.map((u) => u.name).join(", ");
  const deptOf = (n) => departments.find((d) => d.id === n.departmentId);
  const rows = nodes.filter((n) => matchesAll(`${n.name} ${people(n)} ${deptOf(n)?.name || ""}`, words));

  return (
    <section className="border border-[#b5b5b5] bg-white min-w-0">
      <header className="px-3 py-1.5 bg-[#d6e6f2] border-b border-[#b5b5b5]">
        <h2 className="inline text-[14px] font-semibold text-[#1c3a5e]">{title}</h2>
        <span className="ml-2 text-[12px] text-[#475569]">
          {nodes.length} {nodes.length === 1 ? "designation" : "designations"}{vacant ? `, ${vacant} vacant` : ""}
        </span>
        {note && <p className="text-[12px] text-[#475569]">{note}</p>}
      </header>

      {rows.length === 0 ? (
        <p className="px-3 py-6 text-center text-[13px] text-gray-500">
          {words.length ? "Nothing here matches the search." : "No designations yet. HR adds them in HRMS › Organization Structure."}
        </p>
      ) : (
        <ul>
          {rows.map((n, i) => {
            const dept = deptOf(n);
            const rights = n.viewCount > 0 || n.editCount > 0;
            const inactive = n.people.length > 0 && n.people.every((u) => !u.active);
            return (
              <Fragment key={n.id}>
                {dept && dept !== deptOf(rows[i - 1] || {}) && (
                  <li className="px-3 py-1 bg-[#f1f6ea] border-b border-[#e3e8ed] text-[12px] font-semibold text-[#3b4a2a]">
                    <span className="tabular-nums font-normal">{dept.number}</span> <Highlight text={dept.name} words={words} markClassName={FOUND} />
                  </li>
                )}
                <li className="border-b border-[#e3e8ed] last:border-b-0">
                  <button
                    type="button"
                    onClick={() => onRights(n.id)}
                    title={rights ? `Can view ${n.viewCount} pages and edit ${n.editCount} of them. Click to change.` : "No page rights yet. Click to set them."}
                    className="group w-full grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_146px] items-center gap-3 px-3 py-[6px] text-left text-[13px] hover:bg-[#f3f8fc] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#2b78c5]"
                  >
                    <span className={`min-w-0 flex items-baseline gap-2 font-medium text-[#1e293b] ${dept ? "pl-3" : ""}`}>
                      {n.number && <span className="shrink-0 text-[11px] font-normal tabular-nums text-[#64748b]">{n.number}</span>}
                      <span className="min-w-0 break-words"><Highlight text={n.name} words={words} markClassName={FOUND} /></span>
                    </span>
                    <span className={`min-w-0 flex items-center gap-1.5 ${n.people.length ? "text-[#334155]" : "text-[#a05a10]"}`} >
                      <UserRound size={14} className="shrink-0" />
                      <span className="truncate" title={people(n)}><Highlight text={people(n) || "Vacant"} words={n.people.length ? words : []} markClassName={FOUND} /></span>
                      {inactive && <span className="shrink-0 text-[11px] text-red-700">inactive</span>}
                    </span>
                    <span
                      className={`h-[26px] px-2 flex items-center gap-1.5 text-[12px] whitespace-nowrap border rounded-sm bg-white group-hover:bg-[#eaf2fa] ${
                        rights ? "border-[#a9cdb8] text-[#2f6846]" : "border-[#b9c6d3] text-[#475569]"
                      }`}
                    >
                      <ShieldCheck size={14} className="shrink-0" />
                      {rights ? `${n.viewCount} view, ${n.editCount} edit` : "Set rights"}
                    </span>
                  </button>
                </li>
              </Fragment>
            );
          })}
        </ul>
      )}
    </section>
  );
}
