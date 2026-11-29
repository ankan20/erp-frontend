"use client";

import { useEffect } from "react";
import { History, Loader2, Plus, Trash2, X } from "lucide-react";
import ProjectPicker from "./ProjectPicker";
import SkillSelect from "./SkillSelect";
import { skillChoices } from "@/lib/gangMobilization";
import { createdOnText } from "@/lib/createdOn";
import { fmtDate } from "./shared";

export const emptyReqLine = (skill = "") => ({ id: null, skill, required: "" });
export const EMPTY_REQ = { site: "", requiredBy: "", remarks: "", threadId: null, lines: [emptyReqLine()], changeNote: "" };

/** Edit form for a requirement (one site, many skill lines). */
export function reqToForm(r) {
  return {
    site: r.site || "", requiredBy: r.requiredBy || "", remarks: r.remarks || "", changeNote: "",
    lines: (r.lines || []).map((l) => ({ id: l.id, skill: l.skill, required: l.required })),
  };
}

/** API body: only filled skill lines. */
export function reqPayload(form) {
  return { ...form, lines: form.lines.filter((l) => l.skill.trim() || l.required).map((l) => ({ id: l.id || undefined, skill: l.skill.trim(), required: Number(l.required) })) };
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
 * A central requirement: one site and required-by date, with as many skills as it needs.
 * Gangs are mobilised separately and fill it skill by skill. In edit, skills can be added,
 * changed or removed; every save asks why and keeps the history. `row` = the requirement
 * as listed (for the gangs filling it).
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
  const setLine = (i, k) => (v) => setForm((f) => ({ ...f, lines: f.lines.map((l, j) => (j === i ? { ...l, [k]: v?.target ? v.target.value : v } : l)) }));
  const addLine = () => setForm((f) => ({ ...f, lines: [...f.lines, emptyReqLine()] }));
  const dropLine = (i) => setForm((f) => ({ ...f, lines: f.lines.length > 1 ? f.lines.filter((_, j) => j !== i) : [emptyReqLine()] }));
  const filled = (l) => l.skill.trim() || l.required;
  const names = form.lines.filter((l) => l.skill.trim()).map((l) => l.skill.trim().toLowerCase());
  const dup = names.length !== new Set(names).size;
  const canSave = form.site.trim() && !dup && form.lines.some(filled)
    && form.lines.every((l) => !filled(l) || (l.skill.trim() && Number(l.required) > 0));
  const total = form.lines.reduce((t, l) => t + (Number(l.required) || 0), 0);
  const choices = skillChoices(skills);
  const lineOf = (skill) => row?.lines?.find((l) => l.skill.toLowerCase() === (skill || "").toLowerCase());

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 backdrop-blur-sm p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bg-white rounded-xl border border-gray-200 shadow-xl w-full max-w-2xl my-8 flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div>
            <h2 className="text-sm font-bold text-gray-800">{isEdit ? `Requirement ${row?.code || ""}` : "New requirement"}</h2>
            <p className="text-[11px] text-gray-500 mt-0.5">What the site needs: each skill and how many, by when. Gangs mobilised to this site fill it skill by skill.</p>
          </div>
          <button onClick={onClose} title="Close (Esc)" className="w-7 h-7 rounded-full flex items-center justify-center text-gray-400 hover:bg-gray-100 hover:text-gray-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Field label="Site / project" required className="sm:col-span-2">
            <ProjectPicker value={form.site} onChange={set("site")} placeholder="Pick or type a site" buttonClassName="h-9 text-xs" />
          </Field>
          <Field label="Required by">
            <input className={field} type="date" value={form.requiredBy} onChange={set("requiredBy")} />
          </Field>

          <Field label="Skills needed" required className="sm:col-span-3">
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-gray-50 text-[11px] text-gray-500 uppercase tracking-wide">
                  <tr>
                    <th className="text-left font-semibold px-2 py-1.5">Skill</th>
                    <th className="text-left font-semibold px-2 py-1.5 w-28">Manpower</th>
                    {isEdit && <th className="text-right font-semibold px-2 py-1.5 w-36">Promised · mobilised</th>}
                    <th className="w-9" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {form.lines.map((l, i) => {
                    const now = l.id ? lineOf(l.skill) : null;
                    return (
                      <tr key={l.id || `new-${i}`}>
                        <td className="p-1.5"><SkillSelect value={l.skill} onChange={setLine(i, "skill")} choices={choices} /></td>
                        <td className="p-1.5"><input className={field} type="number" min="1" value={l.required} onChange={setLine(i, "required")} /></td>
                        {isEdit && (
                          <td className="p-1.5 text-right tabular-nums text-gray-600">
                            {now ? <>{now.assigned} · <b className="text-gray-800">{now.deployed}</b></> : <span className="text-gray-400">new</span>}
                          </td>
                        )}
                        <td className="p-1.5 text-center">
                          <button type="button" onClick={() => dropLine(i)} title="Remove this skill" className="p-1.5 rounded text-gray-400 hover:text-red-600 hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" /></button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="flex items-center justify-between px-2 py-1.5 bg-gray-50 border-t border-gray-100">
                <button type="button" onClick={addLine} className="text-xs text-blue-600 hover:underline inline-flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> Add skill</button>
                <span className="text-[11px] text-gray-500">Total manpower: <b className="text-gray-700 tabular-nums">{total}</b></span>
              </div>
            </div>
            {dup && <p className="text-[11px] text-red-600">A skill is listed twice — put its manpower on one line.</p>}
          </Field>

          <Field label="Remarks" className="sm:col-span-3">
            <textarea className={`${field} h-14 py-2`} value={form.remarks} onChange={set("remarks")} />
          </Field>

          {isEdit && (
            <>
              <Field label="Reason for change" className="sm:col-span-3">
                <input className={field} value={form.changeNote} onChange={set("changeNote")} placeholder="e.g. Client asked for 4 more masons from next week" />
              </Field>

              <div className="sm:col-span-3">
                <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide mb-1">Gangs filling it</p>
                {!row?.gangs?.length ? (
                  <p className="text-xs text-gray-400">No gang mobilised to this site in these skills yet.</p>
                ) : (
                  <div className="border border-gray-200 rounded-lg divide-y divide-gray-100">
                    {row.gangs.map((g) => (
                      <div key={g.gangId} className="px-3 py-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        <span className="font-medium text-gray-800 flex-1 min-w-[140px]">{g.gangId} · {g.gangLeader || "—"}</span>
                        <span className="tabular-nums text-gray-600">promised {g.planned} · mobilised <b className="text-gray-800">{g.actual}</b></span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="sm:col-span-3">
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
                            {k}: {h.action === "created" ? <b>{show(k, b)}</b>
                              : b == null ? <span className="text-red-600">removed (was {show(k, a)})</span>
                              : a == null ? <b className="text-emerald-700">added {show(k, b)}</b>
                              : <><span className="text-gray-400 line-through">{show(k, a)}</span> → <b>{show(k, b)}</b></>}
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
