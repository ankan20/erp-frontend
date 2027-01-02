"use client";

// Sale Order amendments: extra items, or changes to existing items, on an Approved order.
// Renders a compact "Amendments" button (placed beside the order's Items
// header). Hover shows a quick list; click opens a side drawer with the full
// amendment history (Original → AMD-1 → AMD-2 …), which lets a Sale Order
// creator raise / edit / submit / delete an amendment, and lets the current
// approver approve / reback / reject it. On final approval the backend adds the
// new lines to the order (tagged AMD-n) and changes the changed ones — the order
// form above is then reloaded. An Approved amendment can be edited too: the edit keeps
// its AMD number, goes through the same approval and is listed under it. The form itself (also from Excel) is AmendmentEditor.

import { Fragment, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  FilePlus2, ChevronRight, Pencil, Send, Trash2, Loader2, History, ShieldCheck, Paperclip, Undo2, Layers, X,
} from "lucide-react";

import AmendmentEditor from "./AmendmentEditor";
import { AmdBadge, amdColour } from "./AmdBadge";
import ApprovalActionModal  from "@/components/common/ApprovalActionModal";
import HistoryTimelineSheet from "@/components/common/HistoryTimelineSheet";
import { apiRequest }       from "@/lib/apiClient";
import { API_ENDPOINTS }    from "@/config/api.config";
import { formatAmount }     from "@/helper/numberFormatter";
import { serverDay } from "@/lib/serverTime";

const EP = API_ENDPOINTS.PROJECT.OG_SALE_ORDER;

const dmy = (s) => (/^\d{4}-\d{2}-\d{2}/.test(String(s || "")) ? String(s).slice(0, 10).split("-").reverse().join("-") : s || "");
const signed = (v) => `${Number(v) < 0 ? "−" : "+"} ₹ ${formatAmount(Math.abs(Number(v) || 0))}`;
const isOpen = (s) => s === "Draft" || s === "Reback" || String(s || "").startsWith("Pending");

const STATUS_CLS = (s) =>
  s === "Approved" ? "bg-green-50 text-green-700 border-green-200"
    : s === "Rejected" ? "bg-red-50 text-red-700 border-red-200"
      : s === "Reback" ? "bg-amber-50 text-amber-800 border-amber-200"
        : String(s).startsWith("Pending") ? "bg-blue-50 text-blue-700 border-blue-200"
          : "bg-gray-100 text-gray-700 border-gray-200";

// ── highlight lines in the order's Items table (rows carry data-so-line / data-amd) ──
// Inline styles (not classes): the cells and inputs have their own backgrounds.
const hlOf = (label) => ({ outline: `2px solid ${amdColour(label).line}`, tint: amdColour(label).tint });   // all lines of an amendment, in its colour
const HL_ONE = { outline: "3px solid #f59e0b", tint: "#fef3c7" };   // one line
function highlightLines(selector, on, look) {
  if (typeof document === "undefined") return;
  const rows = document.querySelectorAll(selector);
  rows.forEach((row) => {
    // a <tr> outline is not painted in a border-collapse table → style the cells
    const cells = [...row.children];
    cells.forEach((td, i) => {
      td.style.borderTop = on ? look.outline : "";
      td.style.borderBottom = on ? look.outline : "";
      if (i === 0) td.style.borderLeft = on ? look.outline : "";
      if (i === cells.length - 1) td.style.borderRight = on ? look.outline : "";
      td.style.backgroundColor = on ? look.tint : "";
      td.querySelectorAll("input, select, textarea").forEach((c) => { c.style.backgroundColor = on ? look.tint : ""; });
    });
  });
  if (on && rows[0]) rows[0].scrollIntoView({ block: "nearest", behavior: "smooth" });
}
const clearHighlights = () => highlightLines("[data-so-line]", false);

const hlAmd = (label, on) => {
  if (!label) return;
  if (typeof document !== "undefined") document.body.dataset.hlAmd = on ? label : "";
  highlightLines(`[data-amd~="${label}"]`, on, hlOf(label));
};
const hlLine = (type, slNo, on) => {
  if (!slNo) return;
  highlightLines(`[data-so-line="${type}-${slNo}"]`, on, HL_ONE);
  // back to the amendment-wide highlight when leaving the single line
  if (!on) {
    const row = document.querySelector(`[data-so-line="${type}-${slNo}"]`);
    const amd = row?.getAttribute("data-amd");
    const shown = document.body.dataset.hlAmd;
    if (amd && shown && amd.split(" ").includes(shown)) highlightLines(`[data-so-line="${type}-${slNo}"]`, true, hlOf(shown));
  }
};

