"use client";

import { useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, Loader2, MinusCircle, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { writeStyledFile } from "@/lib/excel/styledWorkbook";

// Template columns: header text in the file → field sent to the backend
const COLUMNS = [
  { key: "name", header: "Name", required: true, example: "Gourhari Patra" },
  { key: "mobile", header: "Mobile", example: "9876543210" },
  { key: "whatsapp", header: "WhatsApp", example: "" },
  { key: "skill", header: "Skill", example: "Carpenter" },
  { key: "location", header: "Location", example: "Chandipur, Purba Medinipur" },
  { key: "status", header: "Status", example: "Interested" },
  { key: "notes", header: "Notes", example: "Has a 15-man shuttering gang" },
];
const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z]/g, "");
const RESULT = {
  ok: { label: "Will be added", icon: CheckCircle2, cls: "text-emerald-700" },
  skip: { label: "Skipped", icon: MinusCircle, cls: "text-gray-500" },
  error: { label: "Error", icon: AlertCircle, cls: "text-red-600" },
};

async function downloadTemplate() {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([COLUMNS.map((c) => c.header), COLUMNS.map((c) => c.example)]);
  ws["!cols"] = COLUMNS.map((c) => ({ wch: Math.max(12, c.header.length + 4, c.example.length + 2) }));
  XLSX.utils.book_append_sheet(wb, ws, "Gang List");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
    ["Column", "Notes"],
    ["Name", "Required. The gang leader's name."],
    ["Mobile / WhatsApp", "Optional, 10 digits (spaces and +91 are fine)."],
    ["Skill / Location / Notes", "Optional."],
    ["Status", "Linked status: Interested or Not interested. Blank = Interested."],
    ["Duplicates", "A name or mobile already in the gang list is skipped, not added twice."],
  ]), "Instructions");
  await writeStyledFile(XLSX, wb, "Gang_List_Upload_Template.xlsx");
}

async function parseFile(file) {
  const XLSX = await import("xlsx");
  const wb = file.name.toLowerCase().endsWith(".csv")
    ? XLSX.read((await file.text()).replace(/^﻿/, ""), { type: "string", raw: true })
    : XLSX.read(await file.arrayBuffer(), { type: "array" });
  const aoa = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: "", blankrows: false });
  if (!aoa.length) throw new Error("The file is empty");
  const head = aoa[0].map(norm);
  const idx = Object.fromEntries(COLUMNS.map((c) => [c.key, head.indexOf(norm(c.header))]));
  if (idx.name < 0) throw new Error('No "Name" column found — use the template');
  return aoa.slice(1)
    .map((r, i) => ({ rowNo: i + 2, ...Object.fromEntries(COLUMNS.map((c) => [c.key, idx[c.key] >= 0 ? String(r[idx[c.key]] ?? "").trim() : ""])) }))
    .filter((r) => COLUMNS.some((c) => r[c.key]));
}

