"use client";

// The Amend form of a Sale Order: new items, and a new qty / rate for items the
// order already has. Rows can be typed, started from an order line, or filled
// from Excel (bulk/amendmentExcel.js). Existing lines keep everything else.

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertCircle, CheckCircle2, Download, FileUp, Loader2, Pencil, Plus, Send, Trash2, X } from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { apiRequest }    from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { formatAmount }  from "@/helper/numberFormatter";
import { AmdBadge }      from "./AmdBadge";
import { MAX_LINES, changeLine, downloadAmendmentExcel, readAmendmentExcel, same, strictNum, typeLabel } from "./bulk/amendmentExcel";

const EP = API_ENDPOINTS.PROJECT.OG_SALE_ORDER;

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const num = (v) => { const n = strictNum(v); return Number.isNaN(n) ? 0 : n; };
const signed = (v) => `${v < 0 ? "−" : ""}₹ ${formatAmount(Math.abs(v))}`;

let lastKey = 0;
const withKey = (l) => ({ ...l, key: ++lastKey });
const emptyLine = (type = "non-boq") => withKey({
  changeSlNo: null, type, ccCode: "", itemCode: "", itemName: "", itemDescription: "", unit: "", orderQty: "", rate: "", gstPercent: "",
});
const isBlank = (l) => !l.changeSlNo && !l.problem
  && ["itemCode", "itemName", "itemDescription", "orderQty", "rate"].every((k) => !String(l[k] ?? "").trim());
const lineId = (l) => `${l.type}|${l.changeSlNo ?? l.slNo}`;

/** What the row adds to the order: { basic, gst } (for a changed line, the difference). */
const adds = (l, o) => {
  const basic = num(l.orderQty) * num(l.rate);
  const gst = (basic * num(o ? o.gstPercent : l.gstPercent)) / 100;
  return o ? { basic: basic - Number(o.amount || 0), gst: gst - Number(o.gstAmount || 0) } : { basic, gst };
};

/** One list of messages per line — the same rules as the backend. */
function checkLines(lines, orderMap, knownCc) {
  const seen = {};
  return lines.map((l) => {
    if (isBlank(l)) return [];
    if (l.problem) return [l.problem];
    const errs = [];
    const qty = strictNum(l.orderQty), rate = strictNum(l.rate);
    const figure = (label, raw, v) => {
      if (!String(raw ?? "").trim()) errs.push(`${label} is required`);
      else if (Number.isNaN(v)) errs.push(`${label} '${raw}' is not a number`);
      else if (v < 0) errs.push(`${label} cannot be negative`);
      else return true;
      return false;
    };
    const qtyOk = figure("Qty", l.orderQty, qty);
    if (qtyOk && qty < 0.00005) errs.push("Qty must be more than 0");
    const rateOk = figure("Rate", l.rate, rate);

    if (l.changeSlNo) {
      const o = orderMap.get(lineId(l));
      if (!o) return orderMap.size ? [`${typeLabel(l.type)} SL ${l.changeSlNo} is not on this order`] : [];
      if (seen[lineId(l)]) errs.push(`${typeLabel(l.type)} SL ${l.changeSlNo} is already changed in another row`);
      seen[lineId(l)] = true;
      if (qtyOk && qty < o.orderQty && qty < o.billedQty && !same(qty, o.billedQty)) errs.push(`Qty cannot be less than ${o.billedQty}, already billed`);
      if (qtyOk && rateOk && same(qty, o.orderQty) && same(rate, o.rate)) errs.push("Same qty and rate as the order has now. Change one of them or remove this row");
      return errs;
    }
    if (!l.type) errs.push("Choose BOQ or Non-BOQ");
    if (!l.itemName.trim()) errs.push("Item Name is required");
    if (l.itemName.trim().length > 2000) errs.push("Item Name is longer than 2000 characters");
    if (l.itemCode.trim().length > 50) errs.push("Item Code is longer than 50 characters");
    if (l.unit.trim().length > 30) errs.push("Unit is longer than 30 characters");
    if (String(l.gstPercent ?? "").trim()) {
      const g = strictNum(l.gstPercent);
      if (Number.isNaN(g) || g < 0 || g > 100) errs.push("GST % must be 0 to 100");
    }
    if (l.ccCode && knownCc.size && !knownCc.has(l.ccCode)) errs.push(`CC Code '${l.ccCode}' is not a revenue CC`);
    return errs;
  });
}

