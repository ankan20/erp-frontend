"use client";

// One inter-project loan: lines with their counters, the Loan Ledger (every
// movement, running outstanding), receipts, returns and incidents.
// Lender resolves disputed (short) quantity here; the borrower raises
// returns / incidents from here.

import QtyInput from "@/components/common/QtyInput";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";

import PageHeader from "@/components/layout/PageHeader";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { getPageActions } from "@/components/common/PageActionButtons";
import { getPageAccess } from "@/helper/getPageAccess";
import { apiRequest } from "@/lib/apiClient";
import {
  AM, AM_PATHS, Btn, LOAN_STATUS_STYLE, Pill, STATUS_STYLE, inputBase, loanQty, loanStatusText, qty, tdCls, thCls,
  useProjectCode,
} from "@/lib/assetMgmt";

const TABS = ["Lines", "Loan Ledger", "Receipts", "Returns", "Incidents"];

const Table = ({ head, children, empty }) => (
  <div className="overflow-auto rounded border border-gray-200 bg-white">
    <table className="w-full border-collapse">
      <thead><tr>{head.map((h) => <th key={h} className={thCls}>{h}</th>)}</tr></thead>
      <tbody>{children}</tbody>
    </table>
    {empty && <div className="p-4 text-center text-[13px] text-gray-500">{empty}</div>}
  </div>
);

