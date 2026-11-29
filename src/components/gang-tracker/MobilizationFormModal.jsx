"use client";

import { useEffect } from "react";
import { History, Loader2, MessageSquare, Plus, Trash2, X } from "lucide-react";
import GangPicker from "./GangPicker";
import ProjectPicker from "./ProjectPicker";
import { MOB_STATUSES, MOB_STATUS_COLOR, autoMobStatus } from "@/lib/gangMobilization";
import { fmtDate } from "./shared";
import { createdOnText } from "@/lib/createdOn";

export const EMPTY_MOB = {
  gang: null, gangCode: "", leaderPhone: "", trade: "", contractor: "", site: "", originState: "",
  planned: "", actual: "", plannedReportDate: "", actualReportDate: "", status: "Auto", remarks: "",
  changeNote: "", threadId: null,
  // a new requirement is skill-wise: one line per skill (saved as one register row each)
  lines: [{ skill: "", planned: "", actual: "" }],
};
export const emptyLine = (skill = "") => ({ skill, planned: "", actual: "" });

/** Form prefilled from a Gang Tracker member: their gang if they lead one, else a new gang under them. */
export function memberToMobForm(m) {
  const g = m.mobilization;
  return {
    ...EMPTY_MOB,
    gang: g?.gangId ? { id: g.gangId, code: g.gangCode, leaderName: m.name, memberId: m.id }
      : { leaderName: m.name, memberId: m.id, isNew: true },
    gangCode: g?.gangCode || "", leaderPhone: m.mobile || "", trade: m.skill || "", site: m.site || "",
  };
}

// a history value for display: dates as dd MMM yyyy, blanks as —
const show = (k, v) => (v == null || v === "" ? "—" : /reporting/i.test(k) ? fmtDate(v) : String(v));

/** Gang-picker value for a person: their gang if they already lead one, else a new gang under them. */
export function leaderGang(person, gangs = []) {
  const g = gangs.find((x) => x.memberId === person.id);
  return g ? { ...g, memberId: person.id } : { leaderName: person.name, memberId: person.id, isNew: true };
}

/** API body for a mobilization form. */
export function mobPayload(form) {
  const g = form.gang;
  const data = { ...form, gang: !g ? null : g.id ? { id: g.id } : { leaderName: g.leaderName, memberId: g.memberId } };
  if (g?.id) delete data.gangCode;
  if (form.lines) {          // new skill-wise requirement
    data.lines = form.lines.filter((l) => l.skill.trim() || l.planned);
    delete data.planned; delete data.actual; delete data.skill;
  } else delete data.lines;
  return data;
}

export function mobToForm(r) {
  return {
    gang: r.gang || null, gangCode: r.gang?.code || r.gangCode || "", leaderPhone: r.leaderPhone || "",
    trade: r.trade || "", contractor: r.contractor || "", site: r.site || "", originState: r.originState || "",
    skill: r.skill || "", planned: r.planned ?? "", actual: r.actual ?? "", plannedReportDate: r.plannedReportDate || "",
    actualReportDate: r.actualReportDate || "", status: r.status || "Auto", remarks: r.remarks || "",
    changeNote: "", threadId: null,
  };
}

const field =
  "w-full h-9 rounded-lg border border-gray-300 bg-white px-3 text-xs text-gray-900 placeholder:text-gray-400 " +
  "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent";

function Field({ label, required, children, className = "" }) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">
        {label}{required && <span className="text-red-500"> *</span>}
      </label>
      {children}
    </div>
  );
}

/** Add / edit one gang's mobilization against a site. */
/**
 * Add / edit a requirement: one gang wanted at a site. The requirement changes over time,
 * so an edit asks why and shows every earlier change (`history`).
 * `leaderChoices` ({id, name}[]) offers quick picks, e.g. the people in a conversation.
 */
