"use client";

// Information fields of a maintenance record (type, who, PO ref, cost…).
// No quantity effect — editable while the record is not cancelled.

import AmountInput from "@/components/common/AmountInput";
import DateField from "@/components/common/DateField";
import { inputCls } from "@/lib/assetMgmt";

export const Field = ({ label, children, className = "" }) => (
  <div className={`space-y-1 ${className}`}>
    <label className="block text-[11px] font-semibold uppercase text-gray-500">{label}</label>
    {children}
  </div>
);

export default function MaintInfoFields({ f, set, disabled, closing = false }) {
  return (
    <div className="grid gap-3 md:grid-cols-4">
      <Field label="Type">
        <div className="flex gap-3 text-[13px]">
          {[["BREAKDOWN", "Breakdown"], ["PREVENTIVE", "Preventive"]].map(([k, t]) => (
            <label key={k} className="flex items-center gap-1">
              <input type="radio" name="mt" disabled={disabled} checked={f.maintType === k} onChange={() => set({ maintType: k })} />{t}
            </label>
          ))}
        </div>
      </Field>
      <Field label="Done by">
        <div className="flex gap-3 text-[13px]">
          {[["IN_HOUSE", "In-house"], ["VENDOR", "Vendor"]].map(([k, t]) => (
            <label key={k} className="flex items-center gap-1">
              <input type="radio" name="db" disabled={disabled} checked={f.doneBy === k} onChange={() => set({ doneBy: k })} />{t}
            </label>
          ))}
        </div>
      </Field>
      <Field label="Vendor">
        <input className={inputCls} disabled={disabled || f.doneBy !== "VENDOR"} value={f.vendorName || ""} maxLength={200}
          aria-label="Vendor" onChange={(e) => set({ vendorName: e.target.value })} />
      </Field>
      <Field label="PO / SRN ref">
        <input className={inputCls} disabled={disabled} value={f.orderRef || ""} maxLength={100} aria-label="PO / SRN ref"
          placeholder="the order that pays for it" onChange={(e) => set({ orderRef: e.target.value })} />
      </Field>
      <Field label="Problem" className="md:col-span-2">
        <textarea className={`${inputCls} h-[56px] py-1`} disabled={disabled} value={f.problem || ""} aria-label="Problem"
          onChange={(e) => set({ problem: e.target.value })} />
      </Field>
      {closing && (
        <Field label="Work done" className="md:col-span-2">
          <textarea className={`${inputCls} h-[56px] py-1`} disabled={disabled} value={f.workDone || ""} aria-label="Work done"
            onChange={(e) => set({ workDone: e.target.value })} />
        </Field>
      )}
      {closing && <>
        <Field label="Cost (info only)">
          <AmountInput min="0" className={`${inputCls} text-right`} disabled={disabled} value={f.cost ?? ""}
            aria-label="Cost" onChange={(e) => set({ cost: e.target.value })} />
        </Field>
        <Field label="Downtime (hours)">
          <input type="number" min="0" step="any" className={`${inputCls} text-right`} disabled={disabled}
            value={f.downtimeHours ?? ""} placeholder="auto from dates" aria-label="Downtime hours"
            onChange={(e) => set({ downtimeHours: e.target.value })} />
        </Field>
        <Field label="Next service due">
          <DateField className={inputCls} disabled={disabled} value={f.nextServiceDue || ""} aria-label="Next service due"
            onChange={(e) => set({ nextServiceDue: e.target.value })} />
        </Field>
      </>}
    </div>
  );
}