export { AmdBadge };

// classic look: the same blues as the order's Items table
const actionBtn = "inline-flex items-center gap-1 h-6 px-2 rounded-[3px] border text-[12px] font-medium disabled:opacity-40";
const plainBtn = "border-[#5f8fbe] bg-white text-[#1c3a5e] hover:bg-[#d6e8f9]";
const iconBtn = "h-6 w-6 inline-flex items-center justify-center rounded-[3px] border border-[#5f8fbe] bg-white text-[#1c3a5e] hover:bg-[#d6e8f9] disabled:opacity-40";
// A scroll bar that always shows (Macs hide theirs) and is easy to grab: with width and color "auto" the browser uses these classes.
const SCROLL = { scrollbarWidth: "auto", scrollbarColor: "auto" };
const BAR = "[&::-webkit-scrollbar]:h-3 [&::-webkit-scrollbar]:w-3 [&::-webkit-scrollbar-track]:bg-[#d6e8f9] [&::-webkit-scrollbar-thumb]:rounded-none "
  + "[&::-webkit-scrollbar-thumb]:border [&::-webkit-scrollbar-thumb]:border-solid [&::-webkit-scrollbar-thumb]:border-[#2a5080] [&::-webkit-scrollbar-thumb]:bg-[#5f8fbe]";
const statusText = (a) => (a.workflowStatus === "Merged" ? "Approved" : a.workflowStatus);
/** Bottom edge of the app's top bar (0 inside a split window, which has none). */
const barBottom = () => document.querySelector("[data-app-top]")?.getBoundingClientRect().bottom || 0;

const text = (v) => (v === null || v === undefined || v === "" ? "(blank)" : v);

const detailsChanged = (i) => i.oldQty !== i.orderQty || i.oldRate !== i.rate || i.oldDetails?.gstPercent !== i.gstPercent
  || ["itemCode", "itemName", "itemDescription", "unit"].some((k) => (i.oldDetails?.[k] || "") !== (i[k] || ""));

// a value of a line; for a changed one the old value is struck through above the new
function Changed({ was, now, show }) {
  if (was === undefined || (was ?? "") === (now ?? "") || (was === null && show !== text)) return now === null || now === undefined ? "" : show(now);
  return <><div className="text-gray-400 line-through">{show(was)}</div><div className="font-semibold text-amber-800">{show(now)}</div></>;
}