export default function MobilizationFormModal({ open, onClose, isEdit, form, setForm, saving, onSave, options = {},
  history = null, leaderChoices = [], source = null }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));
  const auto = autoMobStatus(form.planned, form.actual, form.plannedReportDate);
  const multi = !!form.lines;
  const linesOk = multi && form.lines.some((l) => l.skill.trim() && Number(l.planned) > 0)
    && form.lines.every((l) => (!l.skill.trim() && !l.planned) || (l.skill.trim() && Number(l.planned) > 0));
  const canSave = (multi ? linesOk : Number(form.planned) > 0) && form.site.trim() && form.gang?.leaderName;
  const setLine = (i, k) => (e) => setForm((f) => ({ ...f, lines: f.lines.map((l, j) => (j === i ? { ...l, [k]: e.target.value } : l)) }));
  const addLine = () => setForm((f) => ({ ...f, lines: [...f.lines, emptyLine()] }));
  const dropLine = (i) => setForm((f) => ({ ...f, lines: f.lines.length > 1 ? f.lines.filter((_, j) => j !== i) : [emptyLine()] }));
  const lineTotal = multi ? form.lines.reduce((t, l) => t + (Number(l.planned) || 0), 0) : 0;
  const isNewGang = form.gang && !form.gang.id;
  // picking an existing gang fills its details from the Gang List
  const pickGang = (g) => setForm((f) => {
    const next = g?.id ? {
      ...f, gang: g, gangCode: g.code || "", leaderPhone: g.leaderPhone || "", trade: g.trade || "",
      contractor: g.contractor || "", originState: g.originState || "",
    } : { ...f, gang: g, ...(f.gang?.id ? { gangCode: "", leaderPhone: "", trade: "", contractor: "", originState: "" } : {}) };
    if (next.lines && next.trade && !next.lines[0].skill) next.lines = [{ ...next.lines[0], skill: next.trade }, ...next.lines.slice(1)];
    return next;
  });

  const list = (id, items = []) => (
    <datalist id={id}>{items.map((v) => <option key={v} value={v} />)}</datalist>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 backdrop-blur-sm p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bg-white rounded-xl border border-gray-200 shadow-xl w-full max-w-2xl my-8 flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div>
            <h2 className="text-sm font-bold text-gray-800">{isEdit ? "Edit requirement" : "New requirement"}</h2>
            {source && <p className="text-[11px] text-gray-500 mt-0.5 inline-flex items-center gap-1"><MessageSquare className="w-3 h-3" /> From conversation: {source}</p>}
          </div>
          <button onClick={onClose} title="Close (Esc)" className="w-7 h-7 rounded-full flex items-center justify-center text-gray-400 hover:bg-gray-100 hover:text-gray-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Site / project" required className="sm:col-span-2">
            <ProjectPicker value={form.site} onChange={set("site")} placeholder="Pick or type a site" buttonClassName="h-9 text-xs" />
          </Field>
          <Field label="Gang leader" required className="sm:col-span-2">
            {leaderChoices.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-1">
                <span className="text-[11px] text-gray-500 self-center">In this conversation:</span>
                {leaderChoices.map((p) => {
                  const on = form.gang?.memberId === p.id;
                  return (
                    <button key={p.id} type="button" onClick={() => pickGang(leaderGang(p, options.gangs))}
                      className={`h-7 px-2.5 rounded-md text-xs font-medium border ${on ? "bg-blue-600 border-blue-600 text-white" : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"}`}>
                      {p.name}
                    </button>
                  );
                })}
              </div>
            )}
            <GangPicker gangs={options.gangs || []} value={form.gang} onChange={pickGang} />
            <p className="text-[11px] text-gray-500">
              {isNewGang
                ? <>A new gang under <b>{form.gang.leaderName}</b> will be created{form.gang.memberId ? "" : ", and they will be added to the Gang List"}.</>
                : form.gang?.id
                  ? <>Gang {form.gang.code} under {form.gang.leaderName}. Changes to the details below update that gang.</>
                  : "Pick a gang leader, or type a new name to add a new gang."}
            </p>
          </Field>
          <Field label="Gang code">
            <input className={field} value={form.gangCode} onChange={set("gangCode")} disabled={!!form.gang?.id}
              placeholder={form.gang?.id ? "" : "Auto (G-001) if blank"} />
          </Field>
          <Field label="Leader phone">
            <input className={field} value={form.leaderPhone} onChange={set("leaderPhone")} inputMode="tel" />
          </Field>
          <Field label="Gang's main trade">
            <input className={field} list="mob-trades" value={form.trade} onChange={set("trade")} placeholder="Shuttering, Bar Bending…" />
            {list("mob-trades", options.trades)}
          </Field>
          <Field label="Labour contractor">
            <input className={field} list="mob-contractors" value={form.contractor} onChange={set("contractor")} />
            {list("mob-contractors", options.contractors)}
          </Field>
          <Field label="Origin state">
            <input className={field} list="mob-states" value={form.originState} onChange={set("originState")} placeholder="Bihar, Jharkhand…" />
            {list("mob-states", options.states)}
          </Field>
          {multi ? (
            <Field label="Skill-wise requirement" required className="sm:col-span-2">
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 text-[11px] text-gray-500 uppercase tracking-wide">
                    <tr><th className="text-left font-semibold px-2 py-1.5">Skill</th><th className="text-left font-semibold px-2 py-1.5 w-28">Planned</th>
                      <th className="text-left font-semibold px-2 py-1.5 w-28">Deployed</th><th className="w-9" /></tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {form.lines.map((l, i) => (
                      <tr key={i}>
                        <td className="p-1.5"><input className={field} list="mob-skills" value={l.skill} onChange={setLine(i, "skill")} placeholder="Mason, Helper, Carpenter…" /></td>
                        <td className="p-1.5"><input className={field} type="number" min="0" value={l.planned} onChange={setLine(i, "planned")} /></td>
                        <td className="p-1.5"><input className={field} type="number" min="0" value={l.actual} onChange={setLine(i, "actual")} placeholder="0" /></td>
                        <td className="p-1.5 text-center">
                          <button type="button" onClick={() => dropLine(i)} title="Remove this skill" className="p-1.5 rounded text-gray-400 hover:text-red-600 hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="flex items-center justify-between px-2 py-1.5 bg-gray-50 border-t border-gray-100">
                  <button type="button" onClick={addLine} className="text-xs text-blue-600 hover:underline inline-flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> Add skill</button>
                  <span className="text-[11px] text-gray-500">Total planned: <b className="text-gray-700 tabular-nums">{lineTotal}</b></span>
                </div>
              </div>
              {list("mob-skills", options.skills)}
            </Field>
          ) : (
            <>
              <Field label="Skill" required>
                <input className={field} list="mob-skills" value={form.skill} onChange={set("skill")} />
                {list("mob-skills", options.skills)}
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Planned" required>
                  <input className={field} type="number" min="0" value={form.planned} onChange={set("planned")} />
                </Field>
                <Field label="Deployed">
                  <input className={field} type="number" min="0" value={form.actual} onChange={set("actual")} />
                </Field>
              </div>
            </>
          )}
          <Field label="Planned reporting date">
            <input className={field} type="date" value={form.plannedReportDate} onChange={set("plannedReportDate")} />
          </Field>
          <Field label="Actual reporting date">
            <input className={field} type="date" value={form.actualReportDate} onChange={set("actualReportDate")} />
          </Field>

          <Field label="Status" className="sm:col-span-2">
            <div className="flex flex-wrap gap-1.5">
              {["Auto", ...MOB_STATUSES].map((s) => {
                const on = form.status === s;
                return (
                  <button key={s} type="button" onClick={() => set("status")(s)}
                    className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-medium border transition ${on ? "bg-blue-600 border-blue-600 text-white" : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"}`}>
                    {s !== "Auto" && <span className="w-1.5 h-1.5 rounded-full" style={{ background: MOB_STATUS_COLOR[s] }} />}
                    {s === "Auto" ? (multi ? "Auto (per skill)" : `Auto (${auto})`) : s}
                  </button>
                );
              })}
            </div>
          </Field>
          <Field label="Remarks" className="sm:col-span-2">
            <textarea className={`${field} h-16 py-2`} value={form.remarks} onChange={set("remarks")} />
          </Field>
          {isEdit && (
            <Field label="Reason for change" className="sm:col-span-2">
              <input className={field} value={form.changeNote} onChange={set("changeNote")} placeholder="e.g. Client asked for 4 more masons from next week" />
            </Field>
          )}
          {isEdit && (
            <div className="sm:col-span-2">
              <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide mb-1 inline-flex items-center gap-1"><History className="w-3 h-3" /> Requirement history</p>
              {history == null ? (
                <p className="text-xs text-gray-400 inline-flex items-center gap-1.5"><Loader2 className="w-3 h-3 animate-spin" /> Loading…</p>
              ) : !history.length ? (
                <p className="text-xs text-gray-400">No changes yet.</p>
              ) : (
                <ol className="border border-gray-200 rounded-lg divide-y divide-gray-100 max-h-48 overflow-y-auto">
                  {history.map((h) => (
                    <li key={h.id} className="px-3 py-2 text-xs">
                      <p className="text-[11px] text-gray-500">
                        <b className="text-gray-700">{h.action === "created" ? "Created" : "Changed"}</b>
                        {h.by ? ` by ${h.by}` : ""} · {createdOnText({ createdTs: h.ts })}
                      </p>
                      {Object.entries(h.changes || {}).filter(([, v]) => h.action !== "created" || v[1] != null).map(([k, [a, b]]) => (
                        <p key={k} className="text-gray-700">
                          {k}: {h.action === "created" ? <b>{show(k, b)}</b> : <><span className="text-gray-400 line-through">{show(k, a)}</span> → <b>{show(k, b)}</b></>}
                        </p>
                      ))}
                      {h.note && <p className="text-gray-600 italic">“{h.note}”</p>}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 px-5 py-3 border-t border-gray-100 bg-gray-50 rounded-b-xl">
          <button onClick={onClose} className="h-9 px-4 rounded-lg text-xs font-medium text-gray-600 border border-gray-300 bg-white hover:bg-gray-50">Cancel</button>
          <button onClick={onSave} disabled={saving || !canSave}
            className="h-9 px-4 rounded-lg text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 inline-flex items-center gap-2">
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}{isEdit ? "Save changes" : "Create requirement"}
          </button>
        </div>
      </div>
    </div>
  );
}
