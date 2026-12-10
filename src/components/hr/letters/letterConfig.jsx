"use client";

// Letter types, their form fields and the printed wording.
// The same <LetterBody> draws the on-screen preview and the print page.

const num = (v) => (v === "" || v === null || v === undefined ? null : Number(v));
const money = (v) => {
  const n = num(v);
  if (n === null || isNaN(n)) return "________";
  return `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
};
const date = (d) => {
  if (!d) return "________";
  const dt = new Date(`${String(d).slice(0, 10)}T00:00:00`);
  if (isNaN(dt.getTime())) return d;
  return dt.toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" });
};
const v = (x) => (x === null || x === undefined || x === "" ? "________" : x);

const PERSON = {
  title: "Addressed to",
  fields: [
    { key: "name", label: "Name", required: true },
    { key: "address", label: "Address", type: "area" },
    { key: "email", label: "Email" },
    { key: "mobile", label: "Mobile" },
  ],
};
const SIGN = {
  title: "Signed by",
  fields: [
    { key: "signatory_name", label: "Signatory name", required: true },
    { key: "signatory_designation", label: "Designation" },
  ],
};
const EMP_TYPES = ["Full-time", "Part-time", "Contract", "Intern"];

export const LETTER_TYPES = {
  offer: {
    label: "Offer Letter",
    pageCode: "offer_letter",
    base: "/hr-management/employee/offer-letter",
    sourceLabel: "Candidate",
    respond: true,
    sections: [
      PERSON,
      {
        title: "Position",
        fields: [
          { key: "position", label: "Position", required: true },
          { key: "department", label: "Department" },
          { key: "location", label: "Work location" },
          { key: "employment_type", label: "Employment type", type: "select", options: EMP_TYPES },
          { key: "reporting_to", label: "Reporting to" },
          { key: "date_of_joining", label: "Date of joining", type: "date", required: true },
        ],
      },
      {
        title: "Offer terms",
        fields: [
          { key: "ctc_annual", label: "Annual CTC (₹)", type: "number", required: true },
          { key: "probation_months", label: "Probation (months)", type: "number" },
          { key: "notice_period", label: "Notice period" },
          { key: "valid_till", label: "Offer valid till", type: "date", required: true },
          { key: "terms", label: "Other terms", type: "area" },
        ],
      },
      SIGN,
    ],
  },
  appointment: {
    label: "Appointment Letter",
    pageCode: "appointment_letter",
    base: "/hr-management/employee/appointment-letter",
    sourceLabel: "Candidate / employee",
    respond: true,
    sections: [
      PERSON,
      {
        title: "Appointment",
        fields: [
          { key: "emp_code", label: "Employee code", hint: "Filled when the employee record is made" },
          { key: "position", label: "Position", required: true },
          { key: "department", label: "Department" },
          { key: "location", label: "Work location" },
          { key: "employment_type", label: "Employment type", type: "select", options: EMP_TYPES },
          { key: "reporting_to", label: "Reporting to" },
          { key: "date_of_joining", label: "Date of joining", type: "date", required: true },
        ],
      },
      {
        title: "Salary (₹)",
        fields: [
          { key: "ctc_annual", label: "Annual CTC", type: "number", required: true },
          { key: "basic_monthly", label: "Basic / month", type: "number", required: true },
          { key: "hra_monthly", label: "HRA / month", type: "number" },
          { key: "special_allowance", label: "Special allow. / month", type: "number" },
          { key: "other_allowances", label: "Other allow. / month", type: "number" },
        ],
      },
      {
        title: "Service terms",
        fields: [
          { key: "probation_months", label: "Probation (months)", type: "number" },
          { key: "notice_period", label: "Notice period" },
          { key: "working_hours", label: "Working hours" },
          { key: "leave_per_year", label: "Leave per year (days)", type: "number" },
          { key: "terms", label: "Other terms", type: "area" },
        ],
      },
      SIGN,
    ],
  },
  relieving: {
    label: "Relieving Letter",
    pageCode: "employee_fnf",
    base: "/hr-management/employee/fnf/letter",
    sourceLabel: "Employee",
    respond: false,
    sections: [
      PERSON,
      {
        title: "Service",
        fields: [
          { key: "emp_code", label: "Employee code", required: true },
          { key: "position", label: "Last designation", required: true },
          { key: "department", label: "Department" },
          { key: "date_of_joining", label: "Date of joining", type: "date", required: true },
          { key: "last_working_day", label: "Last working day", type: "date", required: true },
          { key: "conduct", label: "Conduct remark", type: "area" },
        ],
      },
      SIGN,
    ],
  },
  experience: {
    label: "Experience Letter",
    pageCode: "employee_fnf",
    base: "/hr-management/employee/fnf/letter",
    sourceLabel: "Employee",
    respond: false,
    sections: [
      PERSON,
      {
        title: "Service",
        fields: [
          { key: "emp_code", label: "Employee code", required: true },
          { key: "position", label: "Designation", required: true },
          { key: "department", label: "Department" },
          { key: "date_of_joining", label: "Date of joining", type: "date", required: true },
          { key: "last_working_day", label: "Last working day", type: "date", required: true },
          { key: "conduct", label: "Conduct remark", type: "area" },
        ],
      },
      SIGN,
    ],
  },
};

export const letterPath = (l) =>
  l.letter_type === "relieving" || l.letter_type === "experience"
    ? `/hr-management/employee/fnf/letter/${l.id}`
    : `${LETTER_TYPES[l.letter_type]?.base}/${l.id}`;

function Para({ children }) {
  return <p className="mb-3 text-justify">{children}</p>;
}

// The letter itself. `company` = { name, address, email, phone }.
export function LetterBody({ type, d = {}, refNo, letterDate, company = {}, draft }) {
  const first = (d.name || "").split(" ")[0] || "Sir / Madam";
  const monthly =
    (num(d.basic_monthly) || 0) + (num(d.hra_monthly) || 0) + (num(d.special_allowance) || 0) + (num(d.other_allowances) || 0);
  const companyName = company.name || "Company";

  return (
    <div className="relative font-serif text-[13px] leading-[1.6] text-black">
      {draft && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none">
          <span className="text-[90px] font-bold text-gray-200 -rotate-30 tracking-widest">DRAFT</span>
        </div>
      )}
      <div className="relative">
        <div className="text-center border-b-2 border-black pb-2 mb-3">
          <div className="text-[20px] font-bold uppercase">{companyName}</div>
          {company.address && <div className="text-[11px]">{company.address}</div>}
          {(company.email || company.phone) && (
            <div className="text-[11px]">{[company.phone, company.email].filter(Boolean).join(" · ")}</div>
          )}
        </div>
        <div className="flex justify-between text-[12px] mb-4">
          <span>Ref: {refNo || "(given on save)"}</span>
          <span>Date: {date(letterDate)}</span>
        </div>

        <div className="mb-4">
          <div>To,</div>
          <div className="font-semibold">{v(d.name)}</div>
          {d.address && <div className="whitespace-pre-line">{d.address}</div>}
          {d.email && <div>{d.email}</div>}
        </div>

        {type === "offer" && (
          <>
            <div className="font-bold underline text-center mb-3">Subject: Offer of Employment — {v(d.position)}</div>
            <Para>Dear {first},</Para>
            <Para>
              We are pleased to offer you the position of <b>{v(d.position)}</b>
              {d.department ? <> in the <b>{d.department}</b> department</> : null}
              {d.location ? <> at <b>{d.location}</b></> : null} on a {String(d.employment_type || "full-time").toLowerCase()} basis
              with {companyName}.
            </Para>
            <Para>
              Your annual cost to company (CTC) will be <b>{money(d.ctc_annual)}</b>. The salary break-up will be given in
              your appointment letter. You are expected to join on or before <b>{date(d.date_of_joining)}</b>
              {d.reporting_to ? <> and will report to <b>{d.reporting_to}</b></> : null}.
            </Para>
            <Para>
              {d.probation_months ? <>You will be on probation for {d.probation_months} months from the date of joining. </> : null}
              {d.notice_period ? <>The notice period on either side will be {d.notice_period}. </> : null}
              This offer is subject to verification of your documents and references.
            </Para>
            {d.terms && <Para><span className="whitespace-pre-line">{d.terms}</span></Para>}
            <Para>
              Please sign and return a copy of this letter as your acceptance by <b>{date(d.valid_till)}</b>, after which
              the offer will lapse.
            </Para>
          </>
        )}

        {type === "appointment" && (
          <>
            <div className="font-bold underline text-center mb-3">Subject: Letter of Appointment — {v(d.position)}</div>
            <Para>Dear {first},</Para>
            <Para>
              With reference to your acceptance of our offer, we are pleased to appoint you as <b>{v(d.position)}</b>
              {d.department ? <> in the <b>{d.department}</b> department</> : null}
              {d.location ? <> at <b>{d.location}</b></> : null} with effect from <b>{date(d.date_of_joining)}</b>
              {d.emp_code ? <>. Your employee code is <b>{d.emp_code}</b></> : null}.
            </Para>
            <Para>Your salary will be as follows:</Para>
            <table className="w-full border-collapse mb-3 text-[12px]">
              <tbody>
                {[
                  ["Basic", d.basic_monthly],
                  ["House Rent Allowance", d.hra_monthly],
                  ["Special Allowance", d.special_allowance],
                  ["Other Allowances", d.other_allowances],
                ]
                  .filter(([, a]) => num(a))
                  .map(([l, a]) => (
                    <tr key={l}>
                      <td className="border border-black px-2 py-0.5">{l}</td>
                      <td className="border border-black px-2 py-0.5 text-right">{money(a)} / month</td>
                    </tr>
                  ))}
                <tr className="font-semibold">
                  <td className="border border-black px-2 py-0.5">Gross</td>
                  <td className="border border-black px-2 py-0.5 text-right">{money(monthly)} / month</td>
                </tr>
                <tr className="font-semibold">
                  <td className="border border-black px-2 py-0.5">Annual CTC</td>
                  <td className="border border-black px-2 py-0.5 text-right">{money(d.ctc_annual)}</td>
                </tr>
              </tbody>
            </table>
            <Para>
              {d.probation_months ? <>You will be on probation for {d.probation_months} months, after which your service may be confirmed in writing. </> : null}
              {d.reporting_to ? <>You will report to {d.reporting_to}. </> : null}
              {d.working_hours ? <>Working hours are {d.working_hours}. </> : null}
              {d.leave_per_year ? <>You are entitled to {d.leave_per_year} days of paid leave in a year as per company policy. </> : null}
              {d.notice_period ? <>Either side may end this employment with {d.notice_period} notice or salary in lieu of it.</> : null}
            </Para>
            {d.terms && <Para><span className="whitespace-pre-line">{d.terms}</span></Para>}
            <Para>Please sign the duplicate copy of this letter as your acceptance of these terms.</Para>
          </>
        )}

        {type === "relieving" && (
          <>
            <div className="font-bold underline text-center mb-3">Subject: Relieving Letter</div>
            <Para>Dear {first},</Para>
            <Para>
              This is to confirm that your resignation has been accepted and you are relieved from the services of {companyName} at
              the close of working hours on <b>{date(d.last_working_day)}</b>.
            </Para>
            <Para>
              You worked with us as <b>{v(d.position)}</b>
              {d.department ? <> in the {d.department} department</> : null} (employee code {v(d.emp_code)}) from{" "}
              <b>{date(d.date_of_joining)}</b> to <b>{date(d.last_working_day)}</b>. Your full and final settlement has been done.
            </Para>
            {d.conduct && <Para>{d.conduct}</Para>}
            <Para>We wish you success in the future.</Para>
          </>
        )}

        {type === "experience" && (
          <>
            <div className="font-bold underline text-center mb-3">TO WHOMSOEVER IT MAY CONCERN</div>
            <Para>
              This is to certify that <b>{v(d.name)}</b> (employee code {v(d.emp_code)}) worked with {companyName} as{" "}
              <b>{v(d.position)}</b>
              {d.department ? <> in the {d.department} department</> : null} from <b>{date(d.date_of_joining)}</b> to{" "}
              <b>{date(d.last_working_day)}</b>.
            </Para>
            {d.conduct && <Para>{d.conduct}</Para>}
            <Para>We wish {first} all the best for the future.</Para>
          </>
        )}

        <div className="mt-8">
          <div>For {companyName}</div>
          <div className="h-12" />
          <div className="font-semibold">{v(d.signatory_name)}</div>
          {d.signatory_designation && <div>{d.signatory_designation}</div>}
        </div>

        {LETTER_TYPES[type]?.respond && (
          <div className="mt-8 pt-3 border-t border-dashed border-black text-[12px]">
            <div className="font-semibold mb-1">Acceptance</div>
            <div>I have read and accept the terms above.</div>
            <div className="flex justify-between mt-8">
              <span>Signature: ____________________</span>
              <span>Date: ______________</span>
            </div>
            <div className="mt-1">Name: {v(d.name)}</div>
          </div>
        )}
      </div>
    </div>
  );
}
