"use client";

import { useEffect } from "react";
import { Loader2, X } from "lucide-react";
import { StatusPill } from "@/components/common/dashboard";
import { MOB_STATUS_COLOR } from "@/lib/gangMobilization";
import { fmtDate } from "./shared";

export const GANG_STATUSES = ["Active", "Inactive"];

export const EMPTY_GANG = {
  gangCode: "", leaderName: "", leaderPhone: "", trade: "", contractor: "", originState: "",
  strength: "", status: "Active", remarks: "",
};

export function gangToForm(g) {
  return {
    gangCode: g.code || "", leaderName: g.leaderName || "", leaderPhone: g.leaderPhone || "",
    trade: g.trade || "", contractor: g.contractor || "", originState: g.originState || "",
    strength: g.strength ?? "", status: g.status || "Active", remarks: g.remarks || "",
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

/** Add / edit a gang in the Gang List. `history` = that gang's mobilizations (edit only). */
export default function GangFormModal({ open, onClose, isEdit, form, setForm, saving, onSave, options = {}, history = null }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));
  const canSave = form.leaderName.trim();
  const list = (id, items = []) => <datalist id={id}>{items.map((v) => <option key={v} value={v} />)}</datalist>;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 backdrop-blur-sm p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bg-white rounded-xl border border-gray-200 shadow-xl w-full max-w-2xl my-8 flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="text-sm font-bold text-gray-800">{isEdit ? `Edit gang ${form.gangCode}` : "Add gang"}</h2>
          <button onClick={onClose} title="Close (Esc)" className="w-7 h-7 rounded-full flex items-center justify-center text-gray-400 hover:bg-gray-100 hover:text-gray-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Gang leader name" required>
            <input className={field} value={form.leaderName} onChange={set("leaderName")} autoFocus />
          </Field>
          <Field label="Leader phone">
            <input className={field} value={form.leaderPhone} onChange={set("leaderPhone")} inputMode="tel" />
          </Field>
          <Field label="Gang code">
            <input className={field} value={form.gangCode} onChange={set("gangCode")} placeholder="Auto (G-001) if blank" />
          </Field>
          <Field label="Trade">
            <input className={field} list="gang-trades" value={form.trade} onChange={set("trade")} placeholder="Shuttering, Bar Bending…" />
            {list("gang-trades", options.trades)}
          </Field>
          <Field label="Labour contractor">
            <input className={field} list="gang-contractors" value={form.contractor} onChange={set("contractor")} />
            {list("gang-contractors", options.contractors)}
          </Field>
          <Field label="Origin state">
            <input className={field} list="gang-states" value={form.originState} onChange={set("originState")} placeholder="Bihar, Jharkhand…" />
            {list("gang-states", options.states)}
          </Field>
          <Field label="Gang strength">
            <input className={field} type="number" min="0" value={form.strength} onChange={set("strength")} placeholder="Usual headcount" />
          </Field>
          <Field label="Status">
            <div className="flex gap-1.5">
              {GANG_STATUSES.map((s) => (
                <button key={s} type="button" onClick={() => set("status")(s)}
                  className={`h-9 px-3 rounded-md text-xs font-medium border transition ${form.status === s ? "bg-blue-600 border-blue-600 text-white" : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"}`}>
                  {s}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Remarks" className="sm:col-span-2">
            <textarea className={`${field} h-16 py-2`} value={form.remarks} onChange={set("remarks")} />
          </Field>

          {isEdit && (
            <div className="sm:col-span-2">
              <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide mb-1">Mobilization history</p>
              {history == null ? (
                <p className="text-xs text-gray-400 inline-flex items-center gap-1.5"><Loader2 className="w-3 h-3 animate-spin" /> Loading…</p>
              ) : !history.length ? (
                <p className="text-xs text-gray-400">Not on any site yet.</p>
              ) : (
                <div className="border border-gray-200 rounded-lg divide-y divide-gray-100 max-h-48 overflow-y-auto">
                  {history.map((m) => (
                    <div key={m.id} className="px-3 py-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      <span className="font-medium text-gray-800 flex-1 min-w-[140px]">{m.site}</span>
                      <span className="tabular-nums text-gray-600">{m.actual} / {m.planned} deployed</span>
                      <span className="text-gray-500 tabular-nums">{fmtDate(m.plannedReportDate) || "No date"}</span>
                      <StatusPill label={m.status} color={MOB_STATUS_COLOR[m.status]} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 px-5 py-3 border-t border-gray-100 bg-gray-50 rounded-b-xl">
          <button onClick={onClose} className="h-9 px-4 rounded-lg text-xs font-medium text-gray-600 border border-gray-300 bg-white hover:bg-gray-50">Cancel</button>
          <button onClick={onSave} disabled={saving || !canSave}
            className="h-9 px-4 rounded-lg text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 inline-flex items-center gap-2">
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}{isEdit ? "Save changes" : "Add gang"}
          </button>
        </div>
      </div>
    </div>
  );
}
