"use client";

import AmountInput from "@/components/common/AmountInput";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { X as XIcon } from "lucide-react";
import { toast } from "sonner";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import { getPageActions } from "@/components/common/PageActionButtons";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { getPageAccess } from "@/helper/getPageAccess";
import { API_ENDPOINTS } from "@/config/api.config";
import {
  Btn, Field, HrDialog, Notice, PageLoader, Pill, ReadValue, Section, SelectInput, Steps, TextArea, TextInput,
  fmtDate, fmtDateTime, fmtMoney, hrCall, today,
} from "@/components/hr/common/HrKit";
import { printPage } from "@/lib/printPreview";

const X = API_ENDPOINTS.HR.EXIT;
const EXIT_TYPES = ["Resignation", "Termination", "Retirement", "End of Contract", "Absconding", "Death"];
const CLEAR_OPTS = [
  { value: "Pending", label: "Pending" },
  { value: "Cleared", label: "Cleared" },
  { value: "NA", label: "Not applicable" },
];
const cell = "h-[26px] w-full text-[13px] border border-[#8f8f8f] rounded-sm px-1.5 bg-white outline-none disabled:bg-[#edf8ed] disabled:border-[#7fa37f]";
const th = "border border-[#b5b5b5] px-2 py-1 text-[13px] font-semibold text-left";
const td = "border border-[#b5b5b5] px-1 py-0.5";

const addDays = (d, n) => {
  if (!d || n === "" || n === null || n === undefined || isNaN(Number(n))) return "";
  const dt = new Date(`${d}T00:00:00`);
  dt.setDate(dt.getDate() + Number(n) - 1);
  const pad = (x) => String(x).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
};

