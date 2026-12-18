"use client";

// Asset Receipts — inbound assets this project still has to confirm:
//   LOAN_IN    assets lent to us (Inter-Project Loan GIN approved at the lender)
//   RETURN_IN  our assets coming back (Loan Return approved at the borrower)
// Confirm what arrived; on a loan, anything short needs a remark and the
// lender resolves it on the loan page. Item loan lines (stock items) also say
// which store location they go into — that is where the stock is added.

import QtyInput from "@/components/common/QtyInput";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import PageHeader from "@/components/layout/PageHeader";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { getPageActions } from "@/components/common/PageActionButtons";
import { getPageAccess } from "@/helper/getPageAccess";
import { apiRequest } from "@/lib/apiClient";
import { todayIST } from "@/lib/planning";
import { AM, AM_PATHS, Btn, inputBase, qty, tdCls, thCls, useProjectCode } from "@/lib/assetMgmt";

export default function Page() {
  const router = useRouter();
  const access = getPageAccess({ pageCode: "am_asset_receipt", pageType: "LIST" });
  const projectCode = useProjectCode();
  const [docs, setDocs] = useState([]);
  const [entry, setEntry] = useState({});     // `${kind}-${docId}-${lineId}` → {got, short, remark}
  const [dates, setDates] = useState({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = () =>
    apiRequest({ url: `${AM.RECEIPTS_PENDING}?projectCode=${projectCode}` })
      .then((r) => setDocs(r.data || []))
      .catch((e) => toast.error(e.message || "Failed to load pending receipts"))
      .finally(() => setLoading(false));

  useEffect(() => { if (projectCode && access.allowed) load(); }, [projectCode]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!access.allowed) return <PageNotAvailable />;

  const k = (d, l) => `${d.kind}-${d.docId}-${l.lineId}`;
  const val = (d, l) => entry[k(d, l)] ||
    { got: String(l.qtyPending), short: "", remark: "", loc: d.kind === "RETURN_IN" ? (l.stockLocation || "") : "" };
  const set = (d, l, f, v) => setEntry((m) => ({ ...m, [k(d, l)]: { ...val(d, l), [f]: v } }));
  const allIn = (d) => setEntry((m) => ({
    ...m, ...Object.fromEntries(d.lines.map((l) => [k(d, l), { ...val(d, l), got: String(l.qtyPending), short: "" }])),
  }));

  const confirm = async (d) => {
    const lines = d.lines.map((l) => {
      const e = val(d, l);
      return { lineId: l.lineId, qtyReceived: Number(e.got) || 0, qtyShort: Number(e.short) || 0, remark: e.remark,
               ...(l.isItem ? { stockLocation: (e.loc || "").trim() || null } : {}) };
    }).filter((x) => x.qtyReceived > 0 || x.qtyShort > 0);
    if (!lines.length) return toast.error("Enter what arrived");
    const over = d.lines.find((l) => {
      const e = val(d, l);
      return (Number(e.got) || 0) + (Number(e.short) || 0) > l.qtyPending;
    });
    if (over) return toast.error(`${over.assetCode || over.itemCode}: more than the ${qty(over.qtyPending)} sent`);
    const noRemark = lines.find((x) => x.qtyShort > 0 && !x.remark);
    if (noRemark) return toast.error("Say what is short (remark)");
    if (!window.confirm(`Confirm receipt of ${d.docNo}${d.loanNo ? ` (loan ${d.loanNo})` : ""}?`)) return;
    setBusy(true);
    try {
      const r = await apiRequest({
        url: AM.RECEIPTS, method: "POST",
        data: {
          kind: d.kind, projectCode, receiptDate: dates[d.kind + d.docId] || todayIST(), lines,
          ...(d.kind === "LOAN_IN" ? { loanId: d.loanId } : { returnId: d.returnId }),
        },
      });
      toast.success(`${r.data?.receiptNo || "Receipt"} saved · loan ${String(r.data?.loanStatus || "").toLowerCase().replace(/_/g, " ")}`);
      setEntry({});
      await load();
    } catch (e) {
      toast.error(e.message || "Could not confirm");
    } finally {
      setBusy(false);
    }
  };

  return (
    <HeaderWrapper header={<PageHeader actions={getPageActions({ router })} />}>
      <div className="space-y-3 p-3">
        <p className="text-[12px] text-gray-500">
          Assets and items sent to <b>{projectCode}</b> that are still in transit. Confirm what physically arrived — until then it
          is not counted at this site.
        </p>
        {loading ? (
          <div className="flex h-[240px] items-center justify-center"><EdoxMark size={32} /></div>
        ) : docs.length === 0 ? (
          <div className="rounded border border-gray-200 bg-white p-6 text-center text-[13px] text-gray-500">
            Nothing waiting for confirmation.
          </div>
        ) : (
          docs.map((d) => {
            const isLoan = d.kind === "LOAN_IN";
            return (
              <div key={d.kind + d.docId} className="rounded border border-gray-200 bg-white">
                <div className="flex flex-wrap items-center gap-3 border-b bg-[#f8fafc] px-3 py-2 text-[13px]">
                  <span className={`rounded px-2 py-0.5 text-[11px] font-semibold ${isLoan ? "bg-blue-100 text-blue-800" : "bg-green-100 text-green-800"}`}>
                    {isLoan ? "Borrowed — coming in" : "Our assets — coming back"}
                  </span>
                  <b>{isLoan ? d.docNo : <Link className="text-blue-700 hover:underline" href={`${AM_PATHS.RETURNS}/${d.returnId}`}>{d.docNo}</Link>}</b>
                  <span>from <b>{d.fromProject}</b></span>
                  <span className="text-gray-600">
                    Loan <Link className="text-blue-700 hover:underline" href={`${AM_PATHS.LOANS}/${d.loanId}`}>{d.loanNo}</Link>
                  </span>
                  <span className="text-gray-600">sent {d.date}</span>
                  {d.expectedReturnDate && <span className="text-gray-600">due back {d.expectedReturnDate}</span>}
                  <span className="ml-auto flex items-center gap-2">
                    <label className="text-gray-600">Received on</label>
                    <input type="date" className={inputBase} value={dates[d.kind + d.docId] || todayIST()}
                      onChange={(e) => setDates((m) => ({ ...m, [d.kind + d.docId]: e.target.value }))} />
                  </span>
                </div>
                <table className="w-full border-collapse">
                  <thead>
                    <tr>
                      <th className={thCls}>Asset / Item</th>
                      <th className={thCls}>Batch / Unit · Store location</th>
                      <th className={`${thCls} text-right`}>Sent</th>
                      <th className={`${thCls} w-[110px] text-right`}>Received</th>
                      {isLoan && <th className={`${thCls} w-[100px] text-right`}>Short</th>}
                      {isLoan && <th className={thCls}>Remark (if short)</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {d.lines.map((l) => {
                      const e = val(d, l);
                      return (
                        <tr key={l.lineId}>
                          <td className={tdCls}><b>{l.assetCode || l.itemCode}</b>{" "}
                            <span className="text-gray-600">{l.assetName || l.itemName}</span>
                            {l.isItem && <span className="ml-1 rounded bg-amber-100 px-1 text-[11px] text-amber-800">item{l.unit ? ` · ${l.unit}` : ""}</span>}
                            {l.damaged && <span className="ml-1 rounded bg-red-100 px-1 text-[11px] text-red-700">damaged</span>}
                            {l.mode === "EQUIVALENT" && <span className="ml-1 rounded bg-indigo-100 px-1 text-[11px] text-indigo-700">equivalent</span>}
                          </td>
                          <td className={tdCls}>
                            {l.isItem ? (
                              <>
                                <input className={`${inputBase} w-full`} value={e.loc} maxLength={150}
                                  list={`loc-${d.kind}-${d.docId}-${l.lineId}`} placeholder="Store location (blank = none)"
                                  onChange={(ev) => set(d, l, "loc", ev.target.value)} aria-label="Store location" />
                                <datalist id={`loc-${d.kind}-${d.docId}-${l.lineId}`}>
                                  {(l.locations || []).filter((x) => x.location).map((x) => (
                                    <option key={x.location} value={x.location}>{`${x.location} (has ${qty(x.qty)})`}</option>
                                  ))}
                                  {l.stockLocation && <option value={l.stockLocation} />}
                                </datalist>
                              </>
                            ) : l.unitTag ? `${l.unitTag}${l.serialNo ? ` · ${l.serialNo}` : ""}` : l.batchNo}
                          </td>
                          <td className={`${tdCls} text-right`}>{qty(l.qtyPending)}</td>
                          <td className={tdCls}>
                            <QtyInput min="0" className={`${inputBase} w-full text-right`}
                              value={e.got} onChange={(ev) => set(d, l, "got", ev.target.value)} aria-label="Received" />
                          </td>
                          {isLoan && (
                            <td className={tdCls}>
                              <QtyInput min="0" className={`${inputBase} w-full text-right`}
                                value={e.short} onChange={(ev) => set(d, l, "short", ev.target.value)} aria-label="Short" />
                            </td>
                          )}
                          {isLoan && (
                            <td className={tdCls}>
                              <input className={`${inputBase} w-full`} value={e.remark} maxLength={500}
                                onChange={(ev) => set(d, l, "remark", ev.target.value)} aria-label="Remark" />
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {access.canAdd && (
                  <div className="flex justify-end gap-2 p-2">
                    <Btn kind="ghost" onClick={() => allIn(d)} disabled={busy}>All received</Btn>
                    <Btn onClick={() => confirm(d)} disabled={busy}>Confirm receipt</Btn>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </HeaderWrapper>
  );
}
