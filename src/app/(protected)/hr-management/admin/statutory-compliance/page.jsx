"use client";

import { useCallback, useEffect, useState } from "react";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import { API_ENDPOINTS } from "@/config/api.config";
import { hasPayroll } from "@/lib/hrLogin";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import {
  Btn, Field, FigureStrip, GridTable, HrDialog, Notice, PageLoader, Pill, ReadValue, Section, SelectInput, TextInput,
  fmtDate, fmtMoney, hrCall, today,
} from "@/components/hr/common/HrKit";

const S = API_ENDPOINTS.HR.STATUTORY;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const YEARS = (() => {
  const y = new Date().getFullYear();
  return [y - 2, y - 1, y].map(String);
})();

function StatutoryPage() {
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [kind, setKind] = useState("");
  const [data, setData] = useState(null);
  const [pay, setPay] = useState(null);
  const [detail, setDetail] = useState(null);

  const load = useCallback(async () => {
    const r = await hrCall({ url: S.YEAR, method: "GET", params: { year } });
    setData(r?.data || { rows: [], summary: {} });
  }, [year]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load on year change
  useEffect(() => { load(); }, [load]);

  const save = async (mark) => {
    const r = await hrCall({ url: S.FILING, method: "PUT", data: { year: pay.year, month: pay.month, kind: pay.kind, mark, paid_on: pay.paid_on, challan_ref: pay.challan_ref, remarks: pay.remarks } }, { success: true });
    if (r) { setPay(null); load(); }
  };
  const openMonth = async (row) => {
    const r = await hrCall({ url: S.MONTH, method: "GET", params: { year: row.year, month: row.month } });
    if (r) setDetail({ ...row, rows: r.data.rows || [] });
  };

  if (!data) return <HeaderWrapper><PageHeader /><PageLoader /></HeaderWrapper>;
  const sm = data.summary || {};
  const rows = data.rows.filter((r) => !kind || r.kind === kind);

  return (
    <HeaderWrapper>
      <PageHeader />
      <div className="p-3 text-[13px] space-y-3">
        <div className="flex items-center gap-2">
          <span className="font-semibold">Year</span>
          <div className="w-24"><SelectInput value={year} onChange={setYear} placeholder="Year" options={YEARS} /></div>
          {["", "PF", "ESI", "PT", "TDS"].map((k) => (
            <label key={k || "all"} className="flex items-center gap-1 cursor-pointer ml-2">
              <input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} />{k || "All"}
            </label>
          ))}
        </div>
        <FigureStrip items={[
          { label: "Still to pay", value: fmtMoney(sm.due || 0), tone: sm.due ? "text-[#7a5b00]" : undefined },
          { label: "Overdue", value: sm.overdue || 0, tone: sm.overdue ? "text-[#9c2b27]" : undefined, sub: "past the due date, not paid" },
          { label: "Paid this year", value: fmtMoney(sm.paid || 0), tone: "text-[#2f6b1f]" },
          { label: "Paid late", value: sm.late || 0, sub: "interest / penalty may apply" },
        ]} />
        <Notice tone="info">
          Amounts come from the payroll run of each month (employee share deducted from salary). Usual due dates: PF and ESI by the 15th, TDS by the 7th of the next month; PT by the 21st (state rules differ, change the date when you record the payment).
        </Notice>
        <Section title={`Statutory payments ${year}`}>
          <GridTable
            empty="No payroll run this year, so nothing is due"
            rowKey="key"
            rows={rows}
            columns={[
              { key: "month", header: "Month", width: 80, render: (r) => `${MONTHS[r.month - 1]} ${r.year}` },
              { key: "kind", header: "Type", render: (r) => <><b>{r.kind}</b> <span className="text-gray-600">{r.label}</span></> },
              { key: "employees", header: "Staff", width: 60, align: "right" },
              { key: "amount", header: "Amount", width: 120, align: "right", render: (r) => fmtMoney(r.amount) },
              { key: "due_date", header: "Due by", width: 110, render: (r) => fmtDate(r.due_date) },
              { key: "status", header: "Status", width: 90, render: (r) => <Pill value={r.status} /> },
              { key: "paid_on", header: "Paid on", width: 120, render: (r) => (r.paid_on ? <>{fmtDate(r.paid_on)}{r.paid_late && <div className="text-[11px] text-[#9c2b27]">late</div>}</> : "-") },
              { key: "challan_ref", header: "Challan / ref", render: (r) => r.challan_ref || "-" },
              { key: "act", header: "", width: 170, render: (r) => (
                <div className="flex gap-1">
                  <Btn size="sm" kind="plain" onClick={() => openMonth(r)}>Staff list</Btn>
                  {data.can_manage && (r.status === "Paid"
                    ? <Btn size="sm" kind="plain" onClick={() => setPay({ ...r })}>Edit</Btn>
                    : <Btn size="sm" kind="approve" onClick={() => setPay({ ...r, paid_on: today(), challan_ref: "" })}>Record Payment</Btn>)}
                </div>
              ) },
            ]}
          />
        </Section>
      </div>

      <HrDialog open={!!pay} title={pay ? `${pay.kind} — ${MONTHS[pay.month - 1]} ${pay.year}` : ""} onClose={() => setPay(null)}
        footer={pay && <>
          <Btn kind="plain" onClick={() => setPay(null)}>Cancel</Btn>
          {pay.status === "Paid" && <Btn kind="danger" onClick={() => save("unpaid")}>Mark Not Paid</Btn>}
          <Btn kind="submit" onClick={() => save("paid")} data-shortcut="submit">Save Payment</Btn>
        </>}>
        {pay && <>
          <Field label="Amount"><ReadValue>{fmtMoney(pay.amount)}</ReadValue></Field>
          <Field label="Due by"><TextInput type="date" value={pay.due_date} onChange={(v) => setPay({ ...pay, due_date: v })} /></Field>
          <Field label="Paid on" required><TextInput type="date" value={pay.paid_on || ""} max={today()} onChange={(v) => setPay({ ...pay, paid_on: v })} /></Field>
          <Field label="Challan / ref" required><TextInput value={pay.challan_ref || ""} onChange={(v) => setPay({ ...pay, challan_ref: v })} placeholder="TRRN / CIN / challan number" /></Field>
          <Field label="Remarks"><TextInput value={pay.remarks || ""} onChange={(v) => setPay({ ...pay, remarks: v })} /></Field>
        </>}
      </HrDialog>

      <HrDialog open={!!detail} title={detail ? `${detail.kind} — ${MONTHS[detail.month - 1]} ${detail.year}, employee-wise` : ""} onClose={() => setDetail(null)} width={820}>
        {detail && (
          <GridTable
            empty="No entries"
            rows={detail.rows.filter((r) => r[detail.kind.toLowerCase()] > 0)}
            columns={[
              { key: "emp_code", header: "Code", width: 95 },
              { key: "name", header: "Employee" },
              { key: "id_no", header: detail.kind === "PF" ? "UAN" : detail.kind === "TDS" ? "PAN" : "-", width: 140, render: (r) => (detail.kind === "PF" ? r.uan : detail.kind === "TDS" ? r.pan : "") || "-" },
              { key: "wage", header: detail.kind === "PF" ? "Basic" : "Gross", width: 110, align: "right", render: (r) => fmtMoney(detail.kind === "PF" ? r.basic : r.gross) },
              { key: "amt", header: detail.kind, width: 110, align: "right", render: (r) => fmtMoney(r[detail.kind.toLowerCase()]) },
            ]}
          />
        )}
      </HrDialog>
    </HeaderWrapper>
  );
}

// salary pages: only an HR login with the Payroll tick
export default function Page() {
  return hasPayroll() ? <StatutoryPage /> : <PageNotAvailable />;
}