const inp = "h-8 w-full border border-gray-300 rounded px-2 text-[12.5px] outline-none focus:ring-1 focus:ring-blue-300 bg-white";
const smallBtn = "inline-flex items-center gap-1.5 h-7 px-2.5 rounded border border-[#3b6ea5] bg-white text-[#3b6ea5] text-[12px] font-medium hover:bg-[#eef4fb] disabled:opacity-40";

const LineRow = memo(function LineRow({ l, no, error, order, dup, ccOptions, defaultCc, onSet, onRemove, onAsNew }) {
  const a = adds(l, order);
  const bg = error ? "bg-red-50" : l.changeSlNo ? "bg-amber-50/60" : no % 2 ? "bg-white" : "bg-[#f5f8fc]";
  const field = (k, extra = {}) => (
    <input className={`${inp} ${extra.right ? "text-right" : ""}`} inputMode={extra.right ? "decimal" : undefined}
      aria-label={extra.label} value={l[k]} onChange={(e) => onSet(l.key, k, e.target.value)} />
  );
  return (
    <>
      <tr className={`${bg} align-top`} data-line-error={error ? "1" : undefined}>
        <td className="px-1.5 pt-2 text-center text-gray-500">{no}</td>
        {l.changeSlNo ? (
          <>
            <td className="px-1.5 pt-1.5 text-gray-700">
              <div>{typeLabel(l.type)} SL {l.changeSlNo}</div>
              <span className="rounded border border-amber-200 bg-amber-50 px-1 text-[10.5px] text-amber-800">change</span>
            </td>
            <td className="px-1.5 pt-1.5 text-gray-600">{l.ccCode}</td>
            <td className="px-1.5 pt-1.5 text-gray-600 break-words">{l.itemCode}</td>
            <td className="px-1.5 pt-1.5 text-gray-800" colSpan={2}>
              <div className="break-words">{l.itemName}</div>
              {l.itemDescription && <div className="text-[11.5px] text-gray-500 line-clamp-1" title={l.itemDescription}>{l.itemDescription}</div>}
            </td>
            <td className="px-1.5 pt-1.5 text-gray-600">{l.unit}</td>
          </>
        ) : (
          <>
            <td className="px-1 py-0.5">
              <select className={inp} aria-label="Type" value={l.type} onChange={(e) => onSet(l.key, "type", e.target.value)}>
                {!l.type && <option value="">Choose</option>}
                <option value="non-boq">Non-BOQ</option>
                <option value="boq">BOQ</option>
              </select>
            </td>
            <td className="px-1 py-0.5">
              <select className={inp} aria-label="CC Code" value={l.ccCode || defaultCc} onChange={(e) => onSet(l.key, "ccCode", e.target.value)}>
                {!defaultCc && <option value="">None</option>}
                {(l.ccCode || defaultCc) && !ccOptions.some((c) => c.ccCode === (l.ccCode || defaultCc)) && <option value={l.ccCode || defaultCc}>{l.ccCode || defaultCc}</option>}
                {ccOptions.map((c) => <option key={c.ccCode} value={c.ccCode}>{c.ccCode} — {c.ccName}</option>)}
              </select>
            </td>
            <td className="px-1 py-0.5">{field("itemCode", { label: "Item Code" })}</td>
            <td className="px-1 py-0.5">{field("itemName", { label: "Item Name" })}</td>
            <td className="px-1 py-0.5">{field("itemDescription", { label: "Description" })}</td>
            <td className="px-1 py-0.5">{field("unit", { label: "Unit" })}</td>
          </>
        )}
        <td className="px-1 py-0.5">
          {field("orderQty", { right: true, label: "Qty" })}
          {order && <div className="px-1 text-right text-[11px] text-gray-500 tabular-nums">now {order.orderQty}{order.billedQty ? ` · billed ${order.billedQty}` : ""}</div>}
        </td>
        <td className="px-1 py-0.5">
          {field("rate", { right: true, label: "Rate" })}
          {order && <div className="px-1 text-right text-[11px] text-gray-500 tabular-nums">now {formatAmount(order.rate)}</div>}
        </td>
        <td className="px-1 py-0.5">
          {l.changeSlNo ? <div className="pt-1 pr-2 text-right text-gray-600 tabular-nums">{l.gstPercent}</div> : field("gstPercent", { right: true, label: "GST %" })}
        </td>
        <td className="px-1.5 pt-2 text-right tabular-nums whitespace-nowrap">{a.basic + a.gst < 0 ? "−" : ""}{formatAmount(Math.abs(a.basic + a.gst))}</td>
        <td className="px-1 py-0.5">
          <button type="button" onClick={() => onRemove(l.key)} title="Remove this row" aria-label="Remove this row"
            className="h-7 w-7 inline-flex items-center justify-center rounded text-gray-400 hover:text-red-600 hover:bg-red-50">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
      {error && (
        <tr className={bg}>
          <td />
          <td colSpan={11} className="px-1.5 pb-1.5 text-[11.5px] text-red-700">
            <AlertCircle className="mr-1 inline h-3.5 w-3.5" />{error}
            {l.problem && (
              <button type="button" onClick={() => onAsNew(l.key)} className="ml-2 font-medium text-blue-700 underline">Add it as a new item</button>
            )}
          </td>
        </tr>
      )}
      {!error && dup && (
        <tr className={bg}>
          <td />
          <td colSpan={11} className="px-1.5 pb-1 text-[11px] text-amber-700">
            Already on the order as {typeLabel(dup.type)} SL {dup.slNo}{dup.amendmentNo ? ` (${dup.amendmentNo})` : ""}: qty {dup.orderQty} @ {formatAmount(dup.rate)}. This adds a separate line.
          </td>
        </tr>
      )}
    </>
  );
});

