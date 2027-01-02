"use client";

// The Amend form of a Sale Order: new items, and changes to items the order already
// has, or deleting them. The list on the left is the order as it will be: any item can
// be dragged to another place there, and that sequence is saved as it is. Nothing moves
// by itself: a changed item keeps its serial number, a new one starts at the end. Rows can be typed, started from an order line, or filled
// from Excel (bulk/amendmentExcel.js). Type and CC of an existing line stay.
//
// Also edits an Approved amendment (mode "revise", or the Draft of such an edit): the form then
// opens with the items that amendment added or changed (`own`), compared with the order as it is now.

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertCircle, CheckCircle2, CornerDownRight, Download, FileUp, GripVertical, Loader2, Pencil, Plus, Send, Trash2, X } from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { apiRequest }    from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { formatAmount }  from "@/helper/numberFormatter";
import { AmdBadge }      from "./AmdBadge";
import { MAX_LINES, TOP, changeLine, downloadAmendmentExcel, isChanged, lineKey as lineId, readAmendmentExcel, same, squash, strictNum, typeLabel } from "./bulk/amendmentExcel";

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
const isBlank = (l) => !l.changeSlNo && !l.problem && !l.placed   // placed: dragged somewhere, so it is meant
  && ["itemCode", "itemName", "itemDescription", "orderQty", "rate"].every((k) => !String(l[k] ?? "").trim());
/** Key of a form line in the sequence: the order line it changes, or its own. */
const keyOf = (l) => (l.changeSlNo ? lineId(l) : `n${l.key}`);
const movedKeys = (list) => new Set(list.filter((l) => l.moved).map(lineId));
const isRising = (a) => a.every((v, i) => !i || a[i - 1] < v);

/** An item of the amendment being edited that is left as it is: shown, not sent. */
const untouched = (l, o) => !!l.own && !l.remove && !l.moved && !!o && !isChanged(l, o);
const seqOf = (label) => Number(String(label || "").replace(/\D/g, "")) || 0;

/** What the row adds to the order: { basic, gst } (for a changed line, the difference). */
const adds = (l, o) => {
  if (l.remove) return o ? { basic: -Number(o.amount || 0), gst: -Number(o.gstAmount || 0) } : { basic: 0, gst: 0 };
  const basic = num(l.orderQty) * num(l.rate);
  const gst = (basic * num(l.gstPercent)) / 100;
  return o ? { basic: basic - Number(o.amount || 0), gst: gst - Number(o.gstAmount || 0) } : { basic, gst };
};

/** One list of messages per line — the same rules as the backend. */
function checkLines(lines, orderMap, knownCc, laterOf) {
  const seen = {};
  return lines.map((l) => {
    if (isBlank(l)) return [];
    if (l.problem) return [l.problem];
    const known = l.changeSlNo ? orderMap.get(lineId(l)) : null;
    if (untouched(l, known)) return [];
    if (known && laterOf(known)) return [`SL ${known.serial} belongs to ${laterOf(known)}. Edit ${laterOf(known)} to change it`];
    if (l.remove) {
      const o = orderMap.get(lineId(l));
      if (!o) return orderMap.size ? ["This item is not on the order"] : [];
      const twice = seen[lineId(l)];
      seen[lineId(l)] = true;
      if (twice) return [`SL ${o.serial} is already changed in another row`];
      return o.billedQty > 0 ? [`SL ${o.serial} cannot be deleted, ${o.billedQty} is already billed`] : [];
    }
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
    const rateOk = figure("Rate", l.rate, rate);

    if (l.changeSlNo) {
      const o = orderMap.get(lineId(l));
      if (!o) return orderMap.size ? ["This item is not on the order"] : [];
      if (seen[lineId(l)]) errs.push(`SL ${o.serial} is already changed in another row`);
      seen[lineId(l)] = true;
      if (qtyOk && qty < o.orderQty && qty < o.billedQty && !same(qty, o.billedQty)) errs.push(`Qty cannot be less than ${o.billedQty}, already billed`);
      if (o.billedQty > 0 && squash(l.itemCode) !== squash(o.itemCode)) errs.push(`Item Code must stay ${o.itemCode || "blank"}, the item is already billed`);
      if (o.billedQty > 0 && squash(l.unit) !== squash(o.unit)) errs.push(`Unit must stay ${o.unit || "blank"}, the item is already billed`);
      if (qtyOk && rateOk && !l.moved && !isChanged(l, o)) errs.push("Nothing is changed yet. Change something or remove this row");
    }
    if (!l.type) errs.push("Choose BOQ or Non-BOQ");
    if (!l.itemName.trim()) errs.push("Item Name is required");
    if (l.itemName.trim().length > 2000) errs.push("Item Name is longer than 2000 characters");
    if (l.itemCode.trim().length > 50) errs.push("Item Code is longer than 50 characters");
    if (l.unit.trim().length > 30) errs.push("Unit is longer than 30 characters");
    if (String(l.gstPercent ?? "").trim()) {
      const g = strictNum(l.gstPercent);
      if (Number.isNaN(g) || g < 0 || g > 100) errs.push("GST % must be 0 to 100");
    } else if (l.changeSlNo) errs.push("GST % is required, type 0 for none");
    if (!l.changeSlNo && l.ccCode && knownCc.size && !knownCc.has(l.ccCode)) errs.push(`CC Code '${l.ccCode}' is not a revenue CC`);
    return errs;
  });
}

