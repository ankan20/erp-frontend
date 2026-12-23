"use client";

import { useCallback, useEffect, useState } from "react";
import { API_ENDPOINTS } from "@/config/api.config";
import { Btn, Field, HrDialog, PageLoader, Section, Steps, TextArea, TextInput, fmtDateTime, hrCall } from "@/components/hr/common/HrKit";
import { STEP_HELP, STEP_NAMES, fmtScore, fmtValue } from "./kraFormat";

const K = API_ENDPOINTS.HR.KRA;

// button per step; `ask` = a reason is needed, `results` = saves the typed actuals and remarks
const ACTIONS = {
  send: { label: "Send to Employee", kind: "submit", text: "The employee is asked to accept the goals. They can't be changed after that without reopening." },
  accept: { label: "Accept Goals", kind: "approve", text: "You agree to these goals, targets and weights for the year." },
  send_back: { label: "Ask for a Change", kind: "plain", ask: true },
  submit_self: { label: "Submit Self Review", kind: "submit", results: true, text: "Your results and remarks go to the reporting manager. Usually done when the year ends." },
  return_self: { label: "Send Back to Employee", kind: "plain", ask: true },
  submit_manager: { label: "Submit Review", kind: "submit", results: true, text: "Your results and remarks go to HR." },
  return_manager: { label: "Send Back to Manager", kind: "plain", ask: true },
  close: { label: "Close and Fix Score", kind: "approve", text: "The figures and the score are frozen, and the employee sees the final result." },
  reopen: { label: "Reopen", kind: "danger", ask: true, text: "The sheet goes back to draft so the goals can be changed. The employee accepts them again." },
};
const ORIGIN = { auto: "From ERP", manager: "By manager", self: "By employee" };

function Bar({ pct }) {
  if (pct === null) return <span className="text-gray-600">No result yet</span>;
  const colour = pct >= 100 ? "bg-[#a9d18e]" : pct >= 70 ? "bg-[#f4d47c]" : "bg-[#f2b8b5]";
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 min-w-[50px] h-2 bg-[#e3e3e3] border border-[#c8c8c8]"><div className={`h-full ${colour}`} style={{ width: `${Math.min(100, pct)}%` }} /></div>
      <span className="w-[42px] text-right tabular-nums">{Math.round(pct)}%</span>
    </div>
  );
}