/** Add many gang leaders at once from an Excel / CSV file. Checks every row first, then imports. */
export default function GangBulkUpload({ open, onClose, onDone }) {
  const [rows, setRows] = useState([]);
  const [check, setCheck] = useState(null);      // {rows, counts} from the dry run
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState("");
  const fileRef = useRef(null);

  if (!open) return null;
  const reset = () => { setRows([]); setCheck(null); setFileName(""); if (fileRef.current) fileRef.current.value = ""; };
  const close = () => { reset(); onClose(); };

  const pick = async (file) => {
    if (!file) return;
    setBusy("checking"); setFileName(file.name); setCheck(null);
    try {
      const parsed = await parseFile(file);
      if (!parsed.length) throw new Error("No rows under the header");
      setRows(parsed);
      const r = await apiRequest({ url: API_ENDPOINTS.HR.GANG_TRACKER.BULK, method: "POST", data: { rows: parsed, dryRun: true } });
      setCheck(r?.data || null);
    } catch (e) {
      toast.error(e?.message || "Could not read the file");
      reset();
    }
    setBusy("");
  };

  const importNow = async () => {
    setBusy("importing");
    try {
      const ok = new Set(check.rows.filter((x) => x.result === "ok").map((x) => x.rowNo));
      const r = await apiRequest({ url: API_ENDPOINTS.HR.GANG_TRACKER.BULK, method: "POST", data: { rows: rows.filter((x) => ok.has(x.rowNo)) } });
      toast.success(r?.message || "Gang leaders added");
      onDone?.();
      close();
    } catch (e) {
      toast.error(e?.message || "Import failed");
    }
    setBusy("");
  };

  const c = check?.counts || {};
  const byRow = Object.fromEntries((check?.rows || []).map((x) => [x.rowNo, x]));

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 backdrop-blur-sm p-4"
      onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="bg-white rounded-xl border border-gray-200 shadow-xl w-full max-w-3xl my-8 flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div>
            <h2 className="text-sm font-bold text-gray-800">Bulk upload gang list</h2>
            <p className="text-[11px] text-gray-500 mt-0.5">Excel or CSV with Name (required), Mobile, WhatsApp, Skill, Location, Status, Notes.</p>
          </div>
          <button onClick={close} title="Close" className="w-7 h-7 rounded-full flex items-center justify-center text-gray-400 hover:bg-gray-100 hover:text-gray-600"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-5 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={downloadTemplate} className="h-9 px-3 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-xs font-medium text-gray-700 inline-flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5" /> Download template
            </button>
            <label className="h-9 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
              {busy === "checking" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              {fileName ? "Choose another file" : "Choose file"}
              <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
            </label>
            {fileName && <span className="text-xs text-gray-600 inline-flex items-center gap-1"><FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />{fileName}</span>}
          </div>

          {check && (
            <>
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="px-2 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-100"><b>{c.ok || 0}</b> to add</span>
                <span className="px-2 py-1 rounded-md bg-gray-50 text-gray-600 border border-gray-200"><b>{c.skip || 0}</b> skipped (already listed)</span>
                <span className={`px-2 py-1 rounded-md border ${c.error ? "bg-red-50 text-red-700 border-red-100" : "bg-gray-50 text-gray-500 border-gray-200"}`}><b>{c.error || 0}</b> with errors</span>
              </div>
              <div className="border border-gray-200 rounded-lg overflow-auto max-h-[50vh]">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-gray-50 text-[11px] text-gray-500 uppercase tracking-wide">
                    <tr>
                      <th className="text-left font-semibold px-2 py-1.5">Row</th>
                      <th className="text-left font-semibold px-2 py-1.5">Name</th>
                      <th className="text-left font-semibold px-2 py-1.5">Mobile</th>
                      <th className="text-left font-semibold px-2 py-1.5">Skill</th>
                      <th className="text-left font-semibold px-2 py-1.5">Location</th>
                      <th className="text-left font-semibold px-2 py-1.5">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {rows.map((r) => {
                      const x = byRow[r.rowNo] || {};
                      const R = RESULT[x.result] || RESULT.ok;
                      return (
                        <tr key={r.rowNo} className={x.result === "error" ? "bg-red-50/40" : ""}>
                          <td className="px-2 py-1.5 text-gray-400 tabular-nums">{r.rowNo}</td>
                          <td className="px-2 py-1.5 font-medium text-gray-800">{r.name || "—"}</td>
                          <td className="px-2 py-1.5 tabular-nums">{r.mobile || "—"}</td>
                          <td className="px-2 py-1.5">{r.skill || "—"}</td>
                          <td className="px-2 py-1.5">{r.location || "—"}</td>
                          <td className={`px-2 py-1.5 ${R.cls}`}>
                            <span className="inline-flex items-center gap-1"><R.icon className="w-3.5 h-3.5 shrink-0" />{x.message || R.label}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {c.error > 0 && <p className="text-[11px] text-red-600">Fix the rows with errors in the file and choose it again, or import just the rows that are fine.</p>}
            </>
          )}
        </div>

        <div className="flex justify-end gap-2 px-5 py-3 border-t border-gray-100 bg-gray-50 rounded-b-xl">
          <button onClick={close} className="h-9 px-4 rounded-lg text-xs font-medium text-gray-600 border border-gray-300 bg-white hover:bg-gray-50">Cancel</button>
          <button onClick={importNow} disabled={!c.ok || !!busy}
            className="h-9 px-4 rounded-lg text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 inline-flex items-center gap-2">
            {busy === "importing" && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Import {c.ok || 0} gang leader{c.ok === 1 ? "" : "s"}{c.error ? " (skip errors)" : ""}
          </button>
        </div>
      </div>
    </div>
  );
}
