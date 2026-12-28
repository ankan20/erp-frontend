"use client";

// Employee record form, used by Employee Master → New and → Details.
// Sections of label / value rows, three to a line on wide screens.

import { Field, ReadValue, SelectInput, TextArea, TextInput, fmtDate, fmtMoney } from "@/components/hr/common/HrKit";
import { hasPayroll } from "@/lib/hrLogin";

export const EMP_STATUSES = ["Active", "On Notice", "Inactive"];
export const EMP_TYPES = ["Full-time", "Part-time", "Contract", "Intern"];

export const EMP_SECTIONS = [
  {
    title: "Employment",
    fields: [
      { key: "emp_code", label: "Employee code", locked: true, hint: "Left blank, the next EMP- number is used" },
      { key: "full_name", label: "Full name", required: true },
      { key: "designation", label: "Designation", required: true },
      { key: "department", label: "Department", list: "departments" },
      { key: "employment_type", label: "Employment type", type: "select", options: EMP_TYPES },
      { key: "employee_status", label: "Status", type: "select", options: EMP_STATUSES, hint: "Exit is recorded from Employee F&F" },
      { key: "date_of_joining", label: "Date of joining", type: "date", required: true },
      { key: "probation_end_date", label: "Probation ends", type: "date" },
      { key: "confirmation_date", label: "Confirmed on", type: "date" },
      { key: "grade_band", label: "Grade / band" },
      { key: "work_location", label: "Work location" },
      { key: "cost_centre", label: "Cost centre" },
      { key: "work_email", label: "Work email", type: "email" },
      { key: "desk_seat_number", label: "Desk / seat no" },
      { key: "reporting_manager", label: "Reporting manager", readOnly: true },
    ],
  },
  {
    title: "Personal",
    fields: [
      { key: "date_of_birth", label: "Date of birth", type: "date" },
      { key: "gender", label: "Gender", type: "select", options: ["Male", "Female", "Other"] },
      { key: "marital_status", label: "Marital status", type: "select", options: ["Single", "Married", "Divorced", "Widowed"] },
      { key: "blood_group", label: "Blood group", type: "select", options: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] },
      { key: "nationality", label: "Nationality" },
      { key: "mother_tongue", label: "Mother tongue" },
      { key: "personal_mobile", label: "Mobile" },
      { key: "personal_email", label: "Personal email", type: "email" },
      { key: "current_address", label: "Current address", type: "area" },
      { key: "permanent_address", label: "Permanent address", type: "area" },
    ],
  },
  {
    title: "Identity",
    fields: [
      { key: "aadhaar_masked", label: "Aadhaar (last 4)", hint: "Store only the last 4 digits, e.g. XXXX-XXXX-1234" },
      { key: "pan_number", label: "PAN" },
      { key: "passport_number", label: "Passport no" },
      { key: "passport_expiry", label: "Passport expiry", type: "date" },
    ],
  },
  {
    title: "Emergency contact",
    fields: [
      { key: "emergency_contact_name", label: "Name" },
      { key: "emergency_contact_relation", label: "Relation" },
      { key: "emergency_contact_mobile", label: "Mobile" },
    ],
  },
  {
    title: "Salary & statutory", payroll: true,
    fields: [
      { key: "ctc_annual", label: "Annual CTC (₹)", type: "number", money: true },
      { key: "basic_monthly", label: "Basic / month", type: "number", money: true },
      { key: "hra_monthly", label: "HRA / month", type: "number", money: true },
      { key: "special_allowance", label: "Special allow. / month", type: "number", money: true },
      { key: "other_allowances", label: "Other allow. / month", type: "number", money: true },
      { key: "pf_applicable", label: "PF applicable", type: "bool" },
      { key: "pf_uan", label: "PF UAN" },
      { key: "esi_applicable", label: "ESI applicable", type: "bool" },
      { key: "gratuity_eligible", label: "Gratuity eligible", type: "bool" },
    ],
  },
  {
    title: "Bank", payroll: true,
    fields: [
      { key: "payment_mode", label: "Payment mode", type: "select", options: ["NEFT", "RTGS", "Cheque", "Cash"] },
      { key: "bank_name", label: "Bank name" },
      { key: "bank_account_masked", label: "Account (last 4)", hint: "Store only the last 4 digits" },
      { key: "ifsc_code", label: "IFSC" },
    ],
  },
  {
    title: "Education & experience",
    fields: [
      { key: "degree", label: "Degree" },
      { key: "specialization", label: "Specialization" },
      { key: "university", label: "University / board" },
      { key: "year_of_passing", label: "Year of passing", type: "number" },
      { key: "percentage_cgpa", label: "% / CGPA" },
      { key: "total_experience", label: "Total exp. (years)", type: "number" },
      { key: "relevant_experience", label: "Relevant exp. (years)", type: "number" },
      { key: "primary_skills", label: "Primary skills", type: "area" },
      { key: "secondary_skills", label: "Other skills", type: "area" },
    ],
  },
];

