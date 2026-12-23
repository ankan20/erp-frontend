"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import { getPageActions } from "@/components/common/PageActionButtons";
import { API_ENDPOINTS } from "@/config/api.config";
import { Btn, FigureStrip, GridTable, HrDialog, PageLoader, Pill, Section, SelectInput, Tabs, hrCall } from "@/components/hr/common/HrKit";
import KraFormDialog from "./KraFormDialog";
import KraSheetDialog from "./KraSheetDialog";
import { STEP_HELP, STEP_NAMES, fmtScore } from "./kraFormat";

const K = API_ENDPOINTS.HR.KRA;

function Help({ meta, onClose }) {
  return (
    <HrDialog open onClose={onClose} title="What is a Financial KRA?" width={620} footer={<Btn kind="plain" onClick={onClose}>Close</Btn>}>
      <div className="text-sm space-y-2">
        <p><b>KRA</b> means Key Result Area: the few money results a person is responsible for in the year, like billing, collection or profit. Each one has a target and a weight, and all weights add up to 100.</p>
        <p><b>Score</b> = how much of the target was reached × its weight. A goal of weight 30 that reached 80% gives 24 points. One goal can count for {meta.cap}% at most.</p>
        <p><b>Steps in a year:</b></p>
        <ol className="list-decimal pl-5">
          <li>HR sets the goals and sends them.</li><li>The employee accepts them, or asks for a change.</li>
          <li>During the year everyone can see the progress. Goals marked “From ERP” fill in by themselves.</li>
          <li>At the end the employee adds their result, then the reporting manager reviews it.</li><li>HR closes the sheet, which fixes the score.</li>
        </ol>
        <p><b>Rating of the final score:</b> {meta.bands.map((b, i) => `${b.name} (${i === meta.bands.length - 1 ? `below ${meta.bands[i - 1].from}` : `${b.from} or more`})`).join(", ")}.</p>
      </div>
    </HrDialog>
  );
}

/** Financial KRA. Everyone sees their own; a reporting manager their team's; HR (View / Edit) everybody's. */
export default function KraScreen() {
  const router = useRouter();
  const pageActions = getPageActions({ router }); // uses a hook: keep above the early return
  const [fy, setFy] = useState("");
  const [meta, setMeta] = useState(null);
  const [tab, setTab] = useState("");
  const [rows, setRows] = useState(null);
  const [status, setStatus] = useState("");
  const [open, setOpen] = useState(null);
  const [form, setForm] = useState(null); // {sheet?}
  const [help, setHelp] = useState(false);

  const loadMeta = useCallback(async (year) => {
    const r = await hrCall({ url: K.META, params: year ? { fy: year } : {} });
    if (!r?.data) return;
    setMeta(r.data);
    setFy((v) => v || r.data.fy);
    setTab((t) => t || (r.data.can_view_all ? "all" : r.data.has_team ? "team" : "mine"));
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount and when the year changes
  useEffect(() => { loadMeta(fy); }, [fy, loadMeta]);

  const load = useCallback(async () => {
    if (!fy || !tab) return;
    const r = await hrCall({ url: K.SHEETS, params: { fy, scope: tab } });
    setRows(r?.data || []);
  }, [fy, tab]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch when the year or tab changes
  useEffect(() => { load(); }, [load]);

  if (!meta) return <PageLoader />;
  const all = rows || [];
  const shown = status ? all.filter((r) => r.status === status) : all;
  const refresh = () => { load(); loadMeta(fy); };
  const waiting = (r) => r.actions.some((a) => a !== "reopen");
  const tabs = [
    meta.can_view_all && { value: "all", label: "All Employees" },
    meta.has_team && { value: "team", label: "My Team" },
    { value: "mine", label: "My KRA" },
  ].filter(Boolean);

  return (
    <HeaderWrapper header={<PageHeader actions={pageActions} />}>
      <div className="p-3">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <span className="text-[13px] font-semibold">Financial year</span>
          <div className="w-32"><SelectInput value={fy} onChange={(v) => v && setFy(v)} options={meta.years} /></div>
          <Btn kind="plain" onClick={() => setHelp(true)}>What is this?</Btn>
          {meta.can_edit && <div className="ml-auto"><Btn onClick={() => setForm({})}>New KRA</Btn></div>}
        </div>
        {tabs.length > 1 && <Tabs value={tab} onChange={(t) => { setRows(null); setStatus(""); setTab(t); }} tabs={tabs} />}
        {!rows ? <PageLoader /> : (
          <>
            {tab !== "mine" && (
              <FigureStrip items={STEP_NAMES.filter((s) => s !== "Draft" || meta.can_view_all).map((s) => ({
                label: s, value: all.filter((r) => r.status === s).length, active: status === s, onClick: () => setStatus((v) => (v === s ? "" : s)),
              }))} />
            )}
            <Section title={status || "KRA sheets"}>
              <GridTable
                rows={shown}
                onRowClick={(r) => setOpen(r.id)}
                empty={tab === "mine" ? `HR has not given you a Financial KRA for ${fy} yet.` : "No KRA sheets here yet."}
                columns={[
                  { key: "emp_code", header: "Emp Code", width: 100 },
                  { key: "full_name", header: "Employee", render: (r) => <span className="text-[#1f5f8b] underline">{r.full_name}</span> },
                  { key: "department", header: "Department", render: (r) => r.department || "-" },
                  { key: "manager", header: "Reporting Manager", render: (r) => r.manager || "-" },
                  { key: "goals", header: "Goals", width: 60, align: "right" },
                  { key: "score", header: "Score", width: 130, align: "right", render: (r) => (
                    <><b className="tabular-nums">{fmtScore(r.score)}</b>{r.missing > 0 && r.status !== "Closed" && <div className="text-[11px] text-gray-600">{r.missing} without result</div>}</>
                  ) },
                  { key: "rating", header: "Rating", width: 130, render: (r) => r.rating || "-" },
                  { key: "status", header: "Status", width: 130, render: (r) => <span title={STEP_HELP[r.status]}><Pill value={r.status} /></span> },
                  { key: "todo", header: "", width: 110, render: (r) => (waiting(r) ? <span className="text-[12px] font-semibold text-[#7a5b00]">Your turn</span> : "") },
                ]}
              />
            </Section>
          </>
        )}
      </div>
      {help && <Help meta={meta} onClose={() => setHelp(false)} />}
      {open && !form && <KraSheetDialog id={open} onClose={() => setOpen(null)} onChanged={refresh} onEdit={(sheet) => setForm({ sheet })} />}
      {form && <KraFormDialog meta={meta} fy={fy} sheet={form.sheet} onClose={() => setForm(null)} onSaved={(id) => { setForm(null); setOpen(id); refresh(); }} />}
    </HeaderWrapper>
  );
}