export default function Page() {
  const { loanId } = useParams();
  const router = useRouter();
  const access = getPageAccess({ pageCode: "am_asset_receipt", pageType: "LIST" });
  const returns = getPageAccess({ pageCode: "am_loan_return", pageType: "LIST" });
  const incidents = getPageAccess({ pageCode: "am_loan_incident", pageType: "LIST" });
  const projectCode = useProjectCode();
  const actions = getPageActions({ router });
  const [loan, setLoan] = useState(null);
  const [ledger, setLedger] = useState([]);
  const [tab, setTab] = useState("Lines");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [resolve, setResolve] = useState({});   // lineId → {action, qty, remark}

  const load = async () => {
    try {
      const [l, g] = await Promise.all([
        apiRequest({ url: `${AM.LOANS}/${loanId}` }),
        apiRequest({ url: AM.LOAN_LEDGER(loanId) }),
      ]);
      setLoan(l.data);
      setLedger(g.data?.rows || []);
    } catch (e) {
      toast.error(e.message || "Failed to load the loan");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { if (access.allowed) load(); }, [loanId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!access.allowed) return <PageNotAvailable />;
  if (loading) return <div className="flex h-[300px] items-center justify-center"><EdoxMark size={32} /></div>;
  if (!loan) return null;

  const isLender = projectCode === loan.lenderProjectCode;
  const isBorrower = projectCode === loan.borrowerProjectCode;
  const live = !["SETTLED", "CANCELLED"].includes(loan.status);
  const disputed = loan.lines.filter((l) => l.disputed > 0);
  const toConfirm = loan.lines.some((l) => l.inTransit - l.disputed > 0);

  const doResolve = async (line) => {
    const r = resolve[line.id] || {};
    if (!r.action) return toast.error("Choose what happened");
    if (!r.remark) return toast.error("Remark required");
    setBusy(true);
    try {
      await apiRequest({ url: AM.LOAN_RESOLVE(loan.id), method: "POST",
        data: { loanLineId: line.id, qty: Number(r.qty || line.disputed), action: r.action, remark: r.remark } });
      toast.success("Dispute resolved");
      setResolve((m) => ({ ...m, [line.id]: {} }));
      await load();
    } catch (e) {
      toast.error(e.message || "Could not resolve");
    } finally {
      setBusy(false);
    }
  };

  const reverseReceipt = async (rc) => {
    const remark = window.prompt(`Reverse ${rc.receiptNo}? Give the reason:`);
    if (!remark) return;
    setBusy(true);
    try {
      await apiRequest({ url: AM.RECEIPT_REVERSE(rc.id), method: "POST", data: { remark, projectCode } });
      toast.success("Receipt reversed");
      await load();
    } catch (e) {
      toast.error(e.message || "Could not reverse");
    } finally {
      setBusy(false);
    }
  };

  const setR = (id, k, v) => setResolve((m) => ({ ...m, [id]: { ...(m[id] || {}), [k]: v } }));

  return (
    <HeaderWrapper header={<PageHeader actions={actions} />}>
      <div className="space-y-3 p-3">
        <div className="grid gap-3 rounded border border-gray-200 bg-white p-3 text-[13px] md:grid-cols-4">
          <div>
            <div className="text-[11px] font-semibold uppercase text-gray-500">Loan</div>
            <div className="text-[16px] font-bold">{loan.loanNo}</div>
            <Pill text={loanStatusText(loan.status)} cls={LOAN_STATUS_STYLE[loan.status]} />
            {loan.overdue && <span className="ml-2 font-semibold text-red-600">Overdue</span>}
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase text-gray-500">Lender → Borrower</div>
            <div className="font-semibold">{loan.lenderProjectCode} → {loan.borrowerProjectCode}</div>
            <div className="text-gray-600">
              GIN{" "}
              <Link className="text-blue-700 hover:underline" href={`/resource-management/material/gin/${loan.ginId}`}>{loan.ginNo}</Link>
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase text-gray-500">Dates</div>
            <div>Issued {loan.issueDate}</div>
            <div>Due {loan.expectedReturnDate || "— (open-ended)"}</div>
          </div>
          <div className="grid grid-cols-2 gap-x-3">
            <span className="text-gray-500">Issued</span><b className="text-right">{loanQty(loan, "issued")}</b>
            <span className="text-gray-500">In transit</span><span className="text-right">{loanQty(loan, "inTransit")}</span>
            <span className="text-gray-500">Returned</span><span className="text-right">{loanQty(loan, "returned")}</span>
            <span className="text-gray-500">Written off</span><span className="text-right">{loanQty(loan, "lost")}</span>
            <span className="text-gray-500">Outstanding</span><b className="text-right">{loanQty(loan, "outstanding")}</b>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {isBorrower && toConfirm && <Btn onClick={() => router.push(AM_PATHS.RECEIPTS)}>Confirm receipt</Btn>}
          {isBorrower && live && returns.canAdd && loan.outstanding > 0 && (
            <Btn kind="ghost" onClick={() => router.push(`${AM_PATHS.RETURNS}/new?loanId=${loan.id}`)}>+ Loan Return</Btn>
          )}
          {isBorrower && live && incidents.canAdd && loan.outstanding > 0 && (
            <Btn kind="ghost" onClick={() => router.push(`${AM_PATHS.INCIDENTS}/new?loanId=${loan.id}`)}>Report damage / loss</Btn>
          )}
        </div>

        {isLender && disputed.length > 0 && (
          <div className="space-y-2 rounded border border-amber-200 bg-amber-50 p-3">
            <div className="text-[13px] font-semibold text-amber-900">
              {loan.borrowerProjectCode} reported quantity short on receipt — say what happened:
            </div>
            {disputed.map((l) => (
              <div key={l.id} className="flex flex-wrap items-center gap-2 text-[13px]">
                <span className="min-w-[220px]">{l.isItem ? `${l.itemCode} ${l.itemName || ""}` : `${l.assetCode} ${l.unitTag || l.batchNo}`} · <b>{qty(l.disputed)}</b> short</span>
                <select className={inputBase} value={resolve[l.id]?.action || ""} aria-label="Resolution"
                  onChange={(e) => setR(l.id, "action", e.target.value)}>
                  <option value="">Choose…</option>
                  <option value="BACK_TO_STOCK">Never left / back with us</option>
                  <option value="RECEIVED">Borrower has it after all</option>
                  <option value="LOST">Lost in transit</option>
                </select>
                {!l.unitId && (
                  <QtyInput min="0" className={`${inputBase} w-[80px] text-right`} placeholder={String(l.disputed)}
                    value={resolve[l.id]?.qty || ""} onChange={(e) => setR(l.id, "qty", e.target.value)} aria-label="Quantity" />
                )}
                <input className={`${inputBase} min-w-[240px]`} placeholder="Remark" value={resolve[l.id]?.remark || ""}
                  onChange={(e) => setR(l.id, "remark", e.target.value)} aria-label="Remark" />
                <Btn onClick={() => doResolve(l)} disabled={busy}>Save</Btn>
              </div>
            ))}
          </div>
        )}

        <div className="flex gap-1 border-b border-gray-200">
          {TABS.map((t) => (
            <button key={t} type="button" onClick={() => setTab(t)}
              className={`-mb-px border-b-2 px-3 py-1.5 text-[13px] font-semibold ${
                tab === t ? "border-[#1e40af] text-[#1e40af]" : "border-transparent text-gray-600 hover:text-gray-900"}`}>
              {t}
              {t === "Receipts" && loan.receipts.length ? ` (${loan.receipts.length})` : ""}
              {t === "Returns" && loan.returns.length ? ` (${loan.returns.length})` : ""}
              {t === "Incidents" && loan.incidents.length ? ` (${loan.incidents.length})` : ""}
            </button>
          ))}
        </div>

        {tab === "Lines" && (
          <Table head={["Asset / Item", "Batch / Unit · Location", "Issued", "In transit", "Short", "Received", "Returned", "Written off",
            "Outstanding", "Being returned", "Earmarked"]}>
            {loan.lines.map((l) => (
              <tr key={l.id}>
                <td className={tdCls}><b>{l.assetCode || l.itemCode}</b> <span className="text-gray-600">{l.assetName || l.itemName}</span>
                  {l.isItem && (
                    <span className="ml-1 rounded bg-amber-100 px-1 text-[11px] text-amber-800">
                      item{l.unit ? ` · ${l.unit}` : ""} · @ {Number(l.rate || 0).toLocaleString("en-IN")}
                    </span>
                  )}
                </td>
                <td className={tdCls}>
                  {l.isItem
                    ? <span className="text-[12px] text-gray-600">from {l.stockLocation || "stock"} · repaid in kind</span>
                    : l.unitId
                    ? <Link className="text-blue-700 hover:underline" href={`${AM_PATHS.UNIT}/${l.unitId}`}>{l.unitTag}</Link>
                    : <Link className="text-blue-700 hover:underline" href={`${AM_PATHS.BATCH}/${l.batchId}`}>{l.batchNo}</Link>}
                </td>
                {[l.issued, l.inTransit, l.disputed, l.received, l.returned, l.lost].map((v, i) => (
                  <td key={i} className={`${tdCls} text-right`}>{v ? qty(v) : "—"}</td>
                ))}
                <td className={`${tdCls} text-right font-semibold`}>{qty(l.outstanding)}</td>
                <td className={`${tdCls} text-right`}>{l.returnInFlight ? qty(l.returnInFlight) : "—"}</td>
                <td className={`${tdCls} text-right`}>{l.earmarked ? qty(l.earmarked) : "—"}</td>
              </tr>
            ))}
          </Table>
        )}

        {tab === "Loan Ledger" && (
          <Table head={["Date", "Movement", "Asset", "Qty", "From", "To", "Document", "Outstanding", "By"]}
            empty={ledger.length ? null : "No movements yet."}>
            {ledger.map((r) => (
              <tr key={r.id} className={r.isReversal || r.isReversed ? "text-gray-400" : ""}>
                <td className={`${tdCls} whitespace-nowrap`}>{r.date}</td>
                <td className={tdCls}>{r.label}{r.remarks ? <div className="text-[11px] text-gray-500">{r.remarks}</div> : null}</td>
                <td className={tdCls}>{r.itemCode ? `${r.itemCode} (item)` : `${r.assetCode} · ${r.unitTag || r.batchNo}`}</td>
                <td className={`${tdCls} text-right`}>{qty(r.qty)}</td>
                <td className={`${tdCls} text-[12px]`}>{r.from || "—"}</td>
                <td className={`${tdCls} text-[12px]`}>{r.to || "—"}</td>
                <td className={`${tdCls} whitespace-nowrap`}>{r.refNo}</td>
                <td className={`${tdCls} text-right font-semibold`}>{qty(r.outstanding)}</td>
                <td className={tdCls}>{r.by}</td>
              </tr>
            ))}
          </Table>
        )}

        {tab === "Receipts" && (
          <Table head={["Receipt", "Kind", "Project", "Date", "Received", "Short", "By", ""]}
            empty={loan.receipts.length ? null : "Nothing confirmed yet."}>
            {loan.receipts.map((rc) => (
              <tr key={rc.id} className={rc.isReversed ? "text-gray-400 line-through" : ""}>
                <td className={tdCls}>{rc.receiptNo}</td>
                <td className={tdCls}>{{ LOAN_IN: "Loan received", RETURN_IN: "Return received", DISPUTE: "Dispute resolved" }[rc.kind] || rc.kind}</td>
                <td className={tdCls}>{rc.projectCode}</td>
                <td className={tdCls}>{rc.receiptDate}</td>
                <td className={`${tdCls} text-right`}>{qty(rc.lines.reduce((s, x) => s + x.qtyReceived, 0))}</td>
                <td className={`${tdCls} text-right`}>{qty(rc.lines.reduce((s, x) => s + x.qtyShort, 0))}</td>
                <td className={tdCls}>{rc.confirmedBy}</td>
                <td className={tdCls}>
                  {!rc.isReversed && rc.projectCode === projectCode && access.canAdd && (
                    <button type="button" className="text-[12px] text-red-700 hover:underline" disabled={busy}
                      onClick={() => reverseReceipt(rc)}>Reverse</button>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        )}

        {tab === "Returns" && (
          <Table head={["Return", "Date", "Qty", "Received by lender", "Status"]}
            empty={loan.returns.length ? null : "No returns yet."}>
            {loan.returns.map((r) => (
              <tr key={r.id} className="cursor-pointer hover:bg-gray-50" onClick={() => router.push(`${AM_PATHS.RETURNS}/${r.id}`)}>
                <td className={`${tdCls} text-blue-700`}>{r.returnNo}</td>
                <td className={tdCls}>{r.returnDate}</td>
                <td className={`${tdCls} text-right`}>{qty(r.totalQty)}</td>
                <td className={`${tdCls} text-right`}>{qty(r.receivedQty)}</td>
                <td className={tdCls}><Pill text={r.workflowStatus} cls={STATUS_STYLE(r.workflowStatus)} /></td>
              </tr>
            ))}
          </Table>
        )}

        {tab === "Incidents" && (
          <Table head={["Incident", "Date", "Asset", "What", "Qty", "Status"]}
            empty={loan.incidents.length ? null : "No incidents."}>
            {loan.incidents.map((x) => (
              <tr key={x.id} className="cursor-pointer hover:bg-gray-50" onClick={() => router.push(`${AM_PATHS.INCIDENTS}/${x.id}`)}>
                <td className={`${tdCls} text-blue-700`}>{x.incidentNo}</td>
                <td className={tdCls}>{x.incidentDate}</td>
                <td className={tdCls}>{x.assetCode} · {x.unitTag || x.batchNo}</td>
                <td className={tdCls}>{x.kind === "DAMAGED" ? "Damaged" : x.resolution === "WRITE_OFF" ? "Lost — write off" : "Lost — will replace"}</td>
                <td className={`${tdCls} text-right`}>{qty(x.qty)}</td>
                <td className={tdCls}><Pill text={x.workflowStatus} cls={STATUS_STYLE(x.workflowStatus)} /></td>
              </tr>
            ))}
          </Table>
        )}
      </div>
    </HeaderWrapper>
  );
}