export function gross(f) {
  return ["basic_monthly", "hra_monthly", "special_allowance", "other_allowances"].reduce((s, k) => s + (Number(f[k]) || 0), 0);
}

export default function EmployeeForm({ form, setForm, editing, isNew, errors = {}, departments = [], sections = EMP_SECTIONS }) {
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const show = (f) => {
    const v = form[f.key];
    if (f.type === "bool") return v ? "Yes" : "No";
    if (f.type === "date") return v ? fmtDate(v) : "-";
    if (f.money) return v ? fmtMoney(v) : "-";
    return v;
  };

  return (
    <div className="space-y-3">
      {sections.filter((s) => !s.payroll || hasPayroll()).map((sec) => (
        <div key={sec.title}>
          <div className="text-[12px] font-bold uppercase tracking-wide text-[#1f4e79] border-b border-[#b5b5b5] mb-1 pb-0.5 flex items-center gap-3">
            {sec.title}
            {sec.title.startsWith("Salary") && (
              <span className="normal-case font-normal text-gray-600 tracking-normal">
                Gross {fmtMoney(gross(form))} / month · {fmtMoney(gross(form) * 12)} / year
                {Number(form.ctc_annual) > 0 && gross(form) * 12 > Number(form.ctc_annual) + 0.5 && (
                  <span className="text-red-600 font-semibold"> · more than CTC</span>
                )}
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-x-4 gap-y-0.5">
            {sec.fields.map((f) => {
              const readOnly = f.readOnly || (f.locked && !isNew);
              if (f.key === "emp_code" && !isNew) {
                return <Field key={f.key} label={f.label}><ReadValue>{form.emp_code}</ReadValue></Field>;
              }
              if (!editing || readOnly) {
                return (
                  <Field key={f.key} label={f.label}>
                    <ReadValue>{f.type === "area" && show(f) ? <span className="whitespace-pre-line py-1">{show(f)}</span> : show(f)}</ReadValue>
                  </Field>
                );
              }
              let ctl;
              if (f.type === "select") ctl = <SelectInput value={form[f.key]} onChange={set(f.key)} options={f.options} error={errors[f.key]} />;
              else if (f.type === "area") ctl = <TextArea value={form[f.key]} onChange={set(f.key)} />;
              else if (f.type === "bool") {
                ctl = (
                  <label className="flex items-center gap-2 px-2 h-[30px] text-sm cursor-pointer">
                    <input type="checkbox" checked={!!form[f.key]} onChange={(e) => set(f.key)(e.target.checked)} className="accent-[#3b6ea5] w-4 h-4" />
                    {form[f.key] ? "Yes" : "No"}
                  </label>
                );
              } else {
                ctl = (
                  <TextInput
                    type={f.type === "date" ? "date" : f.type === "number" ? "number" : f.type === "email" ? "email" : "text"}
                    value={form[f.key]}
                    onChange={set(f.key)}
                    error={errors[f.key]}
                    list={f.list === "departments" ? "hr-departments" : undefined}
                    placeholder={f.key === "emp_code" ? "Auto" : undefined}
                  />
                );
              }
              return <Field key={f.key} label={f.label} required={f.required} hint={editing ? f.hint : undefined}>{ctl}</Field>;
            })}
          </div>
        </div>
      ))}
      <datalist id="hr-departments">
        {departments.map((d) => <option key={d} value={d} />)}
      </datalist>
    </div>
  );
}

export function validateEmployee(form) {
  const errs = {};
  EMP_SECTIONS.forEach((s) => s.fields.forEach((f) => {
    if (f.required && !String(form[f.key] ?? "").trim()) errs[f.key] = true;
  }));
  return errs;
}