// rowActionRef: filled with (row, action) => … for the row buttons of the order's Items table
export default function SaleOrderAmendments({ saleOrderId, onOrderChanged, rowActionRef }) {
  const [data,     setData]     = useState(null);
  const [loading,  setLoading]  = useState(true);
  const [open,     setOpen]     = useState({});
  const [showEdits, setShowEdits] = useState({});   // amendment id → its edits are listed
  const [editor,   setEditor]   = useState(null);   // null | { mode: "create" | "edit" | "revise", amd? }
  const [busyId,   setBusyId]   = useState(null);
  const [pending,  setPending]  = useState({});     // amendment id → { isPendingForMe, myLevel }
  const [approve,  setApprove]  = useState(null);   // amendment being approved
  const [timeline, setTimeline] = useState(null);   // amendment id
  const [drawer,   setDrawer]   = useState(false);
  const [peek,     setPeek]     = useState(false);   // hover preview
  const [pos,      setPos]      = useState(() => {   // floating box position (dragged by its header, remembered)
    try { return JSON.parse(localStorage.getItem("soAmdBoxPos") || "null"); } catch { return null; }
  });

  const startDrag = (e) => {
    if (e.button !== 0 || e.target.closest("button, a, input")) return;
    const box = e.currentTarget.parentElement.getBoundingClientRect();
    const dx = e.clientX - box.left, dy = e.clientY - box.top;
    let last = null;
    const move = (ev) => {
      last = {
        x: Math.min(Math.max(ev.clientX - dx, 8), window.innerWidth - 160),
        y: Math.min(Math.max(ev.clientY - dy, barBottom() + 8), window.innerHeight - 120),
      };
      setPos(last);
    };
    const up = () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      if (last) { try { localStorage.setItem("soAmdBoxPos", JSON.stringify(last)); } catch { /* ignore */ } }
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
    e.preventDefault();
  };
  const resetPos = () => { setPos(null); try { localStorage.removeItem("soAmdBoxPos"); } catch { /* ignore */ } };

  const load = useCallback(async () => {
    if (!saleOrderId) return;
    try {
      const r = await apiRequest({ url: `${EP.AMENDMENTS_OF}/${saleOrderId}/amendments`, method: "GET" });
      const d = r.data;
      setData(d);
      // who can approve the pending ones
      const all = (d.amendments || []).flatMap((a) => [a, ...(a.edits || [])]);
      const pend = all.filter((a) => String(a.workflowStatus).startsWith("Pending"));
      const entries = await Promise.all(pend.map((a) =>
        apiRequest({ url: `${EP.AMENDMENT_MY_STATUS}/${a.id}`, method: "GET" })
          .then((x) => [a.id, x.data]).catch(() => [a.id, null])));
      setPending(Object.fromEntries(entries));
      setOpen((p) => {
        const n = { ...p };
        all.forEach((a) => { if (n[a.id] === undefined) n[a.id] = isOpen(a.workflowStatus); });
        return n;
      });
      // edits stay folded, unless one is still open
      setShowEdits((p) => {
        const n = { ...p };
        (d.amendments || []).forEach((a) => { if ((a.edits || []).some((e) => isOpen(e.workflowStatus))) n[a.id] = true; });
        return n;
      });
    } catch {
      setData(null);
    } finally { setLoading(false); }
  }, [saleOrderId]);

  useEffect(() => { load(); }, [load]);

  // a row button of the Items table: open the Amend form with that item already in it
  useEffect(() => {
    if (!rowActionRef) return undefined;
    rowActionRef.current = (row, action) => {
      const start = { action, type: row.type, slNo: row.slNo };
      const draft = (data?.amendments || []).flatMap((a) => [a, ...(a.edits || [])]).find((a) => a.workflowStatus === "Draft" || a.workflowStatus === "Reback");
      if (data?.canAmend) setEditor({ mode: "create", start });
      else if (draft && data.isCreator) setEditor({ mode: "edit", amd: draft, start });
      else toast.error(data?.cannotAmendReason || "This order cannot be amended now");
    };
    return () => { rowActionRef.current = null; };
  }, [rowActionRef, data]);

  const refreshAll = () => { load(); onOrderChanged?.(); };

  // never leave a line highlighted when the box / preview closes or this unmounts
  useEffect(() => { if (!drawer && !peek) clearHighlights(); }, [drawer, peek]);
  useEffect(() => clearHighlights, []);

  useEffect(() => {
    if (!drawer) return undefined;
    const onKey = (e) => { if (e.key === "Escape" && !editor && !approve && !timeline) setDrawer(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer, editor, approve, timeline]);

  const openDrawer = (focusId) => {
    setPeek(false);
    if (focusId) setOpen((p) => ({ ...p, [focusId]: true }));
    setDrawer(true);
  };

  const submit = async (a) => {
    setBusyId(a.id);
    try {
      const r = await apiRequest({ url: `${EP.AMENDMENT_SUBMIT}/${a.id}`, method: "POST" });
      toast.success(r.message || "Submitted");
      refreshAll();
    } catch (e) { toast.error(e?.message || "Submit failed"); }
    finally { setBusyId(null); }
  };

  const remove = async (a) => {
    if (!window.confirm(a.editOf ? `Delete this edit? ${a.label} stays as it was approved.` : `Delete ${a.label}? This cannot be undone.`)) return;
    setBusyId(a.id);
    try {
      const r = await apiRequest({ url: `${EP.AMENDMENT}/${a.id}`, method: "DELETE" });
      toast.success(r.message || "Deleted");
      load();
    } catch (e) { toast.error(e?.message || "Delete failed"); }
    finally { setBusyId(null); }
  };

  const askReback = async (a) => {
    const reason = window.prompt(`Why should ${a.label} be sent back? Its items will be taken out of the Sale Order once accepted.`);
    if (!reason || !reason.trim()) return;
    setBusyId(a.id);
    try {
      const r = await apiRequest({
        url: API_ENDPOINTS.WORKFLOW.REBACK_REQUESTS, method: "POST",
        data: { module: "og_sale_order_amendment", id: a.id, reason: reason.trim(),
                pageUrl: `/project-management/contacts/sale-order/${saleOrderId}` },
      });
      toast.success(r.message || "Reback request sent to the final approver");
    } catch (e) { toast.error(e?.message || "Could not raise the request"); }
    finally { setBusyId(null); }
  };

  if (loading || !data) return null;
  const amds = data.amendments || [];
  if (!amds.length && !data.canAmend && data.workflowStatus !== "Approved") return null;
  const approvedCount = amds.filter((a) => a.workflowStatus === "Approved").length;
  const allAmds = amds.flatMap((a) => [a, ...(a.edits || [])]);       // each with its edits under it
  const openAmd = allAmds.find((a) => isOpen(a.workflowStatus));
  const forMe = allAmds.some((a) => pending[a.id]?.isPendingForMe);

  const approvedSum = (k) => amds.filter((a) => a.workflowStatus === "Approved").reduce((t, a) => t + Number(a[k] || 0), 0);
  // never under the top bar, also when it was dragged there on another screen size
  const top = Math.max(pos?.y ?? 0, barBottom() + 8);

  /** One amendment, or an edit of one: its row, and its items under it when opened. */
  const amdRow = (a, bg) => {
    const busy = busyId === a.id;
    const canEdit = data.isCreator && (a.workflowStatus === "Draft" || a.workflowStatus === "Reback");
    const hover = { onMouseEnter: () => hlAmd(a.label, true), onMouseLeave: () => hlAmd(a.label, false) };
    const td = "border-b border-r border-[#ccc] px-2 py-1 align-middle";
    const counts = [a.changeCount && `${a.changeCount} changed`, a.removeCount && `${a.removeCount} deleted`].filter(Boolean).join(", ");
    return (
      <Fragment key={a.id}>
        <tr className={`${bg} hover:bg-[#e3eefa]`} {...hover}>
          <td className={`${td} ${a.editOf ? "pl-7" : ""}`}>
            <button type="button" onClick={() => setOpen((p) => ({ ...p, [a.id]: !p[a.id] }))} aria-expanded={!!open[a.id]}
              title={open[a.id] ? "Hide the items" : "Show the items"} className="flex items-center gap-1 whitespace-nowrap">
              <ChevronRight className={`w-4 h-4 text-[#3b6ea5] transition-transform ${open[a.id] ? "rotate-90" : ""}`} />
              {a.editOf ? <span className="font-semibold text-[#1c3a5e]">Edit {a.editNo}</span> : <AmdBadge label={a.label} className="text-[11.5px]" />}
            </button>
          </td>
          <td className={`${td} text-center whitespace-nowrap`}>{dmy(a.amendmentDate)}</td>
          <td className={td}>
            <div className="truncate" title={a.reason}>{a.reason}</div>
            {(a.customerRef || a.attachment) && (
              <div className="flex gap-2 text-[11.5px] text-gray-600">
                {a.customerRef && <span className="truncate" title={a.customerRef}>Ref: {a.customerRef}</span>}
                {a.attachment && (
                  <a href={a.attachment} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-0.5 text-blue-700 hover:underline">
                    <Paperclip className="w-3 h-3" /> letter
                  </a>
                )}
              </div>
            )}
          </td>
          <td className={td}>{a.itemCount} item{a.itemCount === 1 ? "" : "s"}{counts && <div className="text-[11.5px] text-gray-600">{counts}</div>}</td>
          <td className={`${td} text-right font-semibold tabular-nums`}>{formatAmount(a.basicAmount)}</td>
          <td className={`${td} text-right font-semibold tabular-nums`}>{formatAmount(a.gstAmount)}</td>
          <td className={`${td} text-center`}>
            <span className={`inline-block px-1.5 rounded-[2px] border text-[11px] ${STATUS_CLS(a.workflowStatus === "Merged" ? "Approved" : a.workflowStatus)}`}
              title={a.workflowStatus === "Merged" ? `Approved, its changes are in ${a.label}` : undefined}>{statusText(a)}</span>
          </td>
          <td className={`${td} border-r-0`}>
            <div className="flex flex-wrap items-center justify-center gap-1">
              {pending[a.id]?.isPendingForMe && (
                <button type="button" onClick={() => setApprove(a)} title="Approve, reback or reject"
                  className={`${actionBtn} border-green-800 bg-green-700 text-white hover:bg-green-800`}>
                  <ShieldCheck className="w-3.5 h-3.5" /> Approve
                </button>
              )}
              {canEdit && (
                <>
                  <button data-shortcut="edit" type="button" onClick={() => setEditor({ mode: "edit", amd: a })} disabled={busy}
                    className={`${actionBtn} ${plainBtn}`}><Pencil className="w-3.5 h-3.5" /> Edit</button>
                  <button data-shortcut="submit" type="button" onClick={() => submit(a)} disabled={busy}
                    className={`${actionBtn} border-[#2a5080] bg-[#3b6ea5] text-white hover:bg-[#2a5080]`}>
                    {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />} Submit
                  </button>
                  <button type="button" onClick={() => remove(a)} disabled={busy} title={a.editOf ? "Delete this edit" : "Delete amendment"} aria-label="Delete"
                    className={`${iconBtn} text-red-700`}><Trash2 className="w-3.5 h-3.5" /></button>
                </>
              )}
              {a.workflowStatus === "Approved" && data.isCreator && (
                <button data-shortcut="edit" type="button" onClick={() => setEditor({ mode: "revise", amd: a })} disabled={!data.canAmend || busy}
                  title={data.canAmend ? `Edit ${a.label}. It keeps its number and goes for approval again` : data.cannotAmendReason}
                  className={`${actionBtn} ${plainBtn}`}><Pencil className="w-3.5 h-3.5" /> Edit</button>
              )}
              {a.workflowStatus === "Approved" && (
                <button type="button" onClick={() => askReback(a)} disabled={busy} aria-label="Ask for reback"
                  title="Ask the final approver to send this amendment back (its items come out of the order)"
                  className={`${iconBtn} text-amber-800`}><Undo2 className="w-3.5 h-3.5" /></button>
              )}
              <button type="button" onClick={() => setTimeline(a.id)} title="Approval history" aria-label="Approval history" className={iconBtn}>
                <History className="w-3.5 h-3.5" />
              </button>
            </div>
          </td>
        </tr>
        {open[a.id] && (
          <tr className="bg-[#edf4fb]" {...hover}>
            <td colSpan={8} className={`border-b border-[#ccc] py-2 pr-2 ${a.editOf ? "pl-10" : "pl-6"}`}>{amdItems(a)}</td>
          </tr>
        )}
      </Fragment>
    );
  };

  const amdItems = (a) => (
    <>
      <div className="mb-1 flex flex-wrap gap-x-4 text-[11.5px] text-gray-700">
        <span>Raised by {a.createdBy || "—"} on {dmy(serverDay(a.createdAt))}</span>
        {a.submittedAt && <span>Submitted {dmy(serverDay(a.submittedAt))}</span>}
        {(a.workflowStatus === "Approved" || a.workflowStatus === "Merged") && (
          <span className="text-green-800">
            Approved by {a.approvedBy || "—"} on {dmy(serverDay(a.finalApprovedAt))} · order ₹ {formatAmount(a.orderTotalBefore)} → ₹ {formatAmount(a.orderTotalAfter)}
          </span>
        )}
        {a.workflowStatus === "Rejected" && <span className="text-red-700">Rejected by {a.rejectedBy || "—"} on {dmy(serverDay(a.rejectedAt))} — nothing was added</span>}
      </div>
      <div className={`max-h-[280px] overflow-auto min-[920px]:overflow-x-hidden border border-[#9ec5e0] ${BAR}`} style={SCROLL}>
        <table className="w-[calc(100%-1px)] min-w-[760px] border-collapse text-[12px]">
          <thead className="sticky top-0 bg-[#d6e8f9] text-[#1c3a5e]">
            <tr>
              {[["SL", "w-10 text-left", "Serial number in the order"], ["Type", "w-20 text-left"], ["Code", "w-20 text-left"], ["Item", "text-left"], ["Unit", "w-14 text-left"],
                ["Qty", "w-20 text-right"], ["Rate", "w-24 text-right"], ["GST %", "w-14 text-right"],
                ["Basic", "w-28 text-right", "What this row adds to the order, before GST"], ["GST", "w-24 text-right", "GST this row adds to the order"]]
                .map(([h, cls, title]) => <th key={h} title={title} className={`border border-[#9ec5e0] px-2 py-1 font-semibold ${cls}`}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {(a.items || []).map((i) => (
              <tr key={i.id} className={`${i.remove ? "bg-red-50" : "bg-white hover:bg-[#fff8dc]"}`}
                onMouseEnter={() => hlLine(i.type, i.orderSlNo, true)}
                onMouseLeave={() => hlLine(i.type, i.orderSlNo, false)}>
                <td className="border border-[#ccc] px-2 py-1 text-gray-500">{i.moved ? <span title="Moved to another place">{i.oldSerial} → {i.orderSerial}</span> : i.orderSerial || "New"}</td>
                <td className="border border-[#ccc] px-2 py-1">{i.type === "boq" ? "BOQ" : "Non-BOQ"}</td>
                <td className="border border-[#ccc] px-2 py-1"><Changed was={i.oldDetails?.itemCode} now={i.itemCode} show={text} /></td>
                <td className="border border-[#ccc] px-2 py-1">
                  <div><Changed was={i.oldDetails?.itemName} now={i.itemName} show={text} />{i.remove && <span className="ml-1.5 rounded border border-red-200 bg-red-100 px-1 text-[10.5px] text-red-800">deleted</span>}{i.moved && <span className="ml-1.5 rounded border border-blue-200 bg-blue-50 px-1 text-[10.5px] text-blue-800">moved</span>}{i.changeSlNo && !i.remove && (!i.moved || i.addsAmount !== 0 || detailsChanged(i)) && <span className="ml-1.5 rounded border border-amber-200 bg-amber-50 px-1 text-[10.5px] text-amber-800">changed</span>}</div>
                  {(i.itemDescription || i.oldDetails?.itemDescription) && <div className="text-gray-500"><Changed was={i.oldDetails?.itemDescription} now={i.itemDescription} show={text} /></div>}
                </td>
                <td className="border border-[#ccc] px-2 py-1"><Changed was={i.oldDetails?.unit} now={i.unit} show={text} /></td>
                <td className="border border-[#ccc] px-2 py-1 text-right tabular-nums">
                  <Changed was={i.oldQty} now={i.orderQty} show={(v) => v} />
                </td>
                <td className="border border-[#ccc] px-2 py-1 text-right tabular-nums">
                  <Changed was={i.oldRate} now={i.rate} show={formatAmount} />
                </td>
                <td className="border border-[#ccc] px-2 py-1 text-right tabular-nums"><Changed was={i.oldDetails?.gstPercent} now={i.gstPercent} show={text} /></td>
                <td className="border border-[#ccc] px-2 py-1 text-right tabular-nums">{formatAmount(i.addsBasic)}</td>
                <td className="border border-[#ccc] px-2 py-1 text-right tabular-nums">{formatAmount(i.addsGst)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-[#d6e8f9] font-semibold text-[#1c3a5e]">
            <tr>
              <td colSpan={8} className="border border-[#9ec5e0] px-2 py-1 text-right">Total with GST ₹ {formatAmount(a.totalAmount)}</td>
              <td className="border border-[#9ec5e0] px-2 py-1 text-right tabular-nums">{formatAmount(a.basicAmount)}</td>
              <td className="border border-[#9ec5e0] px-2 py-1 text-right tabular-nums">{formatAmount(a.gstAmount)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  );

  return (
    <>
      {/* ── trigger (beside the Items header) + hover preview ── */}
      <div className="relative inline-block" onMouseEnter={() => setPeek(true)} onMouseLeave={() => setPeek(false)}>
        <button type="button" onClick={() => openDrawer()}
          className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border border-[#7c9cc4] bg-white text-[12.5px] font-semibold text-[#1e3a5f] hover:bg-[#edf4fb]"
          aria-haspopup="dialog" title="Amendments of this order">
          <Layers className="w-4 h-4" />
          Amendments
          {approvedCount > 0 && (
            <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-purple-600 text-white text-[10.5px] leading-[18px] text-center">{approvedCount}</span>
          )}
          {openAmd && (
            <span className={`w-2 h-2 rounded-full ${forMe ? "bg-red-500 animate-pulse" : "bg-amber-500"}`}
              title={forMe ? "Waiting for your approval" : `${openAmd.label}${openAmd.editOf ? " edit" : ""} is ${openAmd.workflowStatus}`} />
          )}
        </button>

        {peek && (
          <div className="absolute right-0 top-full z-40 pt-1.5">
            <div className="w-[360px] overflow-hidden rounded-[3px] border border-[#2a5080] bg-white shadow-xl text-[12px] font-normal">
              <div className="px-3 py-1.5 border-b border-[#9ec5e0] bg-[#b7d5f0] text-[#1c3a5e]">
                Original ₹ {formatAmount(data.originalTotal)}
                {approvedCount > 0 && <> → now <b>₹ {formatAmount(data.currentTotal)}</b></>}
              </div>
              <div className={`max-h-[240px] overflow-y-auto divide-y divide-[#ccc] ${BAR}`} style={SCROLL}>
                {amds.length === 0 && <div className="px-3 py-2 text-gray-500">No amendments yet.</div>}
                {amds.map((a) => (
                  <button key={a.id} type="button" onClick={() => openDrawer(a.id)}
                    onMouseEnter={() => hlAmd(a.label, true)} onMouseLeave={() => hlAmd(a.label, false)}
                    title="Click to open · its lines are highlighted in Items"
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-left hover:bg-[#edf4fb]">
                    <AmdBadge label={a.label} />
                    <span className="truncate flex-1 text-gray-700" title={a.reason}>{a.reason}</span>
                    <span className="text-right tabular-nums text-gray-800"><span className="block">Basic {signed(a.basicAmount)}</span><span className="block text-gray-600">GST {signed(a.gstAmount)}</span></span>
                    <span className={`text-[10.5px] px-1 rounded border ${STATUS_CLS(a.workflowStatus)}`}>{a.workflowStatus}</span>
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 px-3 py-2 border-t">
                <button type="button" onClick={() => openDrawer()} className="text-blue-600 hover:underline">Open amendments</button>
                {data.canAmend && (
                  <button type="button" onClick={() => { setPeek(false); setEditor({ mode: "create" }); }}
                    className="ml-auto inline-flex items-center gap-1 h-7 px-2.5 rounded-[3px] bg-[#3b6ea5] text-white hover:bg-[#2a5080]">
                    <FilePlus2 className="w-3.5 h-3.5" /> Amend
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── floating box below the top bar: the list scrolls inside it, and the page stays visible and
          usable around it. Closes with ✕ or Esc. ── */}
      {drawer && (
        <div role="dialog" aria-label={`Amendments of ${data.ogSaleOrderNo}`}
          style={{ ...(pos ? { left: pos.x } : { right: 16 }), top, maxHeight: `calc(100vh - ${top + 16}px)` }}
          className="fixed z-40 w-[min(980px,calc(100vw-2rem))] flex flex-col overflow-hidden rounded-[3px] border border-[#2a5080]
                     bg-white shadow-[0_6px_24px_rgba(0,0,0,0.35)] animate-in fade-in-0 duration-150">
          <div className="flex flex-wrap items-center gap-2 px-3 py-1.5 border-b border-[#9ec5e0] bg-[#b7d5f0] cursor-move select-none"
            onMouseDown={startDrag} onDoubleClick={resetPos} title="Drag to move · double-click to put it back">
            <Layers className="w-4 h-4 text-[#1c3a5e]" />
            <span className="text-[14px] font-bold text-[#1c3a5e]">Amendments · {data.ogSaleOrderNo}</span>
            <span className="text-[12.5px] text-[#1c3a5e]">
              Original {data.originalDate ? `(${dmy(data.originalDate)})` : ""} ₹ {formatAmount(data.originalTotal)}
              {approvedCount > 0 && <> → now <b>₹ {formatAmount(data.currentTotal)}</b></>}
            </span>
            <div className="ml-auto flex items-center gap-1.5">
              {data.canAmend && (
                <button type="button" onClick={() => setEditor({ mode: "create" })} title="Add, change or delete items of this order"
                  className="inline-flex items-center gap-1.5 h-7 px-3 rounded-[3px] border border-[#2a5080] bg-[#3b6ea5] text-white text-[12.5px] font-semibold hover:bg-[#2a5080]">
                  <FilePlus2 className="w-4 h-4" /> New Amendment
                </button>
              )}
              <button type="button" onClick={() => setDrawer(false)} title="Close (Esc)" aria-label="Close" className={iconBtn}>
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          {!data.canAmend && data.cannotAmendReason && data.isCreator && (
            <div className="border-b border-[#e6d9a8] bg-[#fff8dc] px-3 py-1 text-[12px] text-[#6b5500]">{data.cannotAmendReason}</div>
          )}

          {amds.length === 0 ? (
            <div className="px-3 py-4 text-[12.5px] text-gray-600">
              No amendments yet. Use <b>New Amendment</b> to add extra items to this approved order, or to change or delete its items, by
              hand or from Excel. A changed item keeps its serial place. It goes through the same approval. Once approved, the items are marked <AmdBadge label="AMD-1" /> and
              the next bills use them. Bills already raised stay as they are.
            </div>
          ) : (
            <div className={`min-h-0 flex-1 overflow-auto min-[920px]:overflow-x-hidden overscroll-contain ${BAR}`} style={SCROLL}>
              {/* data-grid off: a list to open and close, not cells to select */}
              <table className="w-[calc(100%-1px)] min-w-[860px] table-fixed border-separate border-spacing-0 text-[12.5px]" data-grid="off">
                <thead className="sticky top-0 z-10 bg-[#3b6ea5] text-white">
                  <tr>
                    {[["Amendment", "w-[112px] text-left"], ["Date", "w-[88px] text-center"], ["Reason", "text-left"], ["Items", "w-[120px] text-left"],
                      ["Basic", "w-[112px] text-right"], ["GST", "w-[100px] text-right"], ["Status", "w-[92px] text-center"], ["Action", "w-[158px] text-center"]]
                      .map(([h, cls]) => <th key={h} className={`border-b border-r border-[#2a5080] px-2 py-1.5 font-semibold ${cls}`}>{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {amds.map((a, n) => {
                    const edits = a.edits || [];
                    const waiting = edits.find((e) => isOpen(e.workflowStatus));
                    return (
                      <Fragment key={a.id}>
                        {amdRow(a, n % 2 ? "bg-[#f5f8fc]" : "bg-white")}
                        {edits.length > 0 && (
                          <tr className="bg-[#edf4fb]">
                            <td colSpan={8} className="border-b border-[#ccc] p-0">
                              <button type="button" onClick={() => setShowEdits((p) => ({ ...p, [a.id]: !p[a.id] }))} aria-expanded={!!showEdits[a.id]}
                                className="flex w-full items-center gap-1.5 py-1 pl-6 pr-2 text-left text-[12px] text-[#1c3a5e] hover:bg-[#d6e8f9]">
                                <ChevronRight className={`w-3.5 h-3.5 transition-transform ${showEdits[a.id] ? "rotate-90" : ""}`} />
                                <b>{edits.length} edit{edits.length === 1 ? "" : "s"} of {a.label}</b>
                                {waiting && <span className={`px-1.5 rounded-[2px] border text-[11px] ${STATUS_CLS(waiting.workflowStatus)}`}>{statusText(waiting)}</span>}
                              </button>
                            </td>
                          </tr>
                        )}
                        {showEdits[a.id] && edits.map((e) => amdRow(e, "bg-[#f7fafd]"))}
                      </Fragment>
                    );
                  })}
                </tbody>
                {approvedCount > 0 && (
                  <tfoot className="sticky bottom-0 z-10 bg-[#b7d5f0] font-bold text-[#1c3a5e]">
                    <tr>
                      <td colSpan={4} className="border-t border-[#5f8fbe] px-2 py-1 text-right">TOTAL OF APPROVED =</td>
                      <td className="border-t border-[#5f8fbe] px-2 py-1 text-right tabular-nums">{formatAmount(approvedSum("basicAmount"))}</td>
                      <td className="border-t border-[#5f8fbe] px-2 py-1 text-right tabular-nums">{formatAmount(approvedSum("gstAmount"))}</td>
                      <td colSpan={2} className="border-t border-[#5f8fbe]" />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          )}
        </div>
      )}

      {editor && (
        <AmendmentEditor
          saleOrderId={saleOrderId}
          editor={editor}
          onClose={() => setEditor(null)}
          onSaved={() => { setEditor(null); load(); }}
        />
      )}

      <ApprovalActionModal
        open={!!approve}
        onClose={() => setApprove(null)}
        payload={{ id: approve?.id }}
        pendingInfo={approve ? pending[approve.id] : null}
        actions={[
          { type: "approve", api: EP.AMENDMENT_APPROVE },
          { type: "reback",  api: EP.AMENDMENT_REBACK },
          { type: "reject",  api: EP.AMENDMENT_REJECT },
        ]}
        onSuccess={() => { setApprove(null); refreshAll(); }}
      />

      <HistoryTimelineSheet
        open={!!timeline}
        onClose={() => setTimeline(null)}
        title="Amendment Approve History"
        api={EP.AMENDMENT_HISTORY}
        entityId={timeline}
      />
    </>
  );
}

