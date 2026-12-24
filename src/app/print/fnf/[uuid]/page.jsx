"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { publicRequest } from "@/lib/publicRequest";
import { API_ENDPOINTS } from "@/config/api.config";
import PrintTopBar from "@/components/print/PrintTopBar";
import { date, downloadDocument } from "@/lib/excel/erpExcel";
import { slNo } from "@/lib/excel/parts";
import PrintErrorPage from "@/components/print/PrintErrorPage";

const d = (v) => {
  if (!v) return "-";
  const dt = new Date(String(v).length === 10 ? `${v}T00:00:00` : v);
  return isNaN(dt.getTime()) ? v : dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};
const m = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function Row({ label, value }) {
  return (
    <div className="flex py-[2px] text-[12px]">
      <span className="w-[150px] shrink-0">{label}</span>
      <span className="mr-2">:</span>
      <span className="flex-1 font-medium">{value || "-"}</span>
    </div>
  );
}

// ─── Excel ───────────────────────────────────────────────────────────────────
function downloadExcel(data) {
  const e = data.employee || {};
  const lines = [...(data.lines || [])].sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "Earning" ? -1 : 1));
  const sum = (kind) => lines.filter((l) => l.kind === kind).reduce((s, l) => s + Number(l.amount || 0), 0);
  const net = sum("Earning") - sum("Deduction");
  const final = data.status === "Approved" || data.status === "Paid";
  return downloadDocument({
    file: `Full_and_Final_${data.exit_no}`, sheet: "Settlement",
    title: "FULL & FINAL SETTLEMENT", number: data.exit_no, status: final ? data.status : `${data.status}, not final`,
    info: [
      ["Settlement No", data.exit_no, "Exit Type", data.exit_type],
      ["Employee", [e.full_name, e.emp_code && `(${e.emp_code})`].filter(Boolean).join(" "), "Date of Joining", date(e.date_of_joining)],
      ["Designation", e.designation, "Resigned On", date(data.resignation_date)],
      ["Department", e.department, "Last Working Day", date(data.last_working_day)],
      ["PF UAN", e.pf_uan, "Bank", [e.bank_name, e.bank_account_masked, e.ifsc_code].filter(Boolean).join(", ")],
    ],
    blocks: [
      {
        columns: [
          slNo,
          { head: "Particulars", key: "head", width: 36 },
          { head: "Basis", key: "basis", width: 36 },
          { head: "Earnings (INR)", get: (l) => (l.kind === "Earning" ? l.amount : ""), type: "money", width: 22, total: true },
          { head: "Deductions (INR)", get: (l) => (l.kind === "Deduction" ? l.amount : ""), type: "money", width: 22, total: true },
        ],
        rows: lines, empty: "No lines",
      },
      { sums: [[net < 0 ? "Net recoverable from employee" : "Net payable to employee", Math.abs(net), "money", true]] },
      data.clearance?.length && {
        title: "Clearance", side: true,
        columns: [slNo, { head: "Department", key: "dept" }, { head: "Item", key: "item" }, { head: "Status", get: (c) => (c.status === "NA" ? "N/A" : c.status), type: "code" }, { head: "Cleared By", get: (c) => c.by }],
        rows: data.clearance,
      },
    ],
    people: [["Prepared By", data.submitted_by || data.created_by, ""], ["Approved By", data.approved_by, ""], data.payment_ref && ["Paid, reference", data.payment_ref, data.paid_at]].filter(Boolean),
  });
}

