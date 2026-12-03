"use client";

// "Upload item rows" inside the Sale Claim / Sale Certified / Uncertified
// create form. The grid is already filled from the Sale Order / Claim Bill /
// Certified Bill, so each Excel row is MATCHED to a grid line and fills only
// the columns the user can type in the form. Everything else (rate, unit,
// amounts, defaults) stays as the form computed it.
//
//  • Any subset of the columns is fine — even one column.
//  • No SL No / Item Code / Item Name column → rows fill the lines in order.
//  • Headers match loosely; unknown columns and bad values are reported per
//    row, and only the good rows are applied.

import { useRef, useState } from "react";
import { toast } from "sonner";
import { FileUp, Download, X, CheckCircle2, AlertCircle, AlertTriangle } from "lucide-react";
import { formatQtyDisplay } from "@/helper/numberFormatter";
import { parseItemRowsFile, downloadItemRowsTemplate, norm } from "./billingBulkFile";

const NUM_RE = /^-?\d+(\.\d+)?$/;
const typeOf = (v) => {
  const k = norm(v);
  if (!k) return null;
  if (["boq", "boqitem", "b"].includes(k)) return "boq";
  if (["nonboq", "non", "nboq", "normal", "item", "items", "regular", "nb"].includes(k)) return "non-boq";
  return "bad";
};

/** Same order of checks as the backend's match_line, but SL No = the SL shown in the grid. */
function matchRow(r, lines, found) {
  const t = typeOf(r.itemType);
  if (t === "bad") return { err: `Item Type '${r.itemType}' must be BOQ or Non-BOQ`, field: "itemType" };
  let cands = lines.map((_, i) => i).filter((i) => !t || lines[i].type === t);
  const slRaw = String(r.slNo ?? "").trim().replace(/\.0+$/, "");
  const code = norm(r.itemCode);
  const name = norm(r.itemName);
  if (!slRaw && !code && !name) {
    if (!found.some((k) => ["slNo", "itemCode", "itemName"].includes(k))) return { byOrder: true };
    return { err: "Give SL No, Item Code or Item Name to say which line this row is for", field: "itemCode" };
  }
  if (slRaw) {
    if (!/^\d+$/.test(slRaw)) return { err: `SL No '${r.slNo}' is not a whole number`, field: "slNo" };
    const sl = Number(slRaw);
    // with Item Type: the line's SL within that type (typeSl, else its position); without: the SL shown in the grid
    cands = t ? cands.filter((i, n) => (lines[i].typeSl ?? n + 1) === sl) : cands.filter((i) => lines[i].gridSl === sl);
    if (!cands.length) return { err: `SL No ${sl} is not in the grid`, field: "slNo" };
  }
  if (code) {
    const by = cands.filter((i) => [norm(lines[i].itemCode), norm(lines[i].itemDisplayCode)].includes(code));
    if (!by.length) return { err: `Item Code '${r.itemCode}' is not in the grid${slRaw ? ` at SL ${slRaw}` : ""}`, field: "itemCode" };
    cands = by;
  }
  if (name && (cands.length > 1 || (!slRaw && !code))) {
    const by = cands.filter((i) => norm(lines[i].itemName) === name);
    if (!by.length && !slRaw && !code) return { err: `Item Name '${r.itemName}' is not in the grid`, field: "itemName" };
    cands = by.length ? by : cands;
  }
  if (cands.length > 1) return { err: `Matches ${cands.length} lines — add SL No or Item Type`, field: "slNo" };
  return { idx: cands[0] };
}

function checkValue(col, raw) {
  const s = String(raw ?? "").replace(/[,₹%\s]/g, "");
  if (!col.num) return { v: String(raw ?? "").trim() };
  if (s === "") return { skip: true };
  if (!NUM_RE.test(s)) return { err: `${col.header} '${raw}' is not a number` };
  const n = Number(s);
  if (n < 0 && !col.allowNegative) return { err: `${col.header} cannot be negative` };
  if (col.max !== undefined && n > col.max) return { err: `${col.header} cannot be more than ${col.max}` };
  return { v: s };
}

