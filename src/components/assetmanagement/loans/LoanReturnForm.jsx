"use client";

// Loan Return (borrower → lender). Draft → Submit → borrower's approval path
// (am_loan_return). Each line returns part of a loan line either
//   ORIGINAL   — the very batch / tag that was borrowed (optionally damaged), or
//   EQUIVALENT — the same Asset Code from the borrower's own stock: an earmark
//                made from its GRN, or any own free batch / tag.
//   ITEM       — an item loan line (stock item): the same item from our stock at a
//                store location, any lot, in parts (stock leaves us on approval).
// On final approval the goods go in transit to the lender, who confirms them
// under Asset Receipts.

import DateField from "@/components/common/DateField";
import QtyInput from "@/components/common/QtyInput";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { apiRequest } from "@/lib/apiClient";
import { todayIST } from "@/lib/planning";
import {
  AM, AM_PATHS, Btn, LOAN_STATUS_STYLE, Pill, STATUS_STYLE, inputCls, loanStatusText, num, qty, tdCls, thCls,
  useProjectCode,
} from "@/lib/assetMgmt";

const API = AM.LOAN_RETURN;
const key = () => Math.random().toString(36).slice(2);

export default function LoanReturnForm({ id, mode, canEdit, onChanged }) {
  const router = useRouter();
  const projectCode = useProjectCode();
  const [doc, setDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(!id);
  const [loanId, setLoanId] = useState("");
  const [loans, setLoans] = useState([]);          // borrowed loans with something to return (new only)
  const [sugg, setSugg] = useState([]);            // returnable loan lines
  const [own, setOwn] = useState({});              // assetCode → available batches at this project
  const [returnDate, setReturnDate] = useState(todayIST());
  const [remarks, setRemarks] = useState("");
  const [lines, setLines] = useState([]);

  const status = doc?.workflowStatus || "Draft";
  const editable = canEdit && (!doc || ["Draft", "Reback"].includes(status));
  const disabled = !editable || !editing || busy;
  const byLine = useMemo(() => Object.fromEntries(sugg.map((s) => [s.loanLineId, s])), [sugg]);

  const loadSuggest = async (lid) => {
    if (!lid) { setSugg([]); return []; }
    try {
      const r = await apiRequest({ url: `${API.SUGGEST}?loanId=${lid}` });
      setSugg(r.data || []);
      return r.data || [];
    } catch (e) {
      toast.error(e.message || "Could not load the loan");
      return [];
    }
  };

  const loadOwn = async (code) => {
    if (!code || own[code] || !projectCode) return;
    try {
      const r = await apiRequest({ url: `${AM.AVAILABLE}?projectCode=${projectCode}&assetCode=${encodeURIComponent(code)}` });
      setOwn((m) => ({ ...m, [code]: r.data?.batches || [] }));
    } catch { /* picker just stays empty */ }
  };

  const load = async () => {
    setLoading(true);
    try {
      if (!id) {
        const pre = new URLSearchParams(window.location.search).get("loanId") || "";
        const r = await apiRequest({ url: `${AM.LOANS}?projectCode=${projectCode}&role=borrower` });
        setLoans((r.data || []).filter((l) => l.outstanding > 0 && ["OPEN", "PARTIALLY_RETURNED"].includes(l.status)));
        if (pre) await pickLoan(pre);
        return;
      }
      const r = await apiRequest({ url: `${API.GET_BY_ID}${id}` });
      const d = r.data;
      setDoc(d);
      setLoanId(String(d.loanId));
      setReturnDate(d.returnDate || "");
      setRemarks(d.remarks || "");
      setLines((d.lines || []).map((l) => ({
        key: key(), loanLineId: l.loanLineId, mode: l.mode, qty: String(l.qty), damaged: l.damaged,
        earmarkId: l.earmarkId ? String(l.earmarkId) : "", batchId: l.batchId ? String(l.batchId) : "",
        unitId: l.unitId ? String(l.unitId) : "", remarks: l.remarks || "", view: l,
        stockLocation: l.stockLocation || "",
      })));
      if (["Draft", "Reback"].includes(d.workflowStatus)) await loadSuggest(d.loanId);
      else setSugg([]);
      setEditing(false);
    } catch (e) {
      toast.error(e.message || "Failed to load");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { if (projectCode) load(); }, [id, projectCode]); // eslint-disable-line react-hooks/exhaustive-deps

  async function pickLoan(lid) {
    setLoanId(String(lid || ""));
    const s = await loadSuggest(lid);
    // default: everything still with us goes back as the original
    setLines(s.map((x) => {
      if (x.isItem) {
        // item loan: from the location holding the most of it here
        const best = [...(x.locations || [])].sort((a, b) => b.qty - a.qty)[0];
        return { key: key(), loanLineId: x.loanLineId, mode: "ITEM", damaged: false, earmarkId: "", batchId: "",
          unitId: "", stockLocation: best?.location || "", remarks: "",
          qty: String(Math.min(x.returnable, best?.qty || 0) || "") };
      }
      return {
        key: key(), loanLineId: x.loanLineId, mode: "ORIGINAL", damaged: false, earmarkId: "", batchId: "", unitId: "",
        qty: x.unitId ? "1" : String(Math.min(x.returnable, x.heldAvailable + x.heldDamaged) || ""), remarks: "",
      };
    }));
  }

  const set = (i, patch) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const setMode = (i, m) => {
    const l = lines[i];
    set(i, { mode: m, earmarkId: "", batchId: "", unitId: "", damaged: false });
    if (m === "EQUIVALENT") loadOwn(byLine[l.loanLineId]?.assetCode);
  };

  const problem = (l) => {
    const s = byLine[l.loanLineId];
    if (!s) return "";
    const q = num(l.qty);
    if (!q || q <= 0) return "quantity";
    const sameLine = lines.filter((x) => x.loanLineId === l.loanLineId).reduce((a, x) => a + (num(x.qty) || 0), 0);
    if (sameLine > s.returnable) return `only ${qty(s.returnable)} left to return on this line`;
    if (l.mode === "ITEM") {
      const here = (s.locations || []).find((x) => (x.location || "") === (l.stockLocation || ""))?.qty || 0;
      if (q > here) return `only ${qty(here)} in stock at ${l.stockLocation || "no location"}`;
    }
    if (l.mode === "EQUIVALENT") {
      if (!l.earmarkId && !l.batchId) return "pick an earmark or own batch";
      if (s.trackingMode === "INDIVIDUAL" && !l.earmarkId && !l.unitId) return "pick the tag";
    }
    return "";
  };

  const payload = () => ({
    projectCode, loanId: Number(loanId), returnDate, remarks,
    lines: lines.filter((l) => num(l.qty) > 0).map((l) => ({
      loanLineId: l.loanLineId, mode: l.mode, qty: num(l.qty), remarks: l.remarks,
      ...(l.mode === "ITEM"
        ? { stockLocation: l.stockLocation || null }
        : l.mode === "ORIGINAL"
        ? { damaged: !!l.damaged }
        : l.earmarkId
          ? { earmarkId: Number(l.earmarkId) }
          : { batchId: Number(l.batchId), unitId: l.unitId ? Number(l.unitId) : null }),
    })),
  });

  const run = async (fn, ok) => {
    setBusy(true);
    try {
      const r = await fn();
      toast.success(r?.message || ok);
      return r;
    } catch (e) {
      toast.error(e.message || "Something went wrong");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!loanId) return toast.error("Pick the loan");
    const p = payload();
    if (!p.lines.length) return toast.error("Enter what goes back");
    const bad = lines.filter((l) => num(l.qty) > 0).map((l, i) => [i, problem(l)]).find(([, pr]) => pr);
    if (bad) return toast.error(`Line ${bad[0] + 1}: ${bad[1]}`);
    if (!id) {
      const r = await run(() => apiRequest({ url: API.CREATE, method: "POST", data: p }), "Saved as Draft");
      if (r?.data?.id) router.replace(`${AM_PATHS.RETURNS}/${r.data.id}`);
      return;
    }
    const r = await run(() => apiRequest({ url: `${API.UPDATE}${id}`, method: "PUT", data: p }), "Saved");
    if (r) load();
  };

  const submit = async () => {
    if (!window.confirm("Submit for approval? On final approval the assets go in transit back to the lender.")) return;
    const r = await run(() => apiRequest({ url: `${API.SUBMIT}${id}`, method: "POST" }), "Submitted");
    if (r) { load(); onChanged?.(); }
  };

  const remove = async () => {
    if (!window.confirm("Cancel this Draft? Earmarks it holds are released.")) return;
    const r = await run(() => apiRequest({ url: `${API.DELETE}${id}`, method: "DELETE" }), "Cancelled");
    if (r) router.replace(AM_PATHS.RETURNS);
  };

  const releaseEarmark = async (l) => {
    const remark = window.prompt("Release this earmark and use the stock elsewhere? Give the reason:");
    if (!remark) return;
    const r = await run(() => apiRequest({ url: API.EARMARKS(id), method: "POST",
      data: { earmarkId: Number(l.earmarkId), remark } }), "Earmark released");
    if (r) load();
  };

  if (loading) return <div className="flex h-[300px] items-center justify-center"><EdoxMark size={32} /></div>;

  const loan = doc ? { loanNo: doc.loanNo, status: doc.loanStatus, lenderProjectCode: doc.lenderProjectCode }
    : loans.find((l) => String(l.id) === String(loanId));

  return (
    <div className="space-y-3 p-3">
      <div className="grid gap-3 rounded border border-gray-200 bg-white p-3 md:grid-cols-[260px_1fr_auto]">
        <div className="space-y-2">
          <label className="block text-[11px] font-semibold uppercase text-gray-500">Loan</label>
          {id ? (
            <Link className="text-[13px] font-semibold text-blue-700 hover:underline" href={`${AM_PATHS.LOANS}/${doc.loanId}`}>
              {doc.loanNo}
            </Link>
          ) : (
            <select className={inputCls} value={loanId} disabled={disabled} aria-label="Loan"
              onChange={(e) => pickLoan(e.target.value)}>
              <option value="">Pick a borrowed loan…</option>
              {loans.map((l) => (
                <option key={l.id} value={l.id}>{l.loanNo} · from {l.lenderProjectCode} · {qty(l.outstanding)} out · {l.assets}</option>
              ))}
            </select>
          )}
          {loan && (
            <div className="text-[12px] text-gray-600">
              Back to <b>{loan.lenderProjectCode}</b>{" "}
              {loan.status && <Pill text={loanStatusText(loan.status)} cls={LOAN_STATUS_STYLE[loan.status]} />}
            </div>
          )}
          <label className="block text-[11px] font-semibold uppercase text-gray-500">Return Date</label>
          <DateField className={inputCls} value={returnDate} disabled={disabled} onChange={(e) => setReturnDate(e.target.value)} />
        </div>
        <div className="space-y-2">
          <label className="block text-[11px] font-semibold uppercase text-gray-500">Remarks</label>
          <textarea className={`${inputCls} h-[78px] py-1`} value={remarks} disabled={disabled} maxLength={1000}
            onChange={(e) => setRemarks(e.target.value)} />
          {doc?.sourceGrnId && (
            <div className="text-[12px] text-indigo-700">Made from an earmark on the borrower&apos;s GRN (equivalent return).</div>
          )}
        </div>
        <div className="min-w-[220px] space-y-1 text-[13px]">
          <div><span className="text-gray-500">Return No:</span> <b>{doc?.returnNo || "[Auto]"}</b></div>
          <div><span className="text-gray-500">Status:</span> <Pill text={status} cls={STATUS_STYLE(status)} /></div>
          <div><span className="text-gray-500">Qty:</span> {qty(lines.reduce((s, l) => s + (num(l.qty) || 0), 0))}</div>
          {doc?.receivedQty > 0 && <div><span className="text-gray-500">Received by lender:</span> {qty(doc.receivedQty)}</div>}
        </div>
      </div>

      <div className="overflow-auto rounded border border-gray-200 bg-white">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className={`${thCls} w-[36px]`}>#</th>
              <th className={`${thCls} min-w-[220px]`}>Borrowed</th>
              <th className={`${thCls} w-[150px]`}>Return as</th>
              <th className={`${thCls} min-w-[240px]`}>What goes back</th>
              <th className={`${thCls} w-[100px] text-right`}>Qty</th>
              <th className={`${thCls} min-w-[140px]`}>Remarks</th>
              {status === "Approved" && <th className={`${thCls} w-[90px] text-right`}>Received</th>}
              {!disabled && <th className={`${thCls} w-[40px]`} />}
            </tr>
          </thead>
          <tbody>
            {lines.length === 0 && (
              <tr><td colSpan={8} className={`${tdCls} py-4 text-center text-gray-500`}>
                {loanId ? "Nothing left to return on this loan." : "Pick the loan first."}
              </td></tr>
            )}
            {lines.map((l, i) => {
              const s = byLine[l.loanLineId];
              const v = l.view;
              const ownB = own[s?.assetCode] || [];
              const pr = disabled ? "" : problem(l);
              return (
                <tr key={l.key} className="align-top">
                  <td className={`${tdCls} text-gray-500`}>{i + 1}</td>
                  <td className={tdCls}>
                    <div className="font-semibold">
                      {s?.assetCode || v?.assetCode || s?.itemCode || v?.itemCode}
                      {l.mode === "ITEM" && <span className="ml-1 rounded bg-amber-100 px-1 text-[11px] font-normal text-amber-800">item{s?.unit ? ` · ${s.unit}` : ""}</span>}
                    </div>
                    <div className="text-[12px] text-gray-600">{s?.assetName || v?.assetName || s?.itemName || v?.itemName}</div>
                    {l.mode === "ITEM" ? (
                      <div className="text-[11px] text-gray-500">
                        {s && <>returnable {qty(s.returnable)} · in stock here {qty((s.locations || []).reduce((a, x) => a + x.qty, 0))}</>}
                      </div>
                    ) : <div className="text-[11px] text-gray-500">
                      {s ? (s.unitTag || s.batchNo) : (v?.loanUnitTag || v?.loanBatchNo)}
                      {s && <> · returnable {qty(s.returnable)}{!s.unitId && <> · here {qty(s.heldAvailable)}{s.heldDamaged ? ` (+${qty(s.heldDamaged)} damaged)` : ""}</>}</>}
                    </div>}
                    {pr && <div className="text-[11px] text-red-600">{pr}</div>}
                  </td>
                  <td className={tdCls}>
                    {l.mode === "ITEM" ? (
                      <span className="text-[12px]">In kind (same item)</span>
                    ) : disabled ? (
                      <span>{l.mode === "ORIGINAL" ? "Original" : "Equivalent"}{l.damaged ? " · damaged" : ""}</span>
                    ) : (
                      <>
                        <select className={inputCls} value={l.mode} onChange={(e) => setMode(i, e.target.value)} aria-label="Return as">
                          <option value="ORIGINAL">Original</option>
                          <option value="EQUIVALENT">Equivalent (own)</option>
                        </select>
                        {l.mode === "ORIGINAL" && (
                          <label className="mt-1 flex items-center gap-1.5 whitespace-nowrap text-[12px]">
                            <input type="checkbox" style={{ width: 14, height: 14, minWidth: 14 }} checked={!!l.damaged}
                              onChange={(e) => set(i, { damaged: e.target.checked })} /> damaged
                          </label>
                        )}
                      </>
                    )}
                  </td>
                  <td className={tdCls}>
                    {l.mode === "ITEM" ? (
                      disabled ? (
                        <span className="text-[12px]">From {l.stockLocation || "stock (no location)"}</span>
                      ) : (
                        <select className={inputCls} value={l.stockLocation} aria-label="Store location"
                          onChange={(e) => set(i, { stockLocation: e.target.value })}>
                          {!(s?.locations || []).length && <option value="">No stock here yet</option>}
                          {(s?.locations || []).map((x) => (
                            <option key={x.location || "-"} value={x.location || ""}>
                              {x.location || "No location"} · {qty(x.qty)} in stock
                            </option>
                          ))}
                        </select>
                      )
                    ) : l.mode === "ORIGINAL" ? (
                      <span className="text-[12px] text-gray-600">Same {s?.unitTag || v?.loanUnitTag ? "unit" : "batch"} as borrowed</span>
                    ) : disabled ? (
                      <div className="text-[12px]">
                        {v?.unitTag || v?.batchNo}{l.earmarkId ? " · earmarked" : ""}
                        {l.earmarkId && editable && status === "Draft" && (
                          <button type="button" className="ml-2 text-red-700 hover:underline" onClick={() => releaseEarmark(l)}>release</button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <select className={inputCls} aria-label="Source"
                          value={l.earmarkId ? `e${l.earmarkId}` : l.batchId ? `b${l.batchId}` : ""}
                          onChange={(e) => {
                            const x = e.target.value;
                            if (x.startsWith("e")) {
                              const em = s.earmarks.find((m) => String(m.id) === x.slice(1));
                              set(i, { earmarkId: x.slice(1), batchId: "", unitId: "", qty: String(em?.qty ?? l.qty) });
                            } else set(i, { earmarkId: "", batchId: x.slice(1), unitId: "" });
                          }}>
                          <option value="">Pick…</option>
                          {(s?.earmarks || []).length > 0 && (
                            <optgroup label="Earmarked from our GRN">
                              {s.earmarks.map((m) => (
                                <option key={m.id} value={`e${m.id}`}>{m.unitTag || m.batchNo} · {qty(m.qty)}</option>
                              ))}
                            </optgroup>
                          )}
                          {ownB.length > 0 && (
                            <optgroup label="Our free stock">
                              {ownB.map((b) => (
                                <option key={b.batchId} value={`b${b.batchId}`}>{b.batchNo} · {qty(b.free)} free</option>
                              ))}
                            </optgroup>
                          )}
                        </select>
                        {l.batchId && s?.trackingMode === "INDIVIDUAL" && (
                          <select className={inputCls} value={l.unitId} aria-label="Tag"
                            onChange={(e) => set(i, { unitId: e.target.value, qty: "1" })}>
                            <option value="">Pick tag…</option>
                            {(ownB.find((b) => String(b.batchId) === l.batchId)?.units || []).map((u) => (
                              <option key={u.id} value={u.id}>{u.unitTag}{u.serialNo ? ` · ${u.serialNo}` : ""}</option>
                            ))}
                          </select>
                        )}
                      </div>
                    )}
                  </td>
                  <td className={tdCls}>
                    <QtyInput min="0" className={`${inputCls} text-right`} aria-label="Qty"
                      disabled={disabled || !!(s?.unitId && l.mode === "ORIGINAL")} value={l.qty}
                      onChange={(e) => set(i, { qty: e.target.value })} />
                  </td>
                  <td className={tdCls}>
                    <input className={inputCls} disabled={disabled} value={l.remarks} maxLength={500} aria-label="Remarks"
                      onChange={(e) => set(i, { remarks: e.target.value })} />
                  </td>
                  {status === "Approved" && <td className={`${tdCls} text-right`}>{qty(v?.qtyReceived)}</td>}
                  {!disabled && (
                    <td className={tdCls}>
                      <button type="button" className="text-red-600 hover:text-red-800" aria-label="Remove line"
                        onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}>✕</button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!disabled && sugg.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <span className="text-gray-600">Split a line (part original, part equivalent):</span>
          {sugg.filter((s) => !s.isItem).map((s) => (
            <Btn key={s.loanLineId} kind="ghost"
              onClick={() => {
                setLines((ls) => [...ls, { key: key(), loanLineId: s.loanLineId, mode: "EQUIVALENT", qty: "",
                  damaged: false, earmarkId: "", batchId: "", unitId: "", remarks: "" }]);
                loadOwn(s.assetCode);
              }}>
              + {s.assetCode} {s.unitTag || s.batchNo}
            </Btn>
          ))}
        </div>
      )}

      {mode !== "view" && mode !== "approver" && canEdit && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {doc && editable && !editing && <Btn kind="ghost" onClick={() => setEditing(true)} disabled={busy}>Edit</Btn>}
          {doc && editable && editing && <Btn kind="ghost" onClick={load} disabled={busy}>Cancel</Btn>}
          {doc?.workflowStatus === "Draft" && !doc?.submittedAt && !editing && (
            <Btn kind="danger" onClick={remove} disabled={busy}>Cancel draft</Btn>
          )}
          {editable && editing && <Btn onClick={save} disabled={busy || !projectCode}>{id ? "Save" : "Save as Draft"}</Btn>}
          {doc && editable && !editing && <Btn onClick={submit} disabled={busy}>Submit</Btn>}
        </div>
      )}
    </div>
  );
}
