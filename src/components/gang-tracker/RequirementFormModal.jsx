"use client";

import { useEffect } from "react";
import { History, Loader2, Plus, Trash2, X } from "lucide-react";
import ProjectPicker from "./ProjectPicker";
import SkillSelect from "./SkillSelect";
import { StatusPill } from "@/components/common/dashboard";
import { MOB_STATUS_COLOR, skillChoices } from "@/lib/gangMobilization";
import { createdOnText } from "@/lib/createdOn";
import { fmtDate } from "./shared";

export const emptyReqLine = (skill = "") => ({ skill, required: "", requiredBy: "" });
export const EMPTY_REQ = { site: "", remarks: "", threadId: null, lines: [emptyReqLine()] };

export function reqToForm(r) {
  return { site: r.site || "", skill: r.skill || "", required: r.required ?? "", requiredBy: r.requiredBy || "",
    remarks: r.remarks || "", changeNote: "" };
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

const show = (k, v) => (v == null || v === "" ? "—" : /required by/i.test(k) ? fmtDate(v) : String(v));

/**
 * A requirement is only what the site needs: skill, manpower and by when.
 * New: one site, several skill lines. Edit: one line, with a reason and the change history,
 * plus the gangs assigned against it so far (`row`).
 */
export default function RequirementFormModal({ open, onClose, isEdit, form, setForm, saving, onSave, skills = [], history = null, row = null }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));
  const setLine = (i, k) => (e) => setForm((f) => ({ ...f, lines: f.lines.map((l, j) => (j === i ? { ...l, [k]: e.target.value } : l)) }));
  const addLine = () => setForm((f) => ({ ...f, lines: [...f.lines, emptyReqLine()] }));
  const dropLine = (i) => setForm((f) => ({ ...f, lines: f.lines.length > 1 ? f.lines.filter((_, j) => j !== i) : [emptyReqLine()] }));
  const filled = (l) => l.skill.trim() || l.required;
  const canSave = form.site.trim() && (isEdit
    ? form.skill.trim() && Number(form.required) > 0
    : form.lines.some(filled) && form.lines.every((l) => !filled(l) || (l.skill.trim() && Number(l.required) > 0)));
  const total = isEdit ? 0 : form.lines.reduce((t, l) => t + (Number(l.required) || 0), 0);
  const choices = skillChoices(skills);
  const setLineVal = (i, k) => (v) => setForm((f) => ({ ...f, lines: f.lines.map((l, j) => (j === i ? { ...l, [k]: v } : l)) }));

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 backdrop-blur-sm p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bg-white rounded-xl border border-gray-200 shadow-xl w-full max-w-2xl my-8 flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div>
            <h2 className="text-sm font-bold text-gray-800">{isEdit ? `Edit requirement ${row?.code || ""}` : "New requirement"}</h2>
            <p className="text-[11px] text-gray-500 mt-0.5">What the site needs: skill, manpower and by when. Assign gangs against it afterwards.</p>
          </div>
          <button onClick={onClose} title="Close (Esc)" className="w-7 h-7 rounded-full flex items-center justify-center text-gray-400 hover:bg-gray-100 hover:text-gray-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Site / project" required className="sm:col-span-2">
            <ProjectPicker value={form.site} onChange={set("site")} placeholder="Pick or type a site" buttonClassName="h-9 text-xs" />
          </Field>

          {isEdit ? (
            <>
              <Field label="Skill" required className="sm:col-span-2">
                <SkillSelect value={form.skill} onChange={set("skill")} choices={choices} />
              </Field>
              <Field label="Manpower" required>
                <input className={field} type="number" min="1" value={form.required} onChange={set("required")} />
              </Field>
              <Field label="Required by">
                <input className={field} type="date" value={form.requiredBy} onChange={set("requiredBy")} />
              </Field>
            </>
          ) : (
            <Field label="Skill-wise manpower" required className="sm:col-span-2">
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 text-[11px] text-gray-500 uppercase tracking-wide">
                    <tr>
                      <th className="text-left font-semibold px-2 py-1.5">Skill</th>
                      <th className="text-left font-semibold px-2 py-1.5 w-28">Manpower</th>
                      <th className="text-left font-semibold px-2 py-1.5 w-40">Required by</th>
                      <th className="w-9" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {form.lines.map((l, i) => (
                      <tr key={i}>
                        <td className="p-1.5"><SkillSelect value={l.skill} onChange={setLineVal(i, "skill")} choices={choices} /></td>
                        <td className="p-1.5"><input className={field} type="number" min="1" value={l.required} onChange={setLine(i, "required")} /></td>
                        <td className="p-1.5"><input className={field} type="date" value={l.requiredBy} onChange={setLine(i, "requiredBy")} /></td>
                        <td className="p-1.5 text-center">
                          <button type="button" onClick={() => dropLine(i)} title="Remove this skill" className="p-1.5 rounded text-gray-400 hover:text-red-600 hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="flex items-center justify-between px-2 py-1.5 bg-gray-50 border-t border-gray-100">
                  <button type="button" onClick={addLine} className="text-xs text-blue-600 hover:underline inline-flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> Add skill</button>
                  <span className="text-[11px] text-gray-500">Total manpower: <b className="text-gray-700 tabular-nums">{total}</b></span>
                </div>
              </div>
            </Field>
          )}

          <Field label="Remarks" className="sm:col-span-2">
            <textarea className={`${field} h-14 py-2`} value={form.remarks} onChange={set("remarks")} />
          </Field>

          {isEdit && (
            <>
              <Field label="Reason for change" className="sm:col-span-2">
                <input className={field} value={form.changeNote} onChange={set("changeNote")} placeholder="e.g. Client asked for 4 more masons from next week" />
              </Field>

              <div className="sm:col-span-2">
                <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide mb-1">Gangs assigned</p>
                {!row?.gangs?.length ? (
                  <p className="text-xs text-gray-400">No gang assigned yet.</p>
                ) : (
                  <div className="border border-gray-200 rounded-lg divide-y divide-gray-100">
                    {row.gangs.map((g) => (
                      <div key={g.id} className="px-3 py-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        <span className="font-medium text-gray-800 flex-1 min-w-[140px]">{g.gangId} · {g.gangLeader || "—"}</span>
                        <span className="tabular-nums text-gray-600">{g.actual} / {g.planned} deployed</span>
                        <StatusPill label={g.status} color={MOB_STATUS_COLOR[g.status]} />
                      </div>
                    ))}
                  </div>
                )}
              </div>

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
            </>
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