/**
 * props:
 *  columns     — [{key, header, width, num?, allowNegative?, max?, aliases}] : line pointer + editable columns
 *  valueKeys   — keys of `columns` that are written into the grid
 *  ignoreKeys  — known columns that are accepted but not used (not reported as unknown)
 *  lines       — grid lines: {type, gridSl, typeSl?, itemCode, itemDisplayCode, itemName, ...current values by key}
 *  onApply(updates) — updates: [{ index, values: {key: string} }]
 *  disabled, fileBase, hint
 */
export default function FormItemsUpload({ columns, valueKeys, ignoreKeys = [], lines, onApply, disabled, fileBase, hint }) {
  const fileRef = useRef(null);
  const [report, setReport] = useState(null);

  const pick = () => {
    if (!lines.length) { toast.error(hint || "Load the item lines first, then upload"); return; }
    fileRef.current?.click();
  };

  const handleFile = async (file) => {
    if (!file) return;
    try {
      const cols = [...columns, ...ignoreKeys.map((c) => (typeof c === "string" ? { key: c, header: c, aliases: [norm(c)] } : c))];
      const { rows, found, unknownHeaders } = await parseItemRowsFile(file, cols);
      const usable = found.filter((k) => valueKeys.includes(k));
      if (!usable.length) {
        throw new Error(`The file has no column the form can fill. Use one of: ${columns.filter((c) => valueKeys.includes(c.key)).map((c) => c.header).join(", ")}`);
      }
      const out = [];
      const taken = {};
      let orderPos = 0;
      rows.forEach((r) => {
        const res = { rowNo: r.rowNo, errors: [], warnings: [], values: {} };
        const m = matchRow(r, lines, found);
        let idx = m.idx;
        if (m.byOrder) {
          idx = orderPos < lines.length ? orderPos : undefined;
          orderPos += 1;
          if (idx === undefined) res.errors.push(`Row is past the last grid line (${lines.length} lines)`);
        } else if (m.err) res.errors.push(m.err);
        if (idx !== undefined && taken[idx]) res.errors.push(`Same line as row ${taken[idx]}`);
        usable.forEach((k) => {
          const col = columns.find((c) => c.key === k);
          const v = checkValue(col, r[k]);
          if (v.err) res.errors.push(v.err);
          else if (!v.skip && v.v !== "") res.values[k] = v.v;
        });
        if (idx !== undefined) res.line = lines[idx];
        if (!res.errors.length && idx !== undefined) {
          taken[idx] = r.rowNo;
          res.index = idx;
          if (!Object.keys(res.values).length) res.warnings.push("No values in this row — nothing to fill");
        }
        out.push(res);
      });
      setReport({ fileName: file.name, rows: out, unknownHeaders, used: usable, byOrder: !found.some((k) => ["slNo", "itemCode", "itemName"].includes(k)) });
    } catch (e) {
      toast.error(e?.message || "Could not read the file");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const good = (report?.rows || []).filter((r) => r.index !== undefined && Object.keys(r.values).length);
  const bad = (report?.rows || []).filter((r) => r.errors.length);

  const apply = () => {
    onApply(good.map((r) => ({ index: r.index, values: r.values })));
    toast.success(`${good.length} line${good.length === 1 ? "" : "s"} filled from ${report.fileName}${bad.length ? ` — ${bad.length} row(s) skipped` : ""}`);
    setReport(null);
  };

  const downloadLines = () => downloadItemRowsTemplate(columns, lines.map((l) => ({ ...l, slNo: l.gridSl })), fileBase);
  const colHeader = (k) => columns.find((c) => c.key === k)?.header || k;

  return (
    <>
      <input ref={fileRef} type="file" accept=".xlsx,.xls,.xlsm,.csv" className="hidden" data-testid="item-rows-file"
        onChange={(e) => handleFile(e.target.files?.[0])} />
      <div className="inline-flex items-center gap-1">
        <button type="button" onClick={pick} disabled={disabled}
          className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded border border-[#3b6ea5] text-[#3b6ea5] text-[12px] font-medium hover:bg-[#eef4fb] disabled:opacity-40"
          title="Fill the grid from an Excel/CSV file: any of the item columns, matched to the lines by SL No / Item Code / Item Name">
          <FileUp className="w-3.5 h-3.5" /> Upload item rows
        </button>
        <button type="button" onClick={downloadLines} disabled={disabled || !lines.length}
          className="inline-flex items-center justify-center h-7 w-7 rounded border text-gray-500 hover:bg-gray-50 disabled:opacity-40"
          title="Download the current grid lines as an Excel file to fill and upload back">
          <Download className="w-3.5 h-3.5" />
        </button>
      </div>

      {report && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" role="dialog" aria-modal="true" data-state="open">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-3xl max-h-[85vh] flex flex-col">
            <div className="flex items-center gap-2 px-4 py-2.5 border-b">
              <FileUp className="w-4 h-4 text-[#3b6ea5]" />
              <span className="text-[13.5px] font-semibold text-gray-800">Item rows from {report.fileName}</span>
              <button type="button" onClick={() => setReport(null)} className="ml-auto h-7 w-7 inline-flex items-center justify-center rounded hover:bg-gray-100" aria-label="Close">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-4 py-2 text-[12.5px] text-gray-700 space-y-1 border-b">
              <div><CheckCircle2 className="w-3.5 h-3.5 inline text-green-600 mr-1" /><b>{good.length}</b> row{good.length === 1 ? "" : "s"} will fill: {report.used.map(colHeader).join(", ")}.</div>
              {bad.length > 0 && <div className="text-red-600"><AlertCircle className="w-3.5 h-3.5 inline mr-1" /><b>{bad.length}</b> row{bad.length === 1 ? "" : "s"} skipped (reasons below). The good rows are still applied.</div>}
              {report.byOrder && <div className="text-orange-700"><AlertTriangle className="w-3.5 h-3.5 inline mr-1" />No SL No / Item Code / Item Name column — rows fill the grid lines in order (row 1 → line 1).</div>}
              {report.unknownHeaders.length > 0 && <div className="text-orange-700"><AlertTriangle className="w-3.5 h-3.5 inline mr-1" />Ignored unknown column{report.unknownHeaders.length === 1 ? "" : "s"}: {report.unknownHeaders.join(", ")}</div>}
              <div className="text-gray-500">Columns not in the file keep what the form already has. Nothing is saved until you click Save.</div>
            </div>
            <div className="overflow-auto flex-1">
              <table className="w-full text-[12px]">
                <thead className="bg-gray-50 text-gray-600 sticky top-0">
                  <tr>
                    <th className="px-2 py-1.5 text-left font-medium w-12">Row</th>
                    <th className="px-2 py-1.5 text-left font-medium">Grid line</th>
                    {report.used.map((k) => <th key={k} className="px-2 py-1.5 text-right font-medium">{colHeader(k)}</th>)}
                    <th className="px-2 py-1.5 text-left font-medium">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {report.rows.map((r) => (
                    <tr key={r.rowNo} className={`border-t ${r.errors.length ? "bg-red-50/50" : ""}`}>
                      <td className="px-2 py-1 text-gray-400 tabular-nums">{r.rowNo}</td>
                      <td className="px-2 py-1">{r.line ? <>SL {r.line.gridSl} · {r.line.itemDisplayCode || r.line.itemCode} {r.line.itemName}</> : "—"}</td>
                      {report.used.map((k) => (
                        <td key={k} className="px-2 py-1 text-right tabular-nums whitespace-nowrap">
                          {r.values[k] !== undefined ? (
                            <>
                              {r.line && r.line[k] !== undefined && r.line[k] !== "" && String(r.line[k]) !== r.values[k] && (
                                <span className="text-gray-400 line-through mr-1">{columns.find((c) => c.key === k)?.num ? formatQtyDisplay(Number(r.line[k])) : r.line[k]}</span>
                              )}
                              {r.values[k]}
                            </>
                          ) : <span className="text-gray-300">—</span>}
                        </td>
                      ))}
                      <td className="px-2 py-1">
                        {r.errors.length ? <span className="text-red-600">{r.errors.join(" · ")}</span>
                          : r.warnings.length ? <span className="text-orange-600">{r.warnings.join(" · ")}</span>
                            : <span className="text-green-700">OK</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center gap-2 px-4 py-2.5 border-t">
              <button type="button" onClick={() => setReport(null)} className="ml-auto h-8 px-3 rounded border text-[12.5px] text-gray-700 hover:bg-gray-50">Cancel</button>
              <button type="button" onClick={apply} disabled={!good.length} data-shortcut="submit"
                className="h-8 px-3.5 rounded bg-[#3b6ea5] text-white text-[12.5px] font-medium hover:bg-[#2f5a88] disabled:opacity-40">
                Fill {good.length} line{good.length === 1 ? "" : "s"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
