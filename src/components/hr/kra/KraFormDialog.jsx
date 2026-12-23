"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { API_ENDPOINTS } from "@/config/api.config";
import { Btn, Field, HrDialog, ReadValue, SelectInput, TextInput, hrCall } from "@/components/hr/common/HrKit";
import { fmtValue } from "./kraFormat";

const K = API_ENDPOINTS.HR.KRA;
const MANUAL = "manual";
let seq = 0;
const row = (g = {}) => ({
  key: `g${seq++}`, id: g.id, area: g.area || "", measure: g.measure || "", unit: g.unit || "₹", target: g.target ?? "",
  weight: g.weight ?? "", source: g.source || MANUAL, projects: g.projects || [], lower_is_better: !!g.lower_is_better,
});

function ProjectPicker({ all, value, onChange }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const shown = all.filter((p) => `${p.code} ${p.name}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="text-[12px] text-[#1f5f8b] underline cursor-pointer text-left">
        {value.length ? value.join(", ") : "Whole company"}
      </button>
      {open && (
        <div className="border border-[#b5b5b5] bg-white mt-1 p-1 w-[260px]">
          <TextInput value={q} onChange={setQ} placeholder="Search project" />
          <div className="max-h-[130px] overflow-y-auto mt-1">
            {shown.map((p) => (
              <label key={p.code} className="flex gap-2 px-1 py-0.5 text-[12px] cursor-pointer hover:bg-[#eef3fa]">
                <input type="checkbox" checked={value.includes(p.code)}
                  onChange={(e) => onChange(e.target.checked ? [...value, p.code] : value.filter((c) => c !== p.code))} />
                <span>{p.code} <span className="text-gray-600">{p.name}</span></span>
              </label>
            ))}
          </div>
          <p className="text-[11px] text-gray-600 px-1">Nothing ticked = whole company</p>
        </div>
      )}
    </div>
  );
}

/** Set the goals of one employee for one year. `sheet` is given when editing a draft. */
export default function KraFormDialog({ meta, fy, sheet, onClose, onSaved }) {
  const [emp, setEmp] = useState("");
  const [goals, setGoals] = useState(() => (sheet ? sheet.items.map(row) : [row()]));
  const [busy, setBusy] = useState("");
  const metric = useMemo(() => Object.fromEntries(meta.metrics.map((m) => [m.key, m])), [meta.metrics]);
  const total = goals.reduce((s, g) => s + (Number(g.weight) || 0), 0);
  const okTotal = Math.abs(total - 100) < 0.005;
  const set = (key, patch) => setGoals((gs) => gs.map((g) => (g.key === key ? { ...g, ...patch } : g)));

  const setSource = (g, source) => {
    const m = metric[source];
    set(g.key, m ? { source, unit: m.unit, lower_is_better: m.lower_is_better } : { source, projects: [] });
  };
  const applyTemplate = (key) => {
    const t = meta.templates.find((x) => x.key === key);
    if (!t) return;
    if (goals.some((g) => g.area || g.target) && !window.confirm("Replace the goals below with this template?")) return;
    setGoals(t.goals.map(row));
  };

  const save = async (send) => {
    if (!sheet && !emp) return toast.error("Select the employee");
    if (send && !okTotal) return toast.error(`The weights add up to ${total}. They must add up to 100`);
    setBusy(send ? "send" : "draft");
    const items = goals.map((g) => ({
      id: g.id, area: g.area, measure: g.measure, unit: g.unit, target: g.target, weight: g.weight,
      source: g.source, projects: g.projects, lower_is_better: g.lower_is_better,
    }));
    const r = await hrCall(sheet
      ? { url: `${K.SHEETS}/${sheet.id}`, method: "PUT", data: { items } }
      : { url: K.SHEETS, method: "POST", data: { employee_id: Number(emp), fy, items } }, { success: !send });
    if (r?.data && send) {
      const s = await hrCall({ url: `${K.SHEETS}/${r.data.id}/action`, method: "POST", data: { action: "send" } }, { success: true });
      if (!s) toast.info("The goals are saved as a draft");
    }
    setBusy("");
    if (r?.data) onSaved(r.data.id);
  };

  const td = "border border-[#d4d4d4] p-1 align-top";
  return (
    <HrDialog open keepOpen width={1180} onClose={onClose} title={sheet ? `Goals of ${sheet.full_name}, ${sheet.fy}` : `New Financial KRA, ${fy}`}
      footer={
        <>
          <span className={`mr-auto self-center text-[13px] font-semibold ${okTotal ? "text-[#2f6b1f]" : "text-[#9c2b27]"}`}>Total weight: {total} / 100</span>
          <Btn kind="plain" onClick={onClose}>Cancel</Btn>
          <Btn kind="draft" loading={busy === "draft"} disabled={!!busy} onClick={() => save(false)}>Save as Draft</Btn>
          <Btn kind="submit" loading={busy === "send"} disabled={!!busy} onClick={() => save(true)}>Send to Employee</Btn>
        </>
      }>
      <div className="grid md:grid-cols-2 gap-2">
        <Field label="Employee" required>
          {sheet ? <ReadValue>{sheet.full_name} ({sheet.emp_code})</ReadValue>
            : <SelectInput value={emp} onChange={setEmp} options={meta.employees.map((e) => ({ value: e.id, label: e.label }))} placeholder="Select employee" />}
        </Field>
        <Field label="Start from">
          <SelectInput value="" onChange={applyTemplate} options={meta.templates.map((t) => ({ value: t.key, label: t.name }))} placeholder="Choose a ready-made list" />
        </Field>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1000px] border-collapse text-[13px]">
          <thead className="bg-[#d9d9d9]">
            <tr>{["Area (KRA)", "How it is measured (KPI)", "Actual comes from", "Unit", "Target", "Weight", ""].map((h) => <th key={h} className="border border-[#b5b5b5] px-2 py-1 text-left font-semibold">{h}</th>)}</tr>
          </thead>
          <tbody>
            {goals.map((g) => {
              const m = metric[g.source];
              return (
                <tr key={g.key}>
                  <td className={`${td} w-[170px]`}><TextInput value={g.area} onChange={(v) => set(g.key, { area: v })} placeholder="Billing" aria-label="Area" /></td>
                  <td className={td}><TextInput value={g.measure} onChange={(v) => set(g.key, { measure: v })} placeholder="Value billed to the customer" aria-label="Measure" /></td>
                  <td className={`${td} w-[210px]`}>
                    <SelectInput value={g.source} onChange={(v) => setSource(g, v || MANUAL)} placeholder="Typed at review"
                      options={[{ value: MANUAL, label: "Typed at review" }, ...meta.metrics.map((x) => ({ value: x.key, label: `ERP: ${x.label}` }))]} />
                    {m && <p className="text-[11px] text-gray-600 my-0.5">{m.help}</p>}
                    {m && <ProjectPicker all={meta.projects} value={g.projects} onChange={(projects) => set(g.key, { projects })} />}
                  </td>
                  <td className={`${td} w-[150px]`}>
                    <SelectInput value={g.unit} disabled={!!m} onChange={(v) => set(g.key, { unit: v })} options={meta.units} />
                    <select value={g.lower_is_better ? "low" : "high"} disabled={!!m} aria-label="Better when" onChange={(e) => set(g.key, { lower_is_better: e.target.value === "low" })}
                      className="mt-1 w-full border border-[#8f8f8f] rounded-sm bg-white text-[12px] h-[26px] disabled:bg-[#edf8ed]">
                      <option value="high">Higher is better</option><option value="low">Lower is better</option>
                    </select>
                  </td>
                  <td className={`${td} w-[140px]`}>
                    <TextInput type="number" min="0" step="any" value={g.target} onChange={(v) => set(g.key, { target: v })} aria-label="Target" placeholder="Enter target" />
                    {g.unit === "₹" && Number(g.target) >= 1e5 && <p className="text-[11px] text-gray-600">{fmtValue(g.target, "₹")}</p>}
                  </td>
                  <td className={`${td} w-[80px]`}><TextInput type="number" min="1" max="100" value={g.weight} onChange={(v) => set(g.key, { weight: v })} aria-label="Weight" /></td>
                  <td className={`${td} w-[70px] text-center`}>
                    {goals.length > 1 && <Btn size="sm" kind="danger" onClick={() => setGoals((gs) => gs.filter((x) => x.key !== g.key))}>Remove</Btn>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {goals.length < 15 && <Btn size="sm" kind="plain" onClick={() => setGoals((gs) => [...gs, row()])}>Add goal</Btn>}
    </HrDialog>
  );
}
