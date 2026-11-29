"use client";

import { useEffect } from "react";
import { Loader2, X } from "lucide-react";
import GangPicker from "./GangPicker";
import ProjectPicker from "./ProjectPicker";
import { MOB_STATUSES, MOB_STATUS_COLOR, autoMobStatus } from "@/lib/gangMobilization";

export const EMPTY_MOB = {
  gang: null, gangCode: "", leaderPhone: "", trade: "", contractor: "", site: "", originState: "",
  planned: "", actual: "", plannedReportDate: "", actualReportDate: "", status: "Auto", remarks: "",
};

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

/** API body for a mobilization form. */
export function mobPayload(form) {
  const g = form.gang;
  const data = { ...form, gang: !g ? null : g.id ? { id: g.id } : { leaderName: g.leaderName, memberId: g.memberId } };
  if (g?.id) delete data.gangCode;
  return data;
}

export function mobToForm(r) {
  return {
    gang: r.gang || null, gangCode: r.gang?.code || r.gangCode || "", leaderPhone: r.leaderPhone || "",
    trade: r.trade || "", contractor: r.contractor || "", site: r.site || "", originState: r.originState || "",
    planned: r.planned ?? "", actual: r.actual ?? "", plannedReportDate: r.plannedReportDate || "",
    actualReportDate: r.actualReportDate || "", status: r.status || "Auto", remarks: r.remarks || "",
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
export default function MobilizationFormModal({ open, onClose, isEdit, form, setForm, saving, onSave, options = {} }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));
  const auto = autoMobStatus(form.planned, form.actual, form.plannedReportDate);
  const canSave = Number(form.planned) > 0 && form.site.trim() && form.gang?.leaderName;
  const isNewGang = form.gang && !form.gang.id;
  // picking an existing gang fills its details from the Gang List
  const pickGang = (g) => setForm((f) => (g?.id ? {
    ...f, gang: g, gangCode: g.code || "", leaderPhone: g.leaderPhone || "", trade: g.trade || "",
    contractor: g.contractor || "", originState: g.originState || "",
  } : { ...f, gang: g, ...(f.gang?.id ? { gangCode: "", leaderPhone: "", trade: "", contractor: "", originState: "" } : {}) }));

  const list = (id, items = []) => (
    <datalist id={id}>{items.map((v) => <option key={v} value={v} />)}</datalist>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 backdrop-blur-sm p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bg-white rounded-xl border border-gray-200 shadow-xl w-full max-w-2xl my-8 flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="text-sm font-bold text-gray-800">{isEdit ? "Edit gang mobilization" : "Add gang mobilization"}</h2>
          <button onClick={onClose} title="Close (Esc)" className="w-7 h-7 rounded-full flex items-center justify-center text-gray-400 hover:bg-gray-100 hover:text-gray-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Site / project" required className="sm:col-span-2">
            <ProjectPicker value={form.site} onChange={set("site")} placeholder="Pick or type a site" buttonClassName="h-9 text-xs" />
          </Field>
          <Field label="Gang leader" required className="sm:col-span-2">
            <GangPicker gangs={options.gangs || []} value={form.gang} onChange={pickGang} />
            <p className="text-[11px] text-gray-500">
              {isNewGang
                ? <>A new gang under <b>{form.gang.leaderName}</b> will be added to the Gang List{form.gang.memberId ? "" : ", and to Gang Tracker members"}.</>
                : form.gang?.id
                  ? <>Gang {form.gang.code} from the Gang List. Changes to the details below update that gang.</>
                  : "Pick a gang from the Gang List, or type a new leader name to add a new gang."}
            </p>
          </Field>
          <Field label="Gang code">
            <input className={field} value={form.gangCode} onChange={set("gangCode")} disabled={!!form.gang?.id}
              placeholder={form.gang?.id ? "" : "Auto (G-001) if blank"} />
          </Field>
          <Field label="Leader phone">
            <input className={field} value={form.leaderPhone} onChange={set("leaderPhone")} inputMode="tel" />
          </Field>
          <Field label="Trade">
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
          <div className="grid grid-cols-2 gap-3">
            <Field label="Planned" required>
              <input className={field} type="number" min="0" value={form.planned} onChange={set("planned")} />
            </Field>
            <Field label="Deployed">
              <input className={field} type="number" min="0" value={form.actual} onChange={set("actual")} />
            </Field>
          </div>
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
                    {s === "Auto" ? `Auto (${auto})` : s}
                  </button>
                );
              })}
            </div>
          </Field>
          <Field label="Remarks" className="sm:col-span-2">
            <textarea className={`${field} h-16 py-2`} value={form.remarks} onChange={set("remarks")} />
          </Field>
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
