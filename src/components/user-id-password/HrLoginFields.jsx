"use client";

import { Input } from "@/components/ui/input";
import { getInputClass, labelClass } from "@/lib/formStyles";

export const MIN_HR_PASSWORD = 8; // same as MIN_PASSWORD in backend app/modules/hr/access.py

/** What is wrong with it, or "". hasPassword = this person has an HR password already. */
export function hrLoginError(v, hasPassword) {
  if (!v.hr) return "";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email.trim())) return "Enter a valid HR mail ID";
  if (!v.password && !hasPassword) return "Enter a password for the HR login";
  if (v.password && v.password.length < MIN_HR_PASSWORD) return `The HR password needs at least ${MIN_HR_PASSWORD} characters`;
  return "";
}

/** HR login of one person: tick, mail ID, password, Payroll. value = { hr, payroll, email, password }. */
export default function HrLoginFields({ value, onChange, hasPassword, disabled }) {
  const set = (k, v) => onChange({ ...value, [k]: v });
  const row = (label, key, placeholder) => (
    <label className="md:flex md:items-center block">
      <span className={labelClass}>{label}</span>
      <Input value={value[key]} onChange={(e) => set(key, e.target.value)} disabled={disabled} placeholder={placeholder}
        name={`hr-${key}`} autoCapitalize="none" autoComplete="off" className={`${getInputClass(null, disabled)} flex-1 min-w-0`} />
    </label>
  );
  return (
    <div className="space-y-1 text-[13px]">
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={value.hr} disabled={disabled} onChange={(e) => set("hr", e.target.checked)} />
        This person also has an HR login
      </label>
      {value.hr && <>
        {row("HR Mail ID", "email", "e.g. hr@company.com")}
        {row("HR Password", "password", hasPassword ? "Leave empty to keep the present one" : `At least ${MIN_HR_PASSWORD} characters`)}
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={value.payroll} disabled={disabled} onChange={(e) => set("payroll", e.target.checked)} />
          Payroll: may see and change salaries
        </label>
        <p className="text-[12px] text-gray-600">The mail ID and this password open HR. The normal login ID and password stay as they are.</p>
      </>}
    </div>
  );
}
