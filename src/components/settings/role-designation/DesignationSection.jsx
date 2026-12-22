"use client";

import { AlertTriangle, ShieldCheck, UserRound } from "lucide-react";
import { Highlight } from "@/components/common/SearchCombobox";
import { FOUND, matchesAll, searchWords } from "./search";

/** One section (HO / SITE) of the project: designation, person, page rights. A row opens its rights. */
export default function DesignationSection({ team, nodes, query, onRights }) {
  const vacant = nodes.filter((n) => !n.user).length;
  const words = searchWords(query);
  const people = (n) => [n.user, ...n.otherUsers].filter(Boolean).map((u) => u.name).join(", ");
  const rows = nodes.filter((n) => matchesAll(`${n.name} ${people(n)}`, words));

  return (
    <section className="border border-[#b5b5b5] bg-white min-w-0">
      <header className="flex items-center gap-2 px-3 py-1.5 bg-[#d6e6f2] border-b border-[#b5b5b5]">
        <h2 className="text-[14px] font-semibold text-[#1c3a5e]">{team.name} team</h2>
        <span className="text-[12px] text-[#475569]">
          {nodes.length} {nodes.length === 1 ? "designation" : "designations"}{vacant ? `, ${vacant} vacant` : ""}
        </span>
      </header>

      {rows.length === 0 ? (
        <p className="px-3 py-6 text-center text-[13px] text-gray-500">
          {words.length ? "Nothing here matches the search." : `No designations in ${team.name} yet. HR adds them in HRMS › Organization Structure.`}
        </p>
      ) : (
        <ul>
          {rows.map((n) => {
            const rights = n.viewCount > 0 || n.editCount > 0;
            return (
              <li key={n.id} className="border-b border-[#e3e8ed] last:border-b-0">
                <button
                  type="button"
                  onClick={() => onRights(n.id)}
                  title={rights ? `Can view ${n.viewCount} pages and edit ${n.editCount} of them. Click to change.` : "No page rights yet. Click to set them."}
                  className="group w-full grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_152px] items-center gap-3 px-3 py-[6px] text-left text-[13px] hover:bg-[#f3f8fc] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#2b78c5]"
                >
                  <span className="min-w-0 flex items-center gap-1.5 font-medium text-[#1e293b]">
                    <span className="truncate"><Highlight text={n.name} words={words} markClassName={FOUND} /></span>
                    {n.duplicate && (
                      <span className="shrink-0 flex items-center gap-1 px-1.5 text-[11px] font-normal text-amber-800 bg-amber-100 rounded-sm" title="Another designation here has the same name. HR can rename or delete one.">
                        <AlertTriangle size={11} /> Same name
                      </span>
                    )}
                  </span>
                  <span className={`min-w-0 flex items-center gap-1.5 ${n.user ? "text-[#334155]" : "text-[#a05a10]"}`}>
                    <UserRound size={14} className="shrink-0" />
                    <span className="truncate"><Highlight text={people(n) || "Vacant"} words={n.user ? words : []} markClassName={FOUND} /></span>
                    {n.user && !n.user.active && <span className="shrink-0 text-[11px] text-red-700">inactive</span>}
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
            );
          })}
        </ul>
      )}
    </section>
  );
}