const inp = "h-8 w-full border border-gray-300 rounded px-2 text-[12.5px] outline-none focus:ring-1 focus:ring-blue-300 bg-white";
const smallBtn = "inline-flex items-center gap-1.5 h-7 px-2.5 rounded border border-[#3b6ea5] bg-white text-[#3b6ea5] text-[12px] font-medium hover:bg-[#eef4fb] disabled:opacity-40";

const LABELS = { itemCode: "Item Code", itemName: "Item Name", itemDescription: "Description", unit: "Unit" };

const LineRow = memo(function LineRow({ l, no, serial, error, order, dup, ccOptions, defaultCc, onSet, onRemove, onDelete, onAsNew, onAsChange, onPutInPlace, placeText, onGrab }) {
  const a = adds(l, order);
  const bg = error || l.remove ? "bg-red-50" : l.changeSlNo ? "bg-amber-50/60" : no % 2 ? "bg-white" : "bg-[#f5f8fc]";
  const field = (k, extra = {}) => (
    <input className={`${inp} ${extra.right ? "text-right" : ""}`} inputMode={extra.right ? "decimal" : undefined}
      aria-label={extra.label} value={l[k]} onChange={(e) => onSet(l.key, k, e.target.value)} />
  );
  return (
    <>
      <tr className={`${bg} align-top`} data-line-error={error ? "1" : undefined}>
        <td className="px-1 pt-2 text-center text-gray-600 tabular-nums whitespace-nowrap">
          {!l.remove && (
            <span onPointerDown={(e) => onGrab(e, keyOf(l))} title="Drag it to its place in the list on the left"
              className="mr-0.5 inline-block cursor-grab touch-none align-middle text-gray-400 hover:text-gray-700"><GripVertical className="h-3.5 w-3.5" /></span>
          )}
          {serial}
        </td>
        {l.changeSlNo ? (
          <>
            <td className="px-1.5 pt-1.5 text-gray-700">
              <div>{typeLabel(l.type)}</div>
              <span className={`rounded border px-1 text-[10.5px] ${l.remove ? "border-red-200 bg-red-100 text-red-800" : "border-amber-200 bg-amber-50 text-amber-800"}`}>{l.remove ? "delete" : untouched(l, order) ? "no change" : l.moved && !isChanged(l, order || l) ? "moved" : "change"}</span>
            </td>
            <td className="px-1.5 pt-1.5 text-gray-600">{l.ccCode}</td>
            {["itemCode", "itemName", "itemDescription", "unit"].map((k) => {
              if (l.remove) return <td key={k} className="px-2 pt-1.5 text-gray-600 line-through break-words">{l[k]}</td>;
              const fixed = order?.billedQty > 0 && (k === "itemCode" || k === "unit") && squash(l[k]) === squash(order[k]);
              return (
                <td key={k} className="px-1 py-0.5">
                  {fixed ? <div className="px-2 pt-1 text-gray-600 break-words" title="Fixed: the item is already billed">{l[k]}</div> : field(k, { label: LABELS[k] })}
                  {order && squash(l[k]) !== squash(order[k]) && <div className="line-clamp-2 px-1 text-[11px] text-gray-500" title={order[k] || ""}>now {order[k] || "blank"}</div>}
                </td>
              );
            })}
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
          {l.remove ? <div className="px-2 pt-1 text-right text-gray-600 line-through tabular-nums">{l.orderQty}</div> : field("orderQty", { right: true, label: "Qty" })}
          {order && !l.remove && <div className="px-1 text-right text-[11px] text-gray-500 tabular-nums">now {order.orderQty}{order.billedQty ? ` · billed ${order.billedQty}` : ""}</div>}
        </td>
        <td className="px-1 py-0.5">
          {l.remove ? <div className="px-2 pt-1 text-right text-gray-600 line-through tabular-nums">{formatAmount(l.rate)}</div> : field("rate", { right: true, label: "Rate" })}
          {order && !l.remove && <div className="px-1 text-right text-[11px] text-gray-500 tabular-nums">now {formatAmount(order.rate)}</div>}
        </td>
        <td className="px-1 py-0.5">
          {l.remove ? <div className="px-2 pt-1 text-right text-gray-600 tabular-nums">{l.gstPercent}</div> : field("gstPercent", { right: true, label: "GST %" })}
          {order && !same(num(l.gstPercent), Number(order.gstPercent || 0)) && <div className="px-1 text-right text-[11px] text-gray-500 tabular-nums">now {order.gstPercent}</div>}
        </td>
        <td className="px-1.5 pt-2 text-right tabular-nums whitespace-nowrap">{a.basic < 0 ? "−" : ""}{formatAmount(Math.abs(a.basic))}</td>
        <td className="px-1.5 pt-2 text-right tabular-nums whitespace-nowrap">{a.gst < 0 ? "−" : ""}{formatAmount(Math.abs(a.gst))}</td>
        <td className="px-0.5 py-0.5 whitespace-nowrap text-right">
          {order && !l.remove && l.own !== "added" && (
            <button type="button" onClick={() => onDelete(l.key)} disabled={order.billedQty > 0} aria-label="Delete this item"
              title={order.billedQty > 0 ? "Already billed, cannot be deleted" : "Delete this item from the order"}
              className="h-7 w-6 inline-flex items-center justify-center rounded text-red-600 hover:bg-red-50 disabled:opacity-30">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button type="button" onClick={() => onRemove(l.key)} title={l.remove ? "Do not delete this item" : l.own === "added" ? "Delete this item from the order" : l.own ? "Leave this item as it is now" : "Take this row out of the amendment"} aria-label="Remove this row"
            className="h-7 w-6 inline-flex items-center justify-center rounded text-gray-400 hover:text-red-600 hover:bg-red-50">
            <X className="w-4 h-4" />
          </button>
        </td>
      </tr>
      {error && (
        <tr className={bg}>
          <td />
          <td colSpan={12} className="px-1.5 pb-1.5 text-[11.5px] text-red-700">
            <AlertCircle className="mr-1 inline h-3.5 w-3.5" />{error}
            {l.canChange && (
              <button type="button" onClick={() => onAsChange(l.key)} className="ml-2 font-medium text-blue-700 underline">Change SL {l.fileSl}</button>
            )}
            {l.problem && (
              <button type="button" onClick={() => onAsNew(l.key)} className="ml-2 font-medium text-blue-700 underline">Add it as a new item</button>
            )}
          </td>
        </tr>
      )}
      {(l.remove || placeText) && (
        <tr className={bg}>
          <td />
          <td colSpan={12} className="px-1.5 pb-1.5 text-[11.5px] text-gray-700">
            {l.remove ? (
              <button type="button" onClick={() => onPutInPlace(lineId(l), l.type)} className="font-medium text-blue-700 underline">Put another item in this place</button>
            ) : (
              <><CornerDownRight className="mr-1 inline h-3.5 w-3.5" />{placeText}</>
            )}
          </td>
        </tr>
      )}
      {!error && dup && (
        <tr className={bg}>
          <td />
          <td colSpan={12} className="px-1.5 pb-1 text-[11px] text-amber-700">
            Already on the order as SL {dup.serial}{dup.amendmentNo ? ` (${dup.amendmentNo})` : ""}: qty {dup.orderQty} @ {formatAmount(dup.rate)}. This adds a separate line.
          </td>
        </tr>
      )}
    </>
  );
});

/** The form's lines after a row button of the Items table: { action, type, slNo }. */
function startWith(lines, { action, type, slNo }, order) {
  const o = order.lines.find((x) => x.type === type && x.slNo === slNo);
  if (!o || lines.some((l) => l.changeSlNo && lineId(l) === lineId(o))) return lines;      // or already in this amendment
  return [...lines.filter((l) => !isBlank(l)), withKey({ ...changeLine(o), ...(action === "delete" && { remove: true }) })];
}

/** Editing an approved amendment: the items it added or changed are in the form from the start. */
function withOwn(lines, label, order) {
  const has = new Map(lines.filter((l) => l.changeSlNo).map((l) => [lineId(l), l]));
  const kind = (o) => (o.amendmentNo === label ? "added" : (o.changedBy || []).includes(label) ? "changed" : undefined);
  const marked = lines.filter((l) => !isBlank(l)).map((l) => {
    const o = l.changeSlNo && order.lines.find((x) => lineId(x) === lineId(l));
    return o && kind(o) ? { ...l, own: kind(o) } : l;
  });
  const rest = order.lines.filter((o) => kind(o) && !has.has(lineId(o))).map((o) => withKey({ ...changeLine(o), own: kind(o) }));
  const all = [...marked, ...rest];
  return all.length ? all : [emptyLine()];
}

/** The form as it opens: its lines, and the saved sequence (new items named by their row there). */
function openWith(amd) {
  if (!amd?.items?.length) return { lines: [emptyLine()], arranged: null };
  const bySl = new Map();
  const lines = amd.items.map((i) => {
    const l = withKey({ changeSlNo: i.changeSlNo || null, type: i.type, ccCode: i.ccCode || "", itemCode: i.itemCode || "",
      itemName: i.itemName || "", itemDescription: i.itemDescription || "", unit: i.unit || "", remove: i.remove || undefined,
      moved: i.moved || undefined, orderQty: String((i.remove ? i.oldQty : i.orderQty) ?? ""), rate: String(i.rate ?? ""), gstPercent: String(i.gstPercent ?? "") });
    bySl.set(`new|${i.slNo}`, keyOf(l));
    return l;
  });
  return { lines, arranged: amd.sequence ? amd.sequence.map((k) => bySl.get(k) || k) : null };
}

export default function AmendmentEditor({ saleOrderId, editor, onClose, onSaved }) {
  const amd = editor.amd;
  const revising = editor.mode === "revise";
  const editsApproved = revising || !!amd?.editOf;
  const [date,   setDate]   = useState(amd?.amendmentDate?.slice(0, 10) || todayIso());
  const [reason, setReason] = useState(amd?.reason || "");
  const [ref,    setRef]    = useState(amd?.customerRef || "");
  const [file,   setFile]   = useState(null);
  const [opened] = useState(() => openWith(revising ? null : amd));
  const [entered,  setLines]    = useState(opened.lines);
  const [arranged, setArranged] = useState(opened.arranged);   // keys as dragged; null = not touched
  const [dragging, setDragging] = useState(null);              // key being dragged
  const [dropAt,   setDropAt]   = useState(null);              // { key, after }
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
  const listRef = useRef(null);

  useEffect(() => {
    apiRequest({ url: `${EP.AMENDMENTS_OF}/${saleOrderId}/amendment/order-lines`, method: "GET" })
      .then((r) => {
        setCurrent(r.data);
        const { start } = editor;                  // a row button of the Items table opened this form
        if (start) setLines((p) => startWith(p, start, r.data));
        if (editsApproved) setLines((p) => withOwn(p, amd.label, r.data));
      })
      .catch(() => setCurrent({ lines: [], error: true }));
    apiRequest({ url: EP.REVENUE_CC_LIST, method: "GET" })
      .then((r) => setRevenueCcs(Array.isArray(r.data) ? r.data : []))
      .catch(() => setRevenueCcs([]));
  }, [saleOrderId, editor, editsApproved, amd?.label]);

  const orderLines = useMemo(() => current?.lines || [], [current]);
  const goneLines = useMemo(() => current?.removedLines || [], [current]);     // deleted earlier, number still free
  const orderMap = useMemo(() => new Map(orderLines.map((o) => [lineId(o), o])), [orderLines]);
  const placeMap = useMemo(() => new Map([...orderLines, ...goneLines].map((o) => [lineId(o), o])), [orderLines, goneLines]);
  // every item of the order and every new one, in the sequence they will have
  const newKeys = entered.filter((l) => !l.changeSlNo).map(keyOf).join();
  const sequence = useMemo(() => {
    const base = [...placeMap.values()].sort((a, b) => a.serial - b.serial).map(lineId);
    const added = newKeys ? newKeys.split(",") : [];
    const known = new Set([...base, ...added]);
    const out = (arranged || base).filter((k) => known.has(k));
    const has = new Set(out);
    return [...out, ...base.filter((k) => !has.has(k)), ...added.filter((k) => !has.has(k))];
  }, [arranged, placeMap, newKeys]);
  const lines = useMemo(() => {
    const at = new Map(sequence.map((k, n) => [k, n]));
    return [...entered].sort((a, b) => (at.get(keyOf(a)) ?? 0) - (at.get(keyOf(b)) ?? 0));
  }, [entered, sequence]);
  const lineOf = new Map(lines.map((l) => [keyOf(l), l]));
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

  // the later amendment an item belongs to: it is changed there, not in an edit of an earlier one
  const laterOf = useCallback((o) => {
    if (!editsApproved || !o) return undefined;
    return [...(o.changedBy || []), o.amendmentNo].filter((x) => seqOf(x) > amd.seq).sort((a, b) => seqOf(b) - seqOf(a))[0];
  }, [editsApproved, amd]);
  const errors = useMemo(() => checkLines(lines, orderMap, knownCc, laterOf), [lines, orderMap, knownCc, laterOf]);
  const badCount = errors.filter((e) => e.length).length;
  const shown = (l, i) => ((showErrs || l.fromFile) && errors[i].length ? errors[i].join(" · ") : "");
  const badShown = lines.filter((l, i) => shown(l, i)).length;
  const changing = useMemo(() => new Set(lines.filter((l) => l.changeSlNo).map(lineId)), [lines]);
  // the number every item will have: a deleted one keeps its own, unless a new item comes right under it
  const numbers = new Map();
  let last = 0;
  sequence.forEach((k, n) => {
    const follower = lineOf.get(sequence[n + 1]);
    const crossed = placeMap.get(k)?.removedBy || lineOf.get(k)?.remove;
    const taken = !!crossed && !!follower && !follower.changeSlNo && !isBlank(follower);
    if (!taken) last += 1;
    numbers.set(k, { no: taken ? last + 1 : last, taken });
  });
  const placeText = (l) => {
    const k = keyOf(l), { no } = numbers.get(k) || {};
    if (l.moved) return `Moved from SL ${orderMap.get(k)?.serial ?? ""} to SL ${no}.`;
    if (!l.changeSlNo && numbers.get(sequence[sequence.indexOf(k) - 1])?.taken) return `Takes SL ${no}, in place of the deleted item.`;
    return undefined;
  };
  const total = lines.reduce((s, l) => {
    const a = adds(l, l.changeSlNo ? orderMap.get(lineId(l)) : null);
    return { basic: s.basic + a.basic, gst: s.gst + a.gst };
  }, { basic: 0, gst: 0 });

  const setLine = useCallback((key, k, v) => setLines((p) => p.map((l) => (l.key === key ? { ...l, [k]: v } : l))), []);
  const latest = useRef(null);                                 // for removeLine and grab, so they stay the same while typing
  const putBack = useCallback((line) => {                      // a dragged item: back to its own place
    if (!line?.moved) return;
    const { entered, sequence, placeMap } = latest.current;
    const id = lineId(line), moved = movedKeys(entered);
    const rest = sequence.filter((k) => k !== id);
    const next = rest.findIndex((k) => placeMap.has(k) && !moved.has(k) && placeMap.get(k).serial > placeMap.get(id).serial);
    rest.splice(next < 0 ? rest.length : next, 0, id);
    setArranged(rest);
  }, []);
  const deleteLine = useCallback((key) => {                    // the order's item of this row is to be deleted
    const { entered, placeMap } = latest.current;
    const line = entered.find((l) => l.key === key);
    const o = line && placeMap.get(lineId(line));
    if (!o) return;
    if (o.billedQty > 0) { toast.error(`SL ${o.serial} cannot be deleted, ${o.billedQty} is already billed`); return; }
    putBack(line);
    setLines((p) => p.map((l) => (l.key === key ? { ...changeLine(o), key, own: l.own, remove: true } : l)));
  }, [putBack]);
  const removeLine = useCallback((key) => {
    const line = latest.current.entered.find((l) => l.key === key);
    if (line?.own && line.remove) {                            // "do not delete": back in the form as it is
      setLines((p) => p.map((l) => (l.key === key ? { ...l, remove: undefined } : l)));
      return;
    }
    if (line?.own === "added") { deleteLine(key); return; }
    putBack(line);
    setLines((p) => {
      const rest = p.filter((l) => l.key !== key);
      return rest.length ? rest : [emptyLine()];
    });
  }, [deleteLine, putBack]);
  const asNew = useCallback((key) => setLines((p) => p.map((l) => (l.key === key ? { ...l, problem: undefined, canChange: undefined, fileSl: undefined } : l))), []);
  const asChange = useCallback((key) => setLines((p) => p.map((l) => {
    const o = l.key === key ? orderMap.get(l.canChange) : null;
    if (!o) return l;
    const typed = Object.fromEntries(["itemCode", "itemName", "itemDescription", "unit", "orderQty", "rate", "gstPercent"]
      .filter((k) => String(l[k] ?? "").trim()).map((k) => [k, l[k]]));
    return { ...changeLine(o), ...typed, key, fromFile: true };
  })), [orderMap]);
  const append = (line) => setLines((p) => [...p.filter((l) => !isBlank(l)), withKey(line)]);
  const putInPlace = useCallback((place, type) => {
    const line = { ...emptyLine(type), placed: true };
    const next = [...sequence];
    next.splice(next.indexOf(place) + 1, 0, keyOf(line));
    setArranged(next);
    setLines((p) => [...p.filter((l) => !isBlank(l)), line]);
  }, [sequence]);

  // ── dragging ──
  const canDrag = (k) => !placeMap.get(k)?.removedBy && !lineOf.get(k)?.remove && !laterOf(placeMap.get(k));
  const move = (key, target, after) => {
    if (!key || key === target || !canDrag(key)) return;
    const next = sequence.filter((k) => k !== key);
    next.splice(next.indexOf(target) + (after ? 1 : 0), 0, key);
    if (next.join() === sequence.join()) return;
    let list = entered.filter((l) => !isBlank(l) || keyOf(l) === key);
    const order = orderMap.get(key);
    if (!order) list = list.map((l) => (keyOf(l) === key ? { ...l, placed: true } : l));
    else if (list.some((l) => keyOf(l) === key)) list = list.map((l) => (keyOf(l) === key ? { ...l, moved: true } : l));
    else list = [...list, withKey({ ...changeLine(order), moved: true })];
    // an item dragged back among its old neighbours is not moved any more
    const moved = movedKeys(list);
    list = list.map((l) => {
      if (!l.moved) return l;
      const id = lineId(l);
      if (!isRising(next.filter((k) => placeMap.has(k) && (k === id || !moved.has(k))).map((k) => placeMap.get(k).serial))) return l;
      moved.delete(id);
      return l.own || isChanged(l, orderMap.get(id)) ? { ...l, moved: undefined } : null;
    }).filter(Boolean);
    setArranged(next);
    setLines(list.length ? list : [emptyLine()]);
  };
  useEffect(() => { latest.current = { entered, sequence, placeMap, move }; });
  const step = (key, by) => {
    const to = sequence[sequence.indexOf(key) + by];
    if (to) move(key, to, by > 0);
  };
  // Pointer events, not the browser's own drag and drop: works with touch, and the list scrolls at its edges.
  const grab = useCallback((e, key) => {
    if (e.button !== 0) return;
    e.preventDefault();                                        // no text or cell selection
    const from = { x: e.clientX, y: e.clientY };
    let at = from, on = false, target = null;
    const look = () => {
      const row = document.elementFromPoint(at.x, at.y)?.closest("tr[data-seq]");
      if (!row) return;
      const box = row.getBoundingClientRect();
      const next = { key: row.dataset.seq, after: at.y > box.top + box.height / 2 };
      if (target?.key === next.key && target.after === next.after) return;
      target = next;
      setDropAt(next);
    };
    const moveTo = (ev) => {
      at = { x: ev.clientX, y: ev.clientY };
      if (!on && Math.hypot(at.x - from.x, at.y - from.y) < 5) return;
      if (!on) { on = true; setDragging(key); }
      look();
    };
    const scroll = setInterval(() => {
      const list = listRef.current;
      if (!on || !list) return;
      const box = list.getBoundingClientRect();
      const by = at.y < box.top + 45 ? -10 : at.y > box.bottom - 25 ? 10 : 0;
      if (by) { list.scrollTop += by; look(); }
    }, 25);
    const finish = (put) => {
      clearInterval(scroll);
      window.removeEventListener("pointermove", moveTo);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", esc, true);
      setDragging(null);
      setDropAt(null);
      if (put && on && target) latest.current.move(key, target.key, target.after);
    };
    const up = () => finish(true);
    const cancel = () => finish(false);
    const esc = (ev) => { if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); finish(false); } };
    window.addEventListener("pointermove", moveTo);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", esc, true);
  }, []);
  // anywhere on a row with the mouse; with a finger only its handle, or the list could not be scrolled
  const grabRow = (e, key) => {
    const button = e.target.closest("button");
    if (button && !button.dataset.grip) return;
    if (e.pointerType !== "mouse" && !button) return;
    grab(e, key);
    button?.focus();
  };
  const addFrom = (o) => append({ ...changeLine(o), changeSlNo: null, orderQty: "" });
  const goToError = () => gridRef.current?.querySelector("[data-line-error]")?.scrollIntoView({ block: "center", behavior: "smooth" });

  // ── Excel ──
  // Excel says where new items go (`under`), never where the order's own items are: what was dragged stays.
  const applyFile = (read, replace) => {
    const incoming = read.lines.map(withKey);
    const inFile = new Map(incoming.filter((l) => l.changeSlNo).map((l) => [lineId(l), l]));
    const keep = [];
    entered.forEach((l) => {
      const same = l.changeSlNo && inFile.get(lineId(l));
      if (same) { same.moved = l.moved; same.own = l.own; }    // the file's change wins, the place stays
      else if (l.own && replace) keep.push(withKey({ ...changeLine(orderMap.get(lineId(l))), moved: l.moved, own: l.own }));
      else if (l.moved && replace) keep.push(withKey({ ...changeLine(orderMap.get(lineId(l))), moved: true }));
      else if (!replace && !isBlank(l)) keep.push(l);
    });
    if (keep.length + incoming.length > MAX_LINES) {
      toast.error(`That makes ${keep.length + incoming.length} items. Max ${MAX_LINES} in one amendment.`);
      return;
    }
    const kept = new Set(keep.map(keyOf));
    const next = sequence.filter((k) => placeMap.has(k) || kept.has(k));
    const lastUnder = {};
    incoming.forEach((l) => {
      if (l.changeSlNo) return;
      const under = lastUnder[l.under] || l.under;
      if (!under) { next.push(keyOf(l)); return; }
      let at = under === TOP ? 0 : next.indexOf(under) + 1;
      while (!lastUnder[l.under] && placeMap.get(next[at])?.removedBy) at += 1;      // a free number of a deleted item is used first
      next.splice(at, 0, keyOf(l));
      lastUnder[l.under] = keyOf(l);
    });
    setArranged(next);
    setLines([...keep, ...incoming]);
    setReport({ fileName: read.fileName, unchanged: read.unchanged, notes: read.notes,
      changed: incoming.filter((l) => l.changeSlNo && !l.remove).length, deleted: incoming.filter((l) => l.remove).length, added: incoming.filter((l) => !l.changeSlNo).length });
    setWaiting(null);
  };

  const pickExcel = async (f) => {
    if (excelRef.current) excelRef.current.value = "";
    if (!f) return;
    setReading(true);
    try {
      const read = await readAmendmentExcel(f, orderLines, sequence.filter((k) => orderMap.has(k)));
      if (!read.lines.length) toast.info("Nothing to amend: every row in the file is the same as the order.");
      else if (lines.some((l) => !isBlank(l) && !untouched(l, orderMap.get(lineId(l))))) setWaiting(read);
      else applyFile(read, true);
    } catch (e) {
      toast.error(e?.message || "Could not read the file");
    } finally { setReading(false); }
  };

  const download = async () => {
    const at = lines.map((l, i) => i).filter((i) => !isBlank(lines[i]));
    try {
      await downloadAmendmentExcel({ orderNo: current.ogSaleOrderNo, orderLines, sequence, keyOf, lines: at.map((i) => lines[i]),
        errors: at.map((i) => errors[i]), ccOptions: revenueCcs });
    } catch (e) { toast.error(e?.message || "Could not make the Excel file"); }
  };

  const save = async (andSubmit) => {
    if (!date) { toast.error("Amendment Date is required"); return; }
    if (!reason.trim()) { toast.error("Reason is required"); return; }
    const filled = lines.filter((l) => !isBlank(l) && !untouched(l, orderMap.get(lineId(l))));
    if (!filled.length && !editsApproved) { toast.error("Add or change at least one item"); return; }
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
      ccCode: l.ccCode || defaultCc, remove: !!l.remove, moved: !!l.moved,
    }))));
    const index = new Map(filled.map((l, i) => [keyOf(l), l.changeSlNo ? keyOf(l) : `new|${i}`]));
    fd.append("sequence", JSON.stringify(sequence.map((k) => index.get(k) || (placeMap.has(k) ? k : null)).filter(Boolean)));
    if (file) fd.append("attachment", file);

    setSaving(true);
    try {
      const r = await apiRequest({
        url: editor.mode === "create" ? `${EP.AMENDMENT_CREATE}/${saleOrderId}/amendment/create`
          : revising ? `${EP.AMENDMENT_REVISE}/${amd.id}` : `${EP.AMENDMENT_EDIT}/${amd.id}`,
        method: editor.mode === "edit" ? "PUT" : "POST",
        data: fd,
      });
      const id = r?.data?.id || (revising ? null : amd?.id);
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
          <DialogTitle>{editor.mode === "create" ? "Amend Sale Order — add, change or delete items" : `Edit ${amd.label}`}</DialogTitle>
          {editsApproved && (
            <p className="text-[12.5px] text-gray-600">It stays {amd.label}. The order keeps its present items until this edit is approved by the same approvers.</p>
          )}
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
          {/* LEFT: the order as it will be — drag to arrange */}
          <div className="rounded-lg border border-[#c4d1df] bg-[#fafcfe] flex flex-col min-h-0">
            <div className="flex items-center gap-2 px-2.5 py-1.5 border-b bg-[#edf4fb] rounded-t-lg">
              <span className="text-[12.5px] font-semibold text-[#1e3a5f]">Order after this amendment</span>
              <span className="text-[11.5px] text-gray-500">{current ? `${orderLines.length} items now` : "loading…"}</span>
              {ready && <span className="ml-auto text-[11.5px] text-gray-700 tabular-nums">₹ {formatAmount(current.totalAmount)}</span>}
            </div>
            <div className="px-2.5 py-1 border-b bg-white text-[11.5px] text-gray-600"><GripVertical className="mr-0.5 inline h-3.5 w-3.5" />Drag an item to its place. It is saved in this sequence.</div>
            <div ref={listRef} className={`overflow-auto max-h-[52vh] ${dragging ? "cursor-grabbing" : ""}`}>
              {/* data-grid off: dragging here moves an item, it does not select cells */}
              <table className="w-full select-none text-[11.5px]" data-grid="off">
                <thead className="sticky top-0 bg-[#f1f5fa] text-gray-600 z-10">
                  <tr>
                    <th className="px-1.5 py-1 text-left font-medium w-14">SL</th>
                    <th className="px-1.5 py-1 text-left font-medium">Item</th>
                    <th className="px-1.5 py-1 text-right font-medium w-16">Qty</th>
                    <th className="px-1.5 py-1 text-right font-medium w-20">Rate</th>
                    <th className="w-20" />
                  </tr>
                </thead>
                <tbody>
                  {ready && sequence.map((k) => {
                    const r = placeMap.get(k), l = lineOf.get(k), v = l || r;
                    if (!v) return null;
                    const gone = r?.removedBy, crossed = gone || l?.remove, grabbable = canDrag(k);
                    const line = dropAt?.key === k && dragging && dragging !== k ? (dropAt.after ? "shadow-[inset_0_-3px_0_#2563eb]" : "shadow-[inset_0_3px_0_#2563eb]") : "";
                    return (
                      <tr key={k} data-seq={k} onPointerDown={grabbable ? (e) => grabRow(e, k) : undefined}
                        onMouseEnter={() => setHoverRow(gone ? null : r || null)} onMouseLeave={() => setHoverRow(null)}
                        className={`border-t border-[#e2e8f0] align-top ${line} ${dragging === k ? "opacity-40" : ""} ${grabbable ? "cursor-grab" : ""} ${crossed ? "bg-gray-100 text-gray-500" : !r ? "bg-purple-50" : l ? "bg-amber-50" : hoverRow === r ? "bg-blue-50" : ""}`}>
                        <td className="px-1 py-1 text-gray-600 whitespace-nowrap tabular-nums">
                          {grabbable ? (
                            <button type="button" data-grip="1" aria-label={`Move ${v.itemName || "new item"}: arrow keys up and down`} title="Drag, or use the up / down arrow keys"
                              onKeyDown={(e) => { if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); step(k, e.key === "ArrowUp" ? -1 : 1); } }}
                              className="cursor-grab touch-none align-middle text-gray-400 hover:text-gray-700"><GripVertical className="h-3.5 w-3.5" /></button>
                          ) : <span className="inline-block w-3.5" />}
                          {numbers.get(k)?.no}
                          {r?.amendmentNo && <div><AmdBadge label={r.amendmentNo} /></div>}
                          {(r?.changedBy || []).map((c) => <div key={c}><AmdBadge label={c} action="Changed" /></div>)}
                        </td>
                        <td className="px-1.5 py-1">
                          <div className={crossed ? "line-through" : "text-gray-800"}>{v.itemCode ? <span className="text-gray-500">{v.itemCode} · </span> : null}{v.itemName || (r ? "" : <i className="text-gray-500">New item</i>)}</div>
                          <div className="text-gray-500">
                            {typeLabel(v.type)}{v.unit ? ` · ${v.unit}` : ""}
                            {gone ? ` · deleted by ${gone}` : l?.remove ? " · to be deleted" : !r ? " · new" : l?.moved ? ` · moved, was SL ${r.serial}` : l && !untouched(l, r) ? " · changed" : ""}
                          </div>
                        </td>
                        <td className="px-1.5 py-1 text-right tabular-nums">
                          {gone ? "" : v.orderQty}
                          {r?.billedQty > 0 && <div className="text-[10.5px] text-gray-500">billed {r.billedQty}</div>}
                        </td>
                        <td className="px-1.5 py-1 text-right tabular-nums">{gone ? "" : formatAmount(num(v.rate))}</td>
                        <td className="px-1 py-0.5 whitespace-nowrap text-right">
                          {r && !gone && (
                            <>
                              <button type="button" onClick={() => append(changeLine(r))} disabled={changing.has(k) || !!laterOf(r)}
                                title={laterOf(r) ? `Edit ${laterOf(r)} to change this item` : changing.has(k) ? "Already in this amendment" : "Change this item (it keeps its serial number)"} aria-label="Change this item"
                                className="h-6 w-6 inline-flex items-center justify-center rounded text-amber-700 hover:bg-amber-50 disabled:opacity-30">
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button type="button" onClick={() => (l ? deleteLine(l.key) : append({ ...changeLine(r), remove: true }))} disabled={!!l?.remove || r.billedQty > 0 || !!laterOf(r)}
                                title={laterOf(r) ? `Edit ${laterOf(r)} to delete this item` : r.billedQty > 0 ? "Already billed, cannot be deleted" : "Delete this item from the order"} aria-label="Delete this item"
                                className="h-6 w-6 inline-flex items-center justify-center rounded text-red-600 hover:bg-red-50 disabled:opacity-30">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                              <button type="button" onClick={() => addFrom(r)} title="Copy as a new item (enter the extra qty)" aria-label="Add a line like this"
                                className="h-6 w-6 inline-flex items-center justify-center rounded text-blue-600 hover:bg-blue-50">
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {current?.error && <tr><td colSpan={5} className="px-2 py-2 text-red-600">Could not load the order items. Close this form and open it again.</td></tr>}
                </tbody>
              </table>
            </div>
            {/* details of the hovered line (fixed height so the list doesn't jump) */}
            <div className="px-2.5 py-1.5 border-t text-[11.5px] min-h-[52px] bg-white rounded-b-lg">
              {hoverRow ? (
                <div className="space-y-0.5">
                  <div className="text-gray-800">
                    <b>SL {hoverRow.serial} · {typeLabel(hoverRow.type)}</b>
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
                  Hover a line for its full details. <Pencil className="w-3 h-3 inline" /> changes it, <Trash2 className="w-3 h-3 inline" /> deletes it, <Plus className="w-3 h-3 inline" /> copies it as a new item.
                </span>
              )}
            </div>
          </div>

          {/* RIGHT: the amendment's lines */}
          <div className="min-w-0">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <span className="text-[12.5px] font-semibold text-[#1e3a5f]">{editsApproved ? `Items of ${amd.label}` : "New and changed items"}</span>
              <div className="ml-auto flex items-center gap-1.5">
                <input ref={excelRef} type="file" accept=".xlsx,.xls,.xlsm,.csv" className="hidden" data-testid="amendment-excel"
                  onChange={(e) => pickExcel(e.target.files?.[0])} />
                <button type="button" onClick={download} disabled={!ready} className={smallBtn}
                  title="Excel with the order's items as they are now. Change items, add new rows, then upload it here">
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
                  <span><CheckCircle2 className="mr-1 inline h-3.5 w-3.5 text-green-600" />{report.fileName}: <b>{report.changed}</b> changed, <b>{report.added}</b> new, <b>{report.deleted}</b> deleted, {report.unchanged} not changed (skipped)</span>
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
              <table className="w-full table-fixed text-[12.5px] min-w-[1000px]">
                <thead className="sticky top-0 z-10 bg-[#3b6ea5] text-white">
                  <tr>
                    <th className="px-1.5 py-1.5 w-12" title="Serial number in the order">SL</th>
                    <th className="px-1.5 py-1.5 w-[84px] text-left">Type</th>
                    <th className="px-1.5 py-1.5 w-16 text-left">CC Code</th>
                    <th className="px-1.5 py-1.5 w-20 text-left">Item Code</th>
                    <th className="px-1.5 py-1.5 text-left">Item Name *</th>
                    <th className="px-1.5 py-1.5 text-left w-24">Description</th>
                    <th className="px-1.5 py-1.5 w-12 text-left">Unit</th>
                    <th className="px-1.5 py-1.5 w-24 text-right">Qty *</th>
                    <th className="px-1.5 py-1.5 w-24 text-right">Rate *</th>
                    <th className="px-1.5 py-1.5 w-14 text-right">GST %</th>
                    <th className="px-1.5 py-1.5 w-24 text-right" title="What this row adds to the order, before GST">Basic</th>
                    <th className="px-1.5 py-1.5 w-20 text-right" title="GST this row adds to the order">GST</th>
                    <th className="w-14" />
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l, i) => (
                    <LineRow key={l.key} l={l} no={i + 1} serial={numbers.get(keyOf(l))?.no} placeText={placeText(l)} error={shown(l, i)} order={l.changeSlNo ? orderMap.get(lineId(l)) : undefined}
                      dup={dupOf(l)} ccOptions={revenueCcs} defaultCc={defaultCc} onSet={setLine} onRemove={removeLine} onDelete={deleteLine} onAsNew={asNew} onAsChange={asChange}
                      onPutInPlace={putInPlace} onGrab={grab} />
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
              After final approval changed items keep their serial number, unless you drag them, and a deleted item stays crossed out at its number unless a new item is put right under it. Bills already raised stay as they are.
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