export default function AmendmentEditor({ saleOrderId, editor, onClose, onSaved }) {
  const amd = editor.amd;
  const [date,   setDate]   = useState(amd?.amendmentDate?.slice(0, 10) || todayIso());
  const [reason, setReason] = useState(amd?.reason || "");
  const [ref,    setRef]    = useState(amd?.customerRef || "");
  const [file,   setFile]   = useState(null);
  const [lines,  setLines]  = useState(() => (
    amd?.items?.length
      ? amd.items.map((i) => withKey({ changeSlNo: i.changeSlNo || null, type: i.type, ccCode: i.ccCode || "", itemCode: i.itemCode || "",
          itemName: i.itemName || "", itemDescription: i.itemDescription || "", unit: i.unit || "", orderQty: String(i.orderQty ?? ""),
          rate: String(i.rate ?? ""), gstPercent: String(i.gstPercent ?? "") }))
      : [emptyLine()]));
  const [saving,   setSaving]   = useState(false);
  const [showErrs, setShowErrs] = useState(false);   // typed rows show their errors after the first save attempt
  const [current,  setCurrent]  = useState(null);    // the order as it is now: { lines, totalAmount, ogSaleOrderNo }
  const [revenueCcs, setRevenueCcs] = useState([]);
  const [hoverRow, setHoverRow] = useState(null);    // current item under the mouse → details strip
  const [reading,  setReading]  = useState(false);
  const [waiting,  setWaiting]  = useState(null);    // a read file, while asking: replace or add?
  const [report,   setReport]   = useState(null);    // what the last file brought in
  const excelRef = useRef(null);
  const gridRef = useRef(null);

  useEffect(() => {
    apiRequest({ url: `${EP.AMENDMENTS_OF}/${saleOrderId}/amendment/order-lines`, method: "GET" })
      .then((r) => setCurrent(r.data))
      .catch(() => setCurrent({ lines: [], error: true }));
    apiRequest({ url: EP.REVENUE_CC_LIST, method: "GET" })
      .then((r) => setRevenueCcs(Array.isArray(r.data) ? r.data : []))
      .catch(() => setRevenueCcs([]));
  }, [saleOrderId]);

  const orderLines = useMemo(() => current?.lines || [], [current]);
  const orderMap = useMemo(() => new Map(orderLines.map((o) => [lineId(o), o])), [orderLines]);
  const knownCc = useMemo(
    () => (revenueCcs.length ? new Set([...revenueCcs.map((c) => c.ccCode), ...orderLines.map((o) => o.ccCode).filter(Boolean)]) : new Set()),
    [revenueCcs, orderLines]);
  // a new item starts with the CC most lines of the order have
  const defaultCc = useMemo(() => {
    const n = {};
    orderLines.forEach((o) => { if (o.ccCode) n[o.ccCode] = (n[o.ccCode] || 0) + 1; });
    return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || "";
  }, [orderLines]);
  // same code / name already on the order → show where
  const byText = useMemo(() => {
    const m = new Map();
    orderLines.forEach((o) => {
      if (o.itemCode) m.set(`c|${o.itemCode.trim().toLowerCase()}`, o);
      if (o.itemName) m.set(`n|${o.itemName.trim().toLowerCase()}`, o);
    });
    return m;
  }, [orderLines]);
  const dupOf = (l) => (l.changeSlNo ? null
    : byText.get(`c|${l.itemCode.trim().toLowerCase()}`) || byText.get(`n|${l.itemName.trim().toLowerCase()}`) || null);

  const errors = useMemo(() => checkLines(lines, orderMap, knownCc), [lines, orderMap, knownCc]);
  const badCount = errors.filter((e) => e.length).length;
  const shown = (l, i) => ((showErrs || l.fromFile) && errors[i].length ? errors[i].join(" · ") : "");
  const badShown = lines.filter((l, i) => shown(l, i)).length;
  const changing = useMemo(() => new Set(lines.filter((l) => l.changeSlNo).map(lineId)), [lines]);
  const total = lines.reduce((s, l) => {
    const a = adds(l, l.changeSlNo ? orderMap.get(lineId(l)) : null);
    return { basic: s.basic + a.basic, gst: s.gst + a.gst };
  }, { basic: 0, gst: 0 });

  const setLine = useCallback((key, k, v) => setLines((p) => p.map((l) => (l.key === key ? { ...l, [k]: v } : l))), []);
  const removeLine = useCallback((key) => setLines((p) => {
    const rest = p.filter((l) => l.key !== key);
    return rest.length ? rest : [emptyLine()];
  }), []);
  const asNew = useCallback((key) => setLines((p) => p.map((l) => (l.key === key ? { ...l, problem: undefined, fileSl: undefined } : l))), []);
  const append = (line) => setLines((p) => [...p.filter((l) => !isBlank(l)), withKey(line)]);
  const addFrom = (o) => append({ ...changeLine(o), changeSlNo: null, orderQty: "" });
  const goToError = () => gridRef.current?.querySelector("[data-line-error]")?.scrollIntoView({ block: "center", behavior: "smooth" });

  // ── Excel ──
  const applyFile = (read, replace) => {
    const incoming = read.lines.map(withKey);
    const fromFile = new Set(incoming.filter((l) => l.changeSlNo).map(lineId));
    // "add": a change of the same order line in the file wins over the one in the form
    const keep = replace ? [] : lines.filter((l) => !isBlank(l) && !(l.changeSlNo && fromFile.has(lineId(l))));
    if (keep.length + incoming.length > MAX_LINES) {
      toast.error(`That makes ${keep.length + incoming.length} items. Max ${MAX_LINES} in one amendment.`);
      return;
    }
    setLines([...keep, ...incoming]);
    setReport({ fileName: read.fileName, unchanged: read.unchanged, notes: read.notes,
      changed: incoming.filter((l) => l.changeSlNo).length, added: incoming.filter((l) => !l.changeSlNo).length });
    setWaiting(null);
  };

  const pickExcel = async (f) => {
    if (excelRef.current) excelRef.current.value = "";
    if (!f) return;
    setReading(true);
    try {
      const read = await readAmendmentExcel(f, orderLines);
      if (!read.lines.length) toast.info("Nothing to amend: every row in the file has the same qty and rate as the order.");
      else if (lines.some((l) => !isBlank(l))) setWaiting(read);
      else applyFile(read, true);
    } catch (e) {
      toast.error(e?.message || "Could not read the file");
    } finally { setReading(false); }
  };

  const download = async () => {
    const at = lines.map((l, i) => i).filter((i) => !isBlank(lines[i]));
    try {
      await downloadAmendmentExcel({ orderNo: current.ogSaleOrderNo, orderLines, lines: at.map((i) => lines[i]),
        errors: at.map((i) => errors[i]), ccOptions: revenueCcs });
    } catch (e) { toast.error(e?.message || "Could not make the Excel file"); }
  };

  const save = async (andSubmit) => {
    if (!date) { toast.error("Amendment Date is required"); return; }
    if (!reason.trim()) { toast.error("Reason is required"); return; }
    const filled = lines.filter((l) => !isBlank(l));
    if (!filled.length) { toast.error("Add or change at least one item"); return; }
    if (badCount) {
      setShowErrs(true);
      toast.error(`${badCount} row${badCount === 1 ? " needs" : "s need"} correction`);
      setTimeout(goToError, 50);
      return;
    }

    const fd = new FormData();
    fd.append("amendmentDate", date);
    fd.append("reason", reason.trim());
    fd.append("customerRef", ref.trim());
    fd.append("items", JSON.stringify(filled.map((l) => ({
      changeSlNo: l.changeSlNo || null, type: l.type, itemCode: l.itemCode, itemName: l.itemName, itemDescription: l.itemDescription,
      unit: l.unit, orderQty: String(num(l.orderQty)), rate: String(num(l.rate)), gstPercent: String(num(l.gstPercent)),
      ccCode: l.ccCode || defaultCc,
    }))));
    if (file) fd.append("attachment", file);

    setSaving(true);
    try {
      const r = await apiRequest({
        url: editor.mode === "create" ? `${EP.AMENDMENT_CREATE}/${saleOrderId}/amendment/create` : `${EP.AMENDMENT_EDIT}/${amd.id}`,
        method: editor.mode === "create" ? "POST" : "PUT",
        data: fd,
      });
      const id = r?.data?.id || amd?.id;
      if (andSubmit && id) {
        try {
          const s = await apiRequest({ url: `${EP.AMENDMENT_SUBMIT}/${id}`, method: "POST" });
          toast.success(s.message || "Submitted for approval");
        } catch (e) {
          // it is saved: close the form, or pressing Save again would try to make a second amendment
          toast.error(`Saved as Draft, but not submitted: ${e?.message || "please submit it again"}`);
        }
      } else {
        toast.success(r.message || "Saved as Draft");
      }
      onSaved();
    } catch (e) {
      const more = (e?.data?.errors?.length || 0) - 1;
      toast.error(`${e?.message || "Could not save"}${more > 0 ? ` (and ${more} more)` : ""}`);
    } finally { setSaving(false); }
  };

  const ready = !!current && !current.error;

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !saving) onClose(); }}>
      <DialogContent className="sm:max-w-[min(1700px,97vw)] max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editor.mode === "create" ? "Amend Sale Order — add or change items" : `Edit ${amd.label}`}</DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <label className="text-[12px] text-gray-600">Amendment Date *
            <input type="date" className={`${inp} mt-0.5`} value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className="text-[12px] text-gray-600">Customer Amendment Ref
            <input className={`${inp} mt-0.5`} value={ref} maxLength={100} placeholder="Letter / revised PO no." onChange={(e) => setRef(e.target.value)} />
          </label>
          <label className="text-[12px] text-gray-600 sm:col-span-2">Attachment (client&apos;s letter)
            <input type="file" className="block mt-1 text-[12px]" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            {amd?.attachment && !file && <a href={amd.attachment} target="_blank" rel="noreferrer" className="text-[11.5px] text-blue-600 hover:underline">current file</a>}
          </label>
          <label className="text-[12px] text-gray-600 sm:col-span-4">Reason *
            <textarea className="w-full border border-gray-300 rounded px-2 py-1 text-[12.5px] mt-0.5 outline-none focus:ring-1 focus:ring-blue-300" rows={2}
              value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why is the order being amended?" />
          </label>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[minmax(340px,4fr)_minmax(0,11fr)] gap-3 mt-1">
          {/* LEFT: what the order has now */}
          <div className="rounded-lg border border-[#c4d1df] bg-[#fafcfe] flex flex-col min-h-0">
            <div className="flex items-center gap-2 px-2.5 py-1.5 border-b bg-[#edf4fb] rounded-t-lg">
              <span className="text-[12.5px] font-semibold text-[#1e3a5f]">Current order items</span>
              <span className="text-[11.5px] text-gray-500">{current ? `${orderLines.length} lines` : "loading…"}</span>
              {ready && <span className="ml-auto text-[11.5px] text-gray-700 tabular-nums">₹ {formatAmount(current.totalAmount)}</span>}
            </div>
            <div className="overflow-auto max-h-[52vh]">
              <table className="w-full text-[11.5px]">
                <thead className="sticky top-0 bg-[#f1f5fa] text-gray-600 z-10">
                  <tr>
                    <th className="px-1.5 py-1 text-left font-medium w-10">Sl</th>
                    <th className="px-1.5 py-1 text-left font-medium">Item</th>
                    <th className="px-1.5 py-1 text-right font-medium w-16">Qty</th>
                    <th className="px-1.5 py-1 text-right font-medium w-20">Rate</th>
                    <th className="w-14" />
                  </tr>
                </thead>
                <tbody>
                  {orderLines.map((r) => (
                    <tr key={lineId(r)}
                      onMouseEnter={() => setHoverRow(r)} onMouseLeave={() => setHoverRow((h) => (h === r ? null : h))}
                      className={`border-t border-[#e2e8f0] align-top cursor-default ${hoverRow === r ? "bg-blue-50" : "hover:bg-white"}`}>
                      <td className="px-1.5 py-1 text-gray-500 whitespace-nowrap">
                        {r.type === "boq" ? "B" : "N"}{r.slNo}
                        {r.amendmentNo && <div><AmdBadge label={r.amendmentNo} /></div>}
                        {(r.changedBy || []).map((c) => <div key={c}><AmdBadge label={c} changed /></div>)}
                      </td>
                      <td className="px-1.5 py-1">
                        <div className="text-gray-800">{r.itemCode ? <span className="text-gray-500">{r.itemCode} · </span> : null}{r.itemName}</div>
                        <div className="text-gray-500">{typeLabel(r.type)}{r.unit ? ` · ${r.unit}` : ""}</div>
                      </td>
                      <td className="px-1.5 py-1 text-right tabular-nums">
                        {r.orderQty}
                        {r.billedQty > 0 && <div className="text-[10.5px] text-gray-500">billed {r.billedQty}</div>}
                      </td>
                      <td className="px-1.5 py-1 text-right tabular-nums">{formatAmount(r.rate)}</td>
                      <td className="px-1 py-0.5 whitespace-nowrap">
                        <button type="button" onClick={() => append(changeLine(r))} disabled={changing.has(lineId(r))}
                          title={changing.has(lineId(r)) ? "Already being changed in this amendment" : "Change the qty / rate of this item"} aria-label="Change qty / rate"
                          className="h-6 w-6 inline-flex items-center justify-center rounded text-amber-700 hover:bg-amber-50 disabled:opacity-30">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => addFrom(r)} title="Add a new line like this one (enter the extra qty)" aria-label="Add a line like this"
                          className="h-6 w-6 inline-flex items-center justify-center rounded text-blue-600 hover:bg-blue-50">
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {current?.error && <tr><td colSpan={5} className="px-2 py-2 text-red-600">Could not load the order items. Close this form and open it again.</td></tr>}
                </tbody>
              </table>
            </div>
            {/* details of the hovered line (fixed height so the list doesn't jump) */}
            <div className="px-2.5 py-1.5 border-t text-[11.5px] min-h-[52px] bg-white rounded-b-lg">
              {hoverRow ? (
                <div className="space-y-0.5">
                  <div className="text-gray-800">
                    <b>{typeLabel(hoverRow.type)} Sl. {hoverRow.slNo}</b>
                    {hoverRow.itemCode ? ` · ${hoverRow.itemCode}` : ""} · {hoverRow.itemName}
                  </div>
                  {hoverRow.itemDescription && <div className="text-gray-500 line-clamp-2">{hoverRow.itemDescription}</div>}
                  <div className="text-gray-600 tabular-nums">
                    {hoverRow.orderQty} {hoverRow.unit || ""} × ₹ {formatAmount(hoverRow.rate)} = ₹ {formatAmount(hoverRow.amount)}
                    {" "}+ GST {hoverRow.gstPercent}% ₹ {formatAmount(hoverRow.gstAmount)}
                    {" "}→ <b>₹ {formatAmount(Number(hoverRow.amount) + Number(hoverRow.gstAmount))}</b>
                  </div>
                </div>
              ) : (
                <span className="text-gray-500">
                  Hover a line for its full details. <Pencil className="w-3 h-3 inline" /> changes its qty / rate, <Plus className="w-3 h-3 inline" /> starts a new line from it.
                </span>
              )}
            </div>
          </div>

          {/* RIGHT: the amendment's lines */}
          <div className="min-w-0">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <span className="text-[12.5px] font-semibold text-[#1e3a5f]">New and changed items</span>
              <div className="ml-auto flex items-center gap-1.5">
                <input ref={excelRef} type="file" accept=".xlsx,.xls,.xlsm,.csv" className="hidden" data-testid="amendment-excel"
                  onChange={(e) => pickExcel(e.target.files?.[0])} />
                <button type="button" onClick={download} disabled={!ready} className={smallBtn}
                  title="Excel with the order's items as they are now. Change qty / rate, add new rows, then upload it here">
                  <Download className="w-3.5 h-3.5" /> Download Excel
                </button>
                <button type="button" onClick={() => excelRef.current?.click()} disabled={!ready || reading} className={smallBtn}
                  title="Fill this form from the Excel file. Nothing is saved until you press Save">
                  {reading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileUp className="w-3.5 h-3.5" />} Upload Excel
                </button>
              </div>
            </div>

            {waiting && (
              <div role="alert" className="mb-1.5 flex flex-wrap items-center gap-2 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-[12.5px] text-amber-900">
                <span>{waiting.fileName} has {waiting.lines.length} row{waiting.lines.length === 1 ? "" : "s"}. The form already has items.</span>
                <button type="button" onClick={() => applyFile(waiting, true)} className={smallBtn}>Replace them</button>
                <button type="button" onClick={() => applyFile(waiting, false)} className={smallBtn}>Add to them</button>
                <button type="button" onClick={() => setWaiting(null)} className="text-gray-600 underline">Cancel</button>
              </div>
            )}

            {report && (
              <div className="mb-1.5 rounded border border-[#c4d1df] bg-[#fafcfe] px-3 py-2 text-[12.5px] text-gray-700">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span><CheckCircle2 className="mr-1 inline h-3.5 w-3.5 text-green-600" />{report.fileName}: <b>{report.changed}</b> changed, <b>{report.added}</b> new, {report.unchanged} not changed (skipped)</span>
                  {badShown > 0 && (
                    <button type="button" onClick={goToError} className="font-medium text-red-700 underline">
                      {badShown} row{badShown === 1 ? " needs" : "s need"} correction, show
                    </button>
                  )}
                  <button type="button" onClick={() => setReport(null)} title="Hide" aria-label="Hide" className="ml-auto text-gray-500 hover:text-gray-800"><X className="h-3.5 w-3.5" /></button>
                </div>
                {report.notes.length > 0 && (
                  <ul className="mt-1 max-h-24 list-disc overflow-y-auto pl-5 text-[11.5px] text-amber-800">
                    {report.notes.map((n, i) => <li key={i}>{n}</li>)}
                  </ul>
                )}
              </div>
            )}

            <div ref={gridRef} className="overflow-auto max-h-[52vh]">
              <table className="w-full text-[12.5px] min-w-[1040px]">
                <thead className="sticky top-0 z-10 bg-[#1e3a5f] text-white">
                  <tr>
                    <th className="px-1.5 py-1.5 w-8">#</th>
                    <th className="px-1.5 py-1.5 w-28 text-left">Type</th>
                    <th className="px-1.5 py-1.5 w-24 text-left">CC Code</th>
                    <th className="px-1.5 py-1.5 w-24 text-left">Item Code</th>
                    <th className="px-1.5 py-1.5 text-left min-w-[180px]">Item Name *</th>
                    <th className="px-1.5 py-1.5 text-left w-44">Description</th>
                    <th className="px-1.5 py-1.5 w-16 text-left">Unit</th>
                    <th className="px-1.5 py-1.5 w-28 text-right">Qty *</th>
                    <th className="px-1.5 py-1.5 w-28 text-right">Rate *</th>
                    <th className="px-1.5 py-1.5 w-16 text-right">GST %</th>
                    <th className="px-1.5 py-1.5 w-28 text-right">Adds</th>
                    <th className="w-8" />
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l, i) => (
                    <LineRow key={l.key} l={l} no={i + 1} error={shown(l, i)} order={l.changeSlNo ? orderMap.get(lineId(l)) : undefined}
                      dup={dupOf(l)} ccOptions={revenueCcs} defaultCc={defaultCc} onSet={setLine} onRemove={removeLine} onAsNew={asNew} />
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <button data-shortcut="add-row" type="button" onClick={() => setLines((p) => [...p, emptyLine(p[p.length - 1]?.type || "non-boq")])}
                className="inline-flex items-center gap-1 text-[12.5px] text-blue-600 hover:underline">
                <Plus className="w-3.5 h-3.5" /> Add item
              </button>
              <span className="ml-auto text-[12.5px] text-gray-700 tabular-nums">
                Basic {signed(total.basic)} · GST {signed(total.gst)} · <b>{total.basic + total.gst < 0 ? "Reduces the order by" : "Adds"} ₹ {formatAmount(Math.abs(total.basic + total.gst))}</b>
              </span>
            </div>
            <p className="text-[11.5px] text-gray-500">
              After final approval new items are added at the end of the order and changed items get their new qty / rate. Bills already raised stay as they are.
            </p>
          </div>
        </div>

        <DialogFooter>
          <button type="button" onClick={onClose} disabled={saving}
            className="h-9 px-4 rounded-md border text-[13px] text-gray-700 hover:bg-gray-50 disabled:opacity-50">Cancel</button>
          <button data-shortcut="draft" type="button" onClick={() => save(false)} disabled={saving || !ready}
            className="h-9 px-4 rounded-md border border-[#1e3a5f] text-[13px] text-[#1e3a5f] hover:bg-[#edf4fb] disabled:opacity-50">
            Save as Draft
          </button>
          <button type="button" onClick={() => save(true)} disabled={saving || !ready}
            className="h-9 px-4 rounded-md bg-[#1e3a5f] text-white text-[13px] hover:bg-[#2a5080] disabled:opacity-50 inline-flex items-center gap-1.5">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Save &amp; Submit
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