export default function ExitForm({ id }) {
  const router = useRouter();
  const params = useSearchParams();
  const access = getPageAccess({ pageCode: "employee_fnf", pageType: id ? "EDIT" : "ADD" });
  const canEdit = access.allowed && !access.disabled;
  const [rec, setRec] = useState(null);
  const [loading, setLoading] = useState(true);
  const [emps, setEmps] = useState([]);
  const [f, setF] = useState({ exit_type: "Resignation", resignation_date: today(), notice_days: 30, last_working_day: addDays(today(), 30), employee_id: "" });
  const [clearance, setClearance] = useState([]);
  const [lines, setLines] = useState([]);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState("");
  const [dialog, setDialog] = useState(null); // cancel | sendback | paid
  const [dlgText, setDlgText] = useState("");

  const status = rec?.status || "New";
  const editHead = !id || status === "Draft";
  const editClear = status === "Draft" || status === "Submitted";
  const isApprover = !!rec?.can_approve;

  const pageActions = getPageActions({
    router,
    onPrint: rec?.print_uuid ? printPage(`/print/fnf/${rec.print_uuid}`) : undefined,
    onDownload: rec?.print_uuid ? printPage(`/print/fnf/${rec.print_uuid}`) : undefined,
  });

  const fill = (d) => {
    setRec(d);
    setF({
      employee_id: d.employee_id, exit_type: d.exit_type, resignation_date: d.resignation_date || "",
      notice_days: d.notice_days ?? "", last_working_day: d.last_working_day || "",
      leave_balance_days: d.leave_balance_days ?? "", reason: d.reason || "", remarks: d.remarks || "",
    });
    setClearance(d.clearance || []);
    setLines(d.lines || []);
    setDirty(false);
  };

  const load = useCallback(async () => {
    const r = await hrCall({ url: `${X.BASE}${id}`, method: "GET" });
    if (r?.data) fill(r.data);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    if (!access.allowed) return;
    if (id) {
       
      load();
      return;
    }
    hrCall({ url: X.EMPLOYEES, method: "GET" }).then((r) => {
      setEmps(r?.data || []);
      const e = params.get("employee");
      if (e) setF((x) => ({ ...x, employee_id: Number(e) }));
      setLoading(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, access.allowed]);

  const set = (k) => (v) => {
    setDirty(true);
    setF((x) => {
      const n = { ...x, [k]: v };
      // last working day follows resignation date + notice, until HR types one
      if ((k === "resignation_date" || k === "notice_days") && (x.last_working_day === addDays(x.resignation_date, x.notice_days) || !x.last_working_day)) {
        n.last_working_day = addDays(n.resignation_date, n.notice_days) || x.last_working_day;
      }
      return n;
    });
  };

  const totals = useMemo(() => {
    const earn = lines.filter((l) => l.kind === "Earning").reduce((s, l) => s + (Number(l.amount) || 0), 0);
    const ded = lines.filter((l) => l.kind === "Deduction").reduce((s, l) => s + (Number(l.amount) || 0), 0);
    return { earn, ded, net: earn - ded };
  }, [lines]);

  const served = f.resignation_date && f.last_working_day
    ? Math.round((new Date(f.last_working_day) - new Date(f.resignation_date)) / 86400000) + 1 : null;
  const short = served !== null && f.notice_days ? Number(f.notice_days) - served : null;

  // ─── actions ──────────────────────────────────────────────────
  const payload = () => ({ ...f, clearance, lines });

  const create = async () => {
    if (!f.employee_id) return toast.error("Select the employee");
    if (!f.last_working_day) return toast.error("Enter the last working day");
    setBusy("save");
    const r = await hrCall({ url: X.CREATE, method: "POST", data: f }, { success: true });
    setBusy("");
    if (r?.data?.id) router.replace(`/hr-management/employee/fnf/${r.data.id}`);
  };

  const save = async (quiet) => {
    setBusy("save");
    const data = status === "Submitted" ? { clearance } : payload();
    const r = await hrCall({ url: `${X.BASE}${id}`, method: "PUT", data }, quiet ? {} : { success: true });
    setBusy("");
    if (r?.data) fill(r.data);
    return r;
  };

  const step = async (path, body, msg) => {
    if (dirty && status === "Draft") {
      const s = await save(true);
      if (!s) return;
    }
    setBusy(path);
    const r = await hrCall({ url: `${X.BASE}${id}/${path}`, method: "POST", data: body || {} }, { success: msg || true });
    setBusy("");
    if (r?.data) {
      fill(r.data);
      setDialog(null);
      setDlgText("");
    }
  };

  const recalc = async () => {
    setBusy("calc");
    const r = await hrCall({ url: X.COMPUTE, method: "POST", data: f });
    setBusy("");
    if (r?.data) {
      const manual = lines.filter((l) => !r.data.some((n) => n.head === l.head));
      setLines([...r.data, ...manual]);
      setDirty(true);
      toast.success("Worked out again from salary — check each amount");
    }
  };

  const setLine = (i, k, v) => { setDirty(true); setLines((ls) => ls.map((l, j) => (j === i ? { ...l, [k]: v } : l))); };
  const setClear = (i, k, v) => { setDirty(true); setClearance((cs) => cs.map((c, j) => (j === i ? { ...c, [k]: v } : c))); };

  if (!access.allowed) return <PageNotAvailable />;
  if (loading) return <PageLoader />;
  if (id && !rec) return <HeaderWrapper header={<PageHeader actions={pageActions} />}><div className="p-3 text-sm">Exit record not found.</div></HeaderWrapper>;

  const emp = rec?.employee;
  const pendingClear = clearance.filter((c) => c.status === "Pending").length;
  const stepNow = status === "New" ? "Draft" : status === "Submitted" ? "Pending approval" : status === "Cancelled" ? null : status;

  return (
    <HeaderWrapper header={<PageHeader actions={pageActions} />}>
      <div className="p-3 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[15px] font-semibold">Exit & Full and Final{rec?.exit_no ? ` · ${rec.exit_no}` : " · New"}</span>
          {stepNow && <Steps steps={["Draft", "Pending approval", "Approved", "Paid"]} current={stepNow} />}
          {status === "Cancelled" && <span className="text-red-600 font-semibold text-sm">Cancelled</span>}
        </div>

        {rec && (
          <div className="space-y-1">
            {status === "Draft" && (
              <Notice tone={pendingClear ? "warn" : "info"}>
                {pendingClear ? <>{pendingClear} clearance item(s) are pending. </> : <>Clearance is complete. </>}
                Check the settlement below{pendingClear ? ", then send it for approval when every item is cleared." : " and send it for approval."}
              </Notice>
            )}
            {status === "Submitted" && <Notice>Sent for approval {fmtDateTime(rec.submitted_at)} by {rec.submitted_by || "-"}.{!isApprover && " Waiting for the F&F approver."}</Notice>}
            {status === "Approved" && <Notice tone="ok">Approved {fmtDateTime(rec.approved_at)} by {rec.approved_by || "-"}. The employee is marked as left. Pay {fmtMoney(rec.net_payable)} and record the payment.</Notice>}
            {status === "Paid" && <Notice tone="ok">Paid on {fmtDateTime(rec.paid_at)} — reference {rec.payment_ref}.</Notice>}
            {status === "Cancelled" && <Notice tone="error">Cancelled.</Notice>}
            {rec.remarks && status !== "Cancelled" && /Sent back/.test(rec.remarks) && status === "Draft" && (
              <Notice tone="error"><span className="whitespace-pre-line">{rec.remarks.split("\n").filter((l) => l.startsWith("Sent back")).pop()}</span></Notice>
            )}
          </div>
        )}

        <div className="md:flex gap-3 items-start">
          {/* LEFT: exit details */}
          <div className="w-full md:w-[420px] shrink-0 bg-[#f7f7f7] space-y-0.5">
            <Field label="Employee" required>
              {id ? (
                <ReadValue>
                  <button type="button" className="text-[#1f5f8b] underline text-left" onClick={() => router.push(`/hr-management/employee/${rec.employee_id}`)}>
                    {rec.full_name} ({rec.emp_code})
                  </button>
                </ReadValue>
              ) : (
                <SelectInput
                  value={f.employee_id}
                  onChange={(v) => setF((x) => ({ ...x, employee_id: v ? Number(v) : "" }))}
                  placeholder="Select employee"
                  options={emps.map((e) => ({ value: e.id, label: `${e.full_name} (${e.emp_code})${e.designation ? ` — ${e.designation}` : ""}` }))}
                />
              )}
            </Field>
            {rec && <Field label="Designation"><ReadValue>{[rec.designation, rec.department].filter(Boolean).join(" · ")}</ReadValue></Field>}
            {rec && <Field label="Date of joining"><ReadValue>{fmtDate(rec.date_of_joining)}</ReadValue></Field>}
            <Field label="Exit type" required>
              <SelectInput value={f.exit_type} onChange={set("exit_type")} options={EXIT_TYPES} disabled={!editHead || !canEdit} />
            </Field>
            <Field label={f.exit_type === "Resignation" ? "Resigned on" : "Notice / letter date"}>
              <TextInput type="date" value={f.resignation_date} onChange={set("resignation_date")} disabled={!editHead || !canEdit} />
            </Field>
            <Field label="Notice period (days)">
              <TextInput type="number" value={f.notice_days} onChange={set("notice_days")} disabled={!editHead || !canEdit} />
            </Field>
            <Field
              label="Last working day"
              required
              hint={served !== null ? `${served} day(s) of notice served${short > 0 ? ` — ${short} short` : ""}` : null}
            >
              <TextInput type="date" value={f.last_working_day} onChange={set("last_working_day")} disabled={!editHead || !canEdit} />
            </Field>
            <Field label="Leave balance (days)">
              <TextInput type="number" value={f.leave_balance_days} onChange={set("leave_balance_days")} disabled={!editHead || !canEdit} />
            </Field>
            <Field label="Reason">
              <TextArea value={f.reason} onChange={set("reason")} disabled={!editHead || !canEdit} placeholder="e.g. Better opportunity, relocation" />
            </Field>
            {rec && (
              <Field label="Remarks">
                <TextArea value={f.remarks} onChange={set("remarks")} disabled={!editHead || !canEdit} rows={3} />
              </Field>
            )}
            {!id && (
              <p className="text-[12px] text-gray-600 pt-2 px-1">
                On save the standard clearance checklist and the settlement (last month salary, leave encashment, gratuity, notice
                shortfall) are worked out from the employee&apos;s salary. You can change every line.
              </p>
            )}
          </div>

          <div className="hidden md:block w-px self-stretch bg-sky-300" />

          {/* RIGHT: clearance + settlement */}
          {id && (
            <div className="flex-1 min-w-0 space-y-3">
              <Section title="Clearance" bodyClass="overflow-auto" right={<span className="text-[12px] font-normal">{clearance.length - pendingClear}/{clearance.length} done</span>}>
                <table className="w-full border-collapse text-sm table-fixed min-w-[760px]">
                  <thead className="bg-[#d9d9d9]">
                    <tr>
                      <th className={th} style={{ width: 150 }}>Department</th>
                      <th className={th}>Item</th>
                      <th className={th} style={{ width: 140 }}>Status</th>
                      <th className={th} style={{ width: 200 }}>Remarks</th>
                      <th className={th} style={{ width: 130 }}>Cleared by</th>
                    </tr>
                  </thead>
                  <tbody>
                    {clearance.map((c, i) => (
                      <tr key={`${c.dept}-${c.item}`} className={c.status === "Pending" ? "" : "bg-[#f4f9f1]"}>
                        <td className="border border-[#b5b5b5] px-2 py-1">{c.dept}</td>
                        <td className="border border-[#b5b5b5] px-2 py-1">{c.item}</td>
                        <td className={td}>
                          <select value={c.status} disabled={!editClear || !canEdit} onChange={(e) => setClear(i, "status", e.target.value)} className={cell}>
                            {CLEAR_OPTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                          </select>
                        </td>
                        <td className={td}>
                          <input value={c.remarks || ""} disabled={!editClear || !canEdit} onChange={(e) => setClear(i, "remarks", e.target.value)} className={`${cell} ${c.status === "NA" && !c.remarks ? "border-red-500 bg-red-50" : ""}`} placeholder={c.status === "NA" ? "Why not applicable" : ""} />
                        </td>
                        <td className="border border-[#b5b5b5] px-2 py-1 text-[12px]">{c.by ? <>{c.by}<div className="text-gray-500">{fmtDate(c.on)}</div></> : "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Section>

              <Section
                title="Settlement"
                bodyClass="overflow-auto"
                right={editHead && canEdit && <Btn size="sm" kind="plain" loading={busy === "calc"} onClick={recalc}>Work out again</Btn>}
              >
                <table className="w-full border-collapse text-sm table-fixed min-w-[760px]">
                  <thead className="bg-[#d9d9d9]">
                    <tr>
                      <th className={th} style={{ width: 120 }}>Type</th>
                      <th className={th} style={{ width: 220 }}>Head</th>
                      <th className={th}>How it is worked out</th>
                      <th className={`${th} text-right`} style={{ width: 140 }}>Amount (₹)</th>
                      <th className={th} style={{ width: 32 }} />
                    </tr>
                  </thead>
                  <tbody>
                    {lines.length === 0 && (
                      <tr><td colSpan={5} className="border border-[#b5b5b5] px-2 py-3 text-center text-gray-500">No lines — press Work out again, or add a line.</td></tr>
                    )}
                    {lines.map((l, i) => (
                      <tr key={i}>
                        <td className={td}>
                          <select value={l.kind} disabled={!editHead || !canEdit} onChange={(e) => setLine(i, "kind", e.target.value)} className={cell}>
                            <option>Earning</option>
                            <option>Deduction</option>
                          </select>
                        </td>
                        <td className={td}><input value={l.head || ""} disabled={!editHead || !canEdit} onChange={(e) => setLine(i, "head", e.target.value)} className={cell} /></td>
                        <td className={td}><input value={l.basis || ""} disabled={!editHead || !canEdit} onChange={(e) => setLine(i, "basis", e.target.value)} className={cell} /></td>
                        <td className={td}>
                          <AmountInput value={l.amount ?? ""} disabled={!editHead || !canEdit} onChange={(e) => setLine(i, "amount", e.target.value)} className={`${cell} text-right ${l.kind === "Deduction" ? "text-red-700" : ""}`} />
                        </td>
                        <td className={`${td} text-center`}>
                          {editHead && canEdit && (
                            <button type="button" title="Remove line" onClick={() => { setDirty(true); setLines((ls) => ls.filter((_, j) => j !== i)); }} className="p-0.5 text-gray-500 hover:text-red-600">
                              <XIcon className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#f2f2f2]">
                      <td colSpan={3} className="border border-[#b5b5b5] px-2 py-1 text-right">Earnings</td>
                      <td className="border border-[#b5b5b5] px-2 py-1 text-right">{fmtMoney(totals.earn)}</td>
                      <td className="border border-[#b5b5b5]" />
                    </tr>
                    <tr className="bg-[#f2f2f2]">
                      <td colSpan={3} className="border border-[#b5b5b5] px-2 py-1 text-right">Deductions</td>
                      <td className="border border-[#b5b5b5] px-2 py-1 text-right text-red-700">- {fmtMoney(totals.ded)}</td>
                      <td className="border border-[#b5b5b5]" />
                    </tr>
                    <tr className="bg-[#e8f0df] font-semibold">
                      <td colSpan={3} className="border border-[#b5b5b5] px-2 py-1 text-right">{totals.net < 0 ? "Recoverable from employee" : "Net payable to employee"}</td>
                      <td className={`border border-[#b5b5b5] px-2 py-1 text-right ${totals.net < 0 ? "text-red-700" : ""}`}>{fmtMoney(Math.abs(totals.net))}</td>
                      <td className="border border-[#b5b5b5]" />
                    </tr>
                  </tfoot>
                </table>
                {editHead && canEdit && (
                  <div className="p-1.5 flex gap-2">
                    <Btn size="sm" kind="plain" onClick={() => { setDirty(true); setLines((ls) => [...ls, { kind: "Earning", head: "", basis: "", amount: "" }]); }}>+ Earning</Btn>
                    <Btn size="sm" kind="plain" onClick={() => { setDirty(true); setLines((ls) => [...ls, { kind: "Deduction", head: "", basis: "", amount: "" }]); }}>+ Deduction (advance, assets, TDS …)</Btn>
                  </div>
                )}
              </Section>

              {(status === "Approved" || status === "Paid") && (
                <Section title="Letters">
                  <div className="flex gap-2">
                    {["relieving", "experience"].map((t) => (
                      <Btn key={t} size="sm" kind="plain" onClick={() => router.push(`/hr-management/employee/fnf/letter/new?type=${t}&employee=${rec.employee_id}`)}>
                        + {t === "relieving" ? "Relieving" : "Experience"} letter
                      </Btn>
                    ))}
                    {(emp?.letters || []).length > 0 && <span className="text-[12px] text-gray-600 self-center">Earlier letters are on the employee record.</span>}
                  </div>
                </Section>
              )}
            </div>
          )}
        </div>

        {/* buttons */}
        {canEdit && status !== "Cancelled" && status !== "Paid" && (
          <div className="flex flex-wrap justify-end gap-3 pt-2 border-t border-[#d0d0d0]">
            {!id && <Btn kind="submit" loading={busy === "save"} onClick={create} data-shortcut="submit">Start Exit</Btn>}
            {id && editClear && <Btn kind="draft" loading={busy === "save"} onClick={() => save(false)}>Save</Btn>}
            {status === "Draft" && <Btn kind="submit" loading={busy === "submit"} onClick={() => step("submit", null, true)} disabled={pendingClear > 0} title={pendingClear ? "Clear every item first" : ""}>Send for Approval</Btn>}
            {status === "Submitted" && isApprover && (
              <>
                <Btn kind="danger" onClick={() => setDialog("sendback")}>Send Back</Btn>
                <Btn kind="approve" loading={busy === "approve"} onClick={() => step("approve")}>Approve Settlement</Btn>
              </>
            )}
            {status === "Approved" && isApprover && (
              <>
                <Btn kind="danger" onClick={() => setDialog("sendback")}>Send Back</Btn>
                <Btn kind="approve" onClick={() => setDialog("paid")}>Record Payment</Btn>
              </>
            )}
            {(status === "Draft" || status === "Submitted") && <Btn kind="plain" onClick={() => setDialog("cancel")}>Cancel Exit</Btn>}
          </div>
        )}
      </div>

      <HrDialog
        open={!!dialog}
        onClose={() => setDialog(null)}
        title={dialog === "paid" ? "Record payment" : dialog === "sendback" ? "Send back to draft" : "Cancel exit"}
        footer={
          <>
            <Btn kind="plain" onClick={() => setDialog(null)}>Close</Btn>
            <Btn
              kind={dialog === "paid" ? "approve" : "danger"}
              loading={busy === "paid" || busy === "send-back" || busy === "cancel"}
              disabled={!dlgText.trim()}
              data-shortcut="submit"
              onClick={() => (dialog === "paid"
                ? step("paid", { payment_ref: dlgText })
                : dialog === "sendback" ? step("send-back", { remarks: dlgText }) : step("cancel", { remarks: dlgText }))}
            >
              {dialog === "paid" ? "Save payment" : "Confirm"}
            </Btn>
          </>
        }
      >
        {dialog === "paid" && <p className="text-[13px]">Net payable {fmtMoney(rec?.net_payable)} to {rec?.full_name}.</p>}
        {dialog === "cancel" && <p className="text-[12px] text-gray-600">Use this when the resignation is withdrawn. The employee goes back to Active.</p>}
        <Field label={dialog === "paid" ? "UTR / cheque no" : dialog === "sendback" ? "What to correct" : "Why cancelled"} required>
          {dialog === "paid" ? <TextInput value={dlgText} onChange={setDlgText} /> : <TextArea value={dlgText} onChange={setDlgText} />}
        </Field>
      </HrDialog>
    </HeaderWrapper>
  );
}

export function ExitStatusPill({ status }) {
  return <Pill value={status} label={status === "Submitted" ? "Pending approval" : status} />;
}
