"use client";

// Admin 2: people still on designations from before the chart, one line per project.

import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Highlight } from "@/components/common/SearchCombobox";
import SearchableSelect from "@/components/common/SearchableSelect";
import { FOUND, matchesAll, searchWords } from "@/components/settings/role-designation/search";
import { Btn, HrDialog, Notice, PageLoader, hrCall } from "@/components/hr/common/HrKit";
import { API_ENDPOINTS } from "@/config/api.config";
import { isDepartment } from "./orgModel";

export default function OldDialog({ model, busy, version, onMove, onClose }) {
  const [rows, setRows] = useState(null);
  const [to, setTo] = useState({});
  const [query, setQuery] = useState("");
  useEffect(() => {
    let live = true;
    hrCall({ url: API_ENDPOINTS.HR.ORG.OLD, method: "GET" }).then((r) => { if (live) setRows(r?.data || []); });
    return () => { live = false; };
  }, [version]);

  const words = useMemo(() => searchWords(query), [query]);
  const shown = (rows || []).filter((r) => matchesAll(
    `${r.title} ${r.team} ${r.projectCode} ${r.projectName} ${r.people.map((x) => x.name).join(" ")}`, words));
  const options = useMemo(() => model.positions.filter((p) => p.scope !== "organisation").map((p) => ({
    id: p.id, label: isDepartment(p) ? `${p.number} Add to ${p.title} (${model.teamName(p)})` : `${p.number} ${p.title} (${model.teamName(p)})`,
  })), [model]);
  const mark = (text) => <Highlight text={text} words={words} markClassName={FOUND} />;

  return (
    <HrDialog open width={860} title={`Old designations${rows ? ` (${rows.length})` : ""}`} onClose={() => !busy && onClose()} footer={<Btn kind="plain" onClick={onClose}>Close</Btn>}>
      <p>
        These people still work under a designation from before this chart. They keep their access until you move them.
        Choose a designation, or a department to keep the old name as a designation inside it (then everyone with that
        old name in this section comes along, in all projects).
      </p>
      {!rows ? <PageLoader /> : !rows.length ? <Notice tone="ok">Everyone is on the chart.</Notice> : (
        <>
          <div className="relative sticky top-[-12px] z-10 bg-white py-1">
            <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              autoFocus value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder="Find a designation, person, project code or project name" aria-label="Find an old designation"
              className="w-full h-[32px] pl-7 pr-2 text-[13px] bg-white border border-[#8f8f8f] rounded-sm outline-none focus:border-[#2b78c5]"
            />
          </div>
          <ul className="border border-[#b5b5b5]">
            {!shown.length && <li className="py-8 text-center text-gray-600">Nothing matches this search.</li>}
            {shown.map((r) => {
              const key = `${r.projectId}:${r.designationId}:${r.teamId}`;
              const target = model.byId.get(to[key]);
              return (
                <li key={key} className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_320px_80px] gap-2 items-center px-2 py-1.5 border-b border-[#e3e8ed] last:border-b-0">
                  <div className="min-w-0">
                    <span className="font-semibold">{mark(r.title)}</span> <span className="text-gray-600">{r.team}</span>
                    <div className="text-[12px] text-gray-800">{mark(r.people.map((x) => x.name).join(", "))}</div>
                    <div className="text-[12px] text-gray-600 truncate" title={r.projectName}>{mark(`${r.projectCode} : ${r.projectName}`)}</div>
                  </div>
                  <SearchableSelect
                    aria-label={`Move ${r.title} to`} options={options} value={to[key] ?? ""} valueKey="id" placeholder="Move to…" markClassName={FOUND}
                    onChange={(v) => setTo((s) => ({ ...s, [key]: v ? Number(v) : undefined }))}
                  />
                  <Btn size="sm" disabled={!target || busy} onClick={() => onMove(r, target)}>Move</Btn>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </HrDialog>
  );
}