export default function KraSheetDialog({ id, onClose, onChanged, onEdit }) {
  const [s, setS] = useState(null);
  const [typed, setTyped] = useState({});   // item id → {actual, remark}
  const [ask, setAsk] = useState(null);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);

  const show = useCallback((d) => {
    setS(d);
    const self = d.actions.includes("submit_self");
    setTyped(Object.fromEntries(d.items.map((i) => [i.id, self
      ? { actual: i.self_actual ?? "", remark: i.self_remark || "" }
      : { actual: i.manager_actual ?? i.self_actual ?? "", remark: i.manager_remark || "" }])));
  }, []);
  useEffect(() => {
    hrCall({ url: `${K.SHEETS}/${id}` }).then((r) => (r?.data ? show(r.data) : onClose()));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per sheet
  }, [id]);

  if (!s) return <HrDialog open onClose={onClose} title="Financial KRA"><PageLoader /></HrDialog>;

  const reviewing = s.actions.includes("submit_self") || s.actions.includes("submit_manager");
  const act = async () => {
    setBusy(true);
    const r = await hrCall({
      url: `${K.SHEETS}/${id}/action`, method: "POST",
      data: { action: ask, comment, items: ACTIONS[ask].results ? s.items.map((i) => ({ id: i.id, ...typed[i.id] })) : undefined },
    }, { success: true });
    setBusy(false);
    setAsk(null);
    setComment("");
    if (r?.data) { show(r.data); onChanged(); }
  };

  const remove = async () => {
    if (!window.confirm(`Delete the draft KRA of ${s.full_name}?`)) return;
    if (await hrCall({ url: `${K.SHEETS}/${id}`, method: "DELETE" }, { success: true })) { onChanged(); onClose(); }
  };

  if (ask) {
    const a = ACTIONS[ask];
    return (
      <HrDialog open keepOpen title={a.label} onClose={() => setAsk(null)}
        footer={<><Btn kind="plain" disabled={busy} onClick={() => setAsk(null)}>Back</Btn><Btn kind={a.kind} loading={busy} disabled={a.ask && !comment.trim()} onClick={act}>{a.label}</Btn></>}>
        {a.text && <p className="text-sm">{a.text}</p>}
        <Field label={a.ask ? "Reason" : "Comment"} required={a.ask}><TextArea rows={3} value={comment} onChange={setComment} /></Field>
      </HrDialog>
    );
  }

  const th = "border border-[#b5b5b5] px-2 py-1 text-left font-semibold";
  const td = "border border-[#d4d4d4] px-2 py-1 align-top";
  const setT = (i, k) => (v) => setTyped((t) => ({ ...t, [i.id]: { ...t[i.id], [k]: v } }));
  return (
    <HrDialog open keepOpen={reviewing} width={1180} onClose={onClose} title={`Financial KRA ${s.fy}: ${s.full_name}`}
      footer={
        <>
          {s.can_edit && s.history.length === 1 && <Btn kind="danger" onClick={remove}>Delete Draft</Btn>}
          {s.can_edit && <Btn kind="plain" onClick={() => onEdit(s)}>Edit Goals</Btn>}
          {s.actions.map((a) => <Btn key={a} kind={ACTIONS[a].kind} onClick={() => setAsk(a)}>{ACTIONS[a].label}</Btn>)}
          <Btn kind="plain" onClick={onClose}>Close Window</Btn>
        </>
      }>
      <div className="flex flex-wrap items-center gap-3">
        <Steps steps={STEP_NAMES} current={s.status} />
        <span className="text-[12px] text-gray-600">{STEP_HELP[s.status]}</span>
      </div>
      <div className="flex flex-wrap border border-[#b5b5b5] bg-white text-[13px]">
        {[
          ["Employee", `${s.emp_code} · ${s.designation || "-"}`], ["Reporting manager", s.manager || "Not set"],
          [s.status === "Closed" ? "Final score" : "Score so far", `${fmtScore(s.score)}${s.rating ? ` · ${s.rating}` : ""}`],
          ["Year gone", `${s.year_gone}%`],
        ].map(([l, v]) => (
          <div key={l} className="flex-1 min-w-[150px] px-3 py-1.5 border-r last:border-r-0 border-[#d4d4d4]">
            <p className="text-[11px] text-gray-600">{l}</p><p className="font-semibold">{v}</p>
          </div>
        ))}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] border-collapse text-[13px]">
          <thead className="bg-[#d9d9d9]"><tr>
            {["Goal", "Target", "Actual", "Reached", "Weight", "Score", reviewing ? "Your result and remark" : "Remarks"].map((h) => <th key={h} className={th}>{h}</th>)}
          </tr></thead>
          <tbody>
            {s.items.map((i) => (
              <tr key={i.id}>
                <td className={td}>
                  <b>{i.area}</b><div className="text-[12px] text-gray-700">{i.measure}</div>
                  {i.source !== "manual" && <div className="text-[11px] text-gray-600">{i.source_label}, {i.projects.length ? i.projects.join(", ") : "whole company"}</div>}
                </td>
                <td className={`${td} whitespace-nowrap`} title={fmtValue(i.target, i.unit, { full: true })}>{fmtValue(i.target, i.unit)}<div className="text-[11px] text-gray-600">{i.lower_is_better ? "or less" : "or more"}</div></td>
                <td className={`${td} whitespace-nowrap`} title={fmtValue(i.actual, i.unit, { full: true })}>{fmtValue(i.actual, i.unit)}<div className="text-[11px] text-gray-600">{ORIGIN[i.origin] || ""}</div></td>
                <td className={`${td} w-[150px]`}><Bar pct={i.achievement} /></td>
                <td className={`${td} text-right`}>{i.weight}</td>
                <td className={`${td} text-right font-semibold tabular-nums`}>{fmtScore(i.points)}</td>
                <td className={`${td} w-[260px]`}>
                  {reviewing ? (
                    <div className="space-y-1">
                      {i.origin !== "auto" && <TextInput type="number" step="any" value={typed[i.id]?.actual} onChange={setT(i, "actual")} placeholder={`Actual result (${i.unit})`} aria-label={`Actual result, ${i.area}`} />}
                      <TextArea rows={1} value={typed[i.id]?.remark} onChange={setT(i, "remark")} placeholder="Remark" />
                      {s.actions.includes("submit_manager") && (i.self_remark || i.self_actual !== null) && <p className="text-[12px] text-gray-700">Employee: {[i.self_actual !== null && fmtValue(i.self_actual, i.unit), i.self_remark].filter(Boolean).join(", ")}</p>}
                    </div>
                  ) : (
                    <>
                      {(i.self_remark || i.self_actual !== null) && <p><b>Employee:</b> {[i.self_actual !== null && fmtValue(i.self_actual, i.unit), i.self_remark].filter(Boolean).join(", ")}</p>}
                      {(i.manager_remark || i.manager_actual !== null) && <p><b>Manager:</b> {[i.manager_actual !== null && fmtValue(i.manager_actual, i.unit), i.manager_remark].filter(Boolean).join(", ")}</p>}
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Section title="History">
        <ul className="text-[13px] space-y-0.5">
          {[...s.history].reverse().map((h) => <li key={h.id}><span className="text-gray-600">{fmtDateTime(h.at)}</span> {h.action}{h.by ? `, ${h.by}` : ""}{h.comment ? `: ${h.comment}` : ""}</li>)}
        </ul>
      </Section>
    </HrDialog>
  );
}