export default function Page() {
  const { uuid } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uuid) return;
    publicRequest({ url: `${API_ENDPOINTS.HR.EXIT.PRINT}${uuid}` })
      .then((r) => setData(r.data))
      .catch((err) => setError({ status: err.status, message: err.message }))
      .finally(() => setLoading(false));
  }, [uuid]);

  if (loading) return <div className="min-h-screen flex items-center justify-center text-[13px] text-gray-500">Loading document…</div>;
  if (error || !data) return <PrintErrorPage status={error?.status} message={error?.message} />;

  const e = data.employee || {};
  const lines = data.lines || [];
  const earn = lines.filter((l) => l.kind === "Earning");
  const ded = lines.filter((l) => l.kind === "Deduction");
  const sum = (ls) => ls.reduce((s, l) => s + Number(l.amount || 0), 0);
  const net = sum(earn) - sum(ded);
  const cell = "border border-black px-2 py-1";

  return (
    <>
      <PrintTopBar title={`Full & Final Settlement — ${data.exit_no}`} onDownloadPDF={() => window.print()} onDownloadExcel={() => downloadExcel(data)} />
      <div className="bg-gray-100 py-6 px-3 print:p-0 print:bg-white">
        <div className="bg-white max-w-[794px] mx-auto shadow-md print:shadow-none print:max-w-none px-10 py-8 print:px-0 print:py-0 text-black">
          <div className="text-center border-b-2 border-black pb-2 mb-3">
            <div className="text-[18px] font-bold uppercase">{data.company?.name || "Company"}</div>
            {data.company?.address && <div className="text-[11px]">{data.company.address}</div>}
            <div className="text-[14px] font-semibold mt-1">FULL & FINAL SETTLEMENT</div>
          </div>
          {data.status !== "Approved" && data.status !== "Paid" && (
            <div className="text-center text-[12px] font-semibold text-red-700 mb-2">{data.status === "Submitted" ? "PENDING APPROVAL" : "DRAFT"} — not final</div>
          )}
          <div className="grid grid-cols-2 gap-x-6 mb-3">
            <div>
              <Row label="Settlement No" value={data.exit_no} />
              <Row label="Employee" value={`${e.full_name || ""} (${e.emp_code || ""})`} />
              <Row label="Designation" value={e.designation} />
              <Row label="Department" value={e.department} />
              <Row label="PF UAN" value={e.pf_uan} />
            </div>
            <div>
              <Row label="Exit type" value={data.exit_type} />
              <Row label="Date of joining" value={d(e.date_of_joining)} />
              <Row label="Resigned on" value={d(data.resignation_date)} />
              <Row label="Last working day" value={d(data.last_working_day)} />
              <Row label="Bank" value={[e.bank_name, e.bank_account_masked, e.ifsc_code].filter(Boolean).join(" · ")} />
            </div>
          </div>

          <table className="w-full border-collapse text-[12px] mb-3">
            <thead>
              <tr className="bg-[#e5e5e5]">
                <th className={`${cell} text-left w-[40px]`}>Sl</th>
                <th className={`${cell} text-left`}>Particulars</th>
                <th className={`${cell} text-left`}>Basis</th>
                <th className={`${cell} text-right w-[120px]`}>Earnings</th>
                <th className={`${cell} text-right w-[120px]`}>Deductions</th>
              </tr>
            </thead>
            <tbody>
              {[...earn, ...ded].map((l, i) => (
                <tr key={i}>
                  <td className={cell}>{i + 1}</td>
                  <td className={cell}>{l.head}</td>
                  <td className={`${cell} text-[11px]`}>{l.basis || ""}</td>
                  <td className={`${cell} text-right`}>{l.kind === "Earning" ? m(l.amount) : ""}</td>
                  <td className={`${cell} text-right`}>{l.kind === "Deduction" ? m(l.amount) : ""}</td>
                </tr>
              ))}
              <tr className="font-semibold">
                <td className={cell} colSpan={3}>Total</td>
                <td className={`${cell} text-right`}>{m(sum(earn))}</td>
                <td className={`${cell} text-right`}>{m(sum(ded))}</td>
              </tr>
              <tr className="font-bold bg-[#f2f2f2]">
                <td className={cell} colSpan={3}>{net < 0 ? "Net recoverable from employee" : "Net payable to employee"}</td>
                <td className={`${cell} text-right`} colSpan={2}>{m(Math.abs(net))}</td>
              </tr>
            </tbody>
          </table>

          <div className="text-[12px] font-semibold mb-1">Clearance</div>
          <table className="w-full border-collapse text-[11px] mb-4">
            <tbody>
              {(data.clearance || []).map((c, i) => (
                <tr key={i}>
                  <td className={`${cell} w-[140px]`}>{c.dept}</td>
                  <td className={cell}>{c.item}</td>
                  <td className={`${cell} w-[90px]`}>{c.status === "NA" ? "N/A" : c.status}</td>
                  <td className={`${cell} w-[160px]`}>{c.by ? `${c.by}, ${d(c.on)}` : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="grid grid-cols-3 gap-6 text-[12px] mt-10">
            <div><div className="border-t border-black pt-1">Prepared by</div><div>{data.submitted_by || data.created_by || ""}</div></div>
            <div><div className="border-t border-black pt-1">Approved by</div><div>{data.approved_by || ""}</div></div>
            <div><div className="border-t border-black pt-1">Received by (employee)</div><div>{e.full_name}</div></div>
          </div>
          {data.payment_ref && <div className="text-[12px] mt-4">Paid on {d(data.paid_at)} — reference {data.payment_ref}</div>}
          <p className="text-[11px] mt-4">
            I have received the above amount in full and final settlement of all my dues and have no further claim on the company.
          </p>
        </div>
      </div>
      <style>{`
        @page { size: A4; margin: 12mm; }
        @media print {
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          html, body, body > * { background: white !important; margin: 0 !important; }
          .print\\:hidden { display: none !important; }
          .print\\:p-0 { padding: 0 !important; }
          .print\\:px-0 { padding-left: 0 !important; padding-right: 0 !important; }
          .print\\:py-0 { padding-top: 0 !important; padding-bottom: 0 !important; }
          .print\\:bg-white { background: white !important; }
          .print\\:shadow-none { box-shadow: none !important; }
          .print\\:max-w-none { max-width: none !important; }
        }
      `}</style>
    </>
  );
}
