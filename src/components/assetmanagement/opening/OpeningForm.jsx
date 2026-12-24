"use client";

// Asset Opening Registration: assets this project already has (bought before
// the ERP, found in a stock count…). Draft → Submit → approval path
// (am_opening_registration); on final approval each line becomes a batch in
// the Asset Register. Tagged-unit codes can carry serial numbers per line
// (one per unit) or be tagged later on the Tag Units page.

import AmountInput from "@/components/common/AmountInput";
import DateField from "@/components/common/DateField";
import QtyInput from "@/components/common/QtyInput";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { EdoxMark } from "@/components/common/EdoxLoader";
import SearchableSelect from "@/components/common/SearchableSelect";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { todayIST } from "@/lib/planning";
import {
  AM, AM_PATHS, Btn, Pill, STATUS_STYLE, TRACKING_LABEL, inputCls, num, qty, tdCls, thCls, useProjectCode,
} from "@/lib/assetMgmt";
import { writeStyledFile } from "@/lib/excel/styledWorkbook";

const API = AM.OPENING;
const blank = () => ({
  key: Math.random().toString(36).slice(2),
  assetCode: "", qty: "", unitCost: "", purchaseDate: "", invoiceRef: "", location: "", serialsText: "", remarks: "",
});
const serialsOf = (t) => (t || "").split(/[\n,;\t]+/).map((s) => s.trim()).filter(Boolean);
const normKey = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

// Excel columns (header names are matched loosely)
const COLS = {
  assetcode: "assetCode", code: "assetCode", qty: "qty", quantity: "qty", unitcost: "unitCost", rate: "unitCost",
  purchasedate: "purchaseDate", date: "purchaseDate", invoiceref: "invoiceRef", invoice: "invoiceRef",
  invoiceno: "invoiceRef", location: "location", serials: "serials", serialno: "serials", serialnos: "serials",
  remarks: "remarks",
};

const excelDate = (v) => {
  if (v === "" || v == null) return "";
  if (typeof v === "number") {
    const d = new Date(Math.round((v - 25569) * 86400000));
    return d.toISOString().slice(0, 10);
  }
  const s = String(v).trim();
  const m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "";
};

export default function OpeningForm({ id, mode, canEdit, onChanged }) {
  const router = useRouter();
  const projectCode = useProjectCode();
  const fileRef = useRef(null);
  const [doc, setDoc] = useState(null);
  const [loading, setLoading] = useState(!!id);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(!id);
  const [assets, setAssets] = useState([]);
  const [regDate, setRegDate] = useState(todayIST());
  const [remarks, setRemarks] = useState("");
  const [lines, setLines] = useState([blank()]);

  const status = doc?.workflowStatus || "Draft";
  const editable = canEdit && (!doc || ["Draft", "Reback"].includes(status));
  const disabled = !editable || !editing || busy;

  useEffect(() => {
    apiRequest({ url: API_ENDPOINTS.MASTER.GET_ALL_ASSET })
      .then((r) =>
        setAssets(
          (r.data || [])
            .filter((a) => (a.status || "Active") === "Active")
            .map((a) => ({ ...a, label: `${a.assetDisplayCode || a.assetCode} · ${a.assetName}` })),
        ),
      )
      .catch(() => toast.error("Failed to load Asset Codes"));
  }, []);

  const byCode = useMemo(() => Object.fromEntries(assets.map((a) => [a.assetCode, a])), [assets]);

  const load = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const r = await apiRequest({ url: `${API.GET_BY_ID}${id}` });
      const d = r.data;
      setDoc(d);
      setRegDate(d.regDate || "");
      setRemarks(d.remarks || "");
      setLines(
        (d.lines || []).map((l) => ({
          ...blank(),
          ...l,
          qty: l.qty ?? "",
          unitCost: l.unitCost ?? "",
          purchaseDate: l.purchaseDate || "",
          invoiceRef: l.invoiceRef || "",
          location: l.location || "",
          remarks: l.remarks || "",
          serialsText: (l.serials || []).join("\n"),
        })),
      );
      setEditing(false);
    } catch (e) {
      toast.error(e.message || "Failed to load");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (i, k, v) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, [k]: v } : l)));

  const problems = (l) => {
    const a = byCode[l.assetCode];
    const out = [];
    if (!l.assetCode) return out;
    const q = num(l.qty);
    if (!q || q <= 0) out.push("quantity");
    if (a?.trackingMode === "INDIVIDUAL") {
      if (q && !Number.isInteger(q)) out.push("whole units only");
      const n = serialsOf(l.serialsText).length;
      if (q && n > q) out.push(`${n} serials for ${q} units`);
    }
    return out;
  };

  const payload = () => ({
    projectCode,
    regDate,
    remarks,
    lines: lines
      .filter((l) => l.assetCode)
      .map((l) => ({
        assetCode: l.assetCode,
        qty: num(l.qty),
        unitCost: num(l.unitCost),
        purchaseDate: l.purchaseDate || null,
        invoiceRef: l.invoiceRef,
        location: l.location,
        serials: byCode[l.assetCode]?.trackingMode === "INDIVIDUAL" ? serialsOf(l.serialsText) : [],
        remarks: l.remarks,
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
    const p = payload();
    if (!p.lines.length) return toast.error("Add at least one line");
    const bad = lines.map((l, i) => [i, problems(l)]).find(([, pr]) => pr.length);
    if (bad) return toast.error(`Line ${bad[0] + 1}: ${bad[1].join(", ")}`);
    if (!id) {
      const r = await run(() => apiRequest({ url: API.CREATE, method: "POST", data: p }), "Saved as Draft");
      if (r?.data?.id) router.replace(`${AM_PATHS.OPENING}/${r.data.id}`);
      return;
    }
    const r = await run(() => apiRequest({ url: `${API.UPDATE}${id}`, method: "PUT", data: p }), "Saved");
    if (r) load();
  };

  const submit = async () => {
    if (!window.confirm("Submit for approval? It is locked once submitted. On final approval these assets enter the Asset Register.")) return;
    const r = await run(() => apiRequest({ url: `${API.SUBMIT}${id}`, method: "POST" }), "Submitted");
    if (r) { load(); onChanged?.(); }
  };

  const remove = async () => {
    if (!window.confirm("Delete this Draft? This cannot be undone.")) return;
    const r = await run(() => apiRequest({ url: `${API.DELETE}${id}`, method: "DELETE" }), "Deleted");
    if (r) router.replace(AM_PATHS.OPENING);
  };

  // ── Excel ───────────────────────────────────────────────────────────────
  const downloadTemplate = async () => {
    const XLSX = await import("xlsx");
    const ws = XLSX.utils.aoa_to_sheet([
      ["Asset Code", "Qty", "Unit Cost", "Purchase Date (DD-MM-YYYY)", "Invoice Ref", "Location", "Serials (comma separated)", "Remarks"],
      ["", "", "", "", "", "", "", ""],
    ]);
    ws["!cols"] = [14, 8, 12, 22, 16, 18, 34, 24].map((w) => ({ wch: w }));
    const ref = XLSX.utils.aoa_to_sheet([
      ["Asset Code", "Asset Name", "Tracking", "Serial required"],
      ...assets.map((a) => [a.assetDisplayCode || a.assetCode, a.assetName, TRACKING_LABEL[a.trackingMode], a.serialRequired ? "Yes" : ""]),
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Opening");
    XLSX.utils.book_append_sheet(wb, ref, "Reference");
    await writeStyledFile(XLSX, wb, "asset-opening-registration.xlsx");
  };

  const importExcel = async (file) => {
    if (!file) return;
    try {
      const XLSX = await import("xlsx");
      const name = file.name.toLowerCase();
      if (!/\.(xlsx|xls|csv)$/.test(name)) throw new Error("Please upload an Excel file (.xlsx / .xls) or a CSV");
      const wb = name.endsWith(".csv")
        ? XLSX.read(await file.text(), { type: "string", raw: true })
        : XLSX.read(await file.arrayBuffer(), { type: "array" });
      const sheet = wb.SheetNames.find((n) => normKey(n) !== "reference") || wb.SheetNames[0];
      const aoa = XLSX.utils.sheet_to_json(wb.Sheets[sheet], { header: 1, raw: true, defval: "", blankrows: false });
      const hi = aoa.findIndex((r) => r.some((h) => COLS[normKey(String(h).replace(/\(.*?\)/g, ""))] === "assetCode"));
      if (hi < 0) throw new Error("No 'Asset Code' column found");
      const map = {};
      aoa[hi].forEach((h, ci) => {
        const k = COLS[normKey(String(h).replace(/\(.*?\)/g, ""))];
        if (k && map[k] === undefined) map[k] = ci;
      });
      // match display code (CC + code) or bare code
      const lookup = {};
      assets.forEach((a) => { lookup[normKey(a.assetCode)] = a; if (a.assetDisplayCode) lookup[normKey(a.assetDisplayCode)] = a; });
      const unknown = [];
      const read = aoa.slice(hi + 1).map((r) => {
        const cell = (k) => (map[k] === undefined ? "" : r[map[k]]);
        const raw = String(cell("assetCode")).trim();
        if (!raw) return null;
        const a = lookup[normKey(raw)];
        if (!a) { unknown.push(raw); return null; }
        return {
          ...blank(),
          assetCode: a.assetCode,
          qty: cell("qty") === "" ? "" : String(cell("qty")),
          unitCost: cell("unitCost") === "" ? "" : String(cell("unitCost")),
          purchaseDate: excelDate(cell("purchaseDate")),
          invoiceRef: String(cell("invoiceRef") || ""),
          location: String(cell("location") || ""),
          serialsText: serialsOf(String(cell("serials") || "")).join("\n"),
          remarks: String(cell("remarks") || ""),
        };
      }).filter(Boolean);
      if (!read.length) throw new Error(unknown.length ? `Unknown Asset Codes: ${unknown.slice(0, 5).join(", ")}` : "No rows found");
      setLines((ls) => [...ls.filter((l) => l.assetCode), ...read]);
      toast.success(`${read.length} line(s) added${unknown.length ? ` · skipped unknown codes: ${unknown.slice(0, 5).join(", ")}` : ""}`);
    } catch (e) {
      toast.error(e.message || "Could not read the file");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  if (loading) return <div className="flex h-[300px] items-center justify-center"><EdoxMark size={32} /></div>;

  const shown = disabled ? lines.filter((l) => l.assetCode) : lines;
  const totalValue = lines.reduce((s, l) => s + (num(l.qty) || 0) * (num(l.unitCost) || 0), 0);

  return (
    <div className="space-y-3 p-3">
      <div className="grid gap-3 rounded border border-gray-200 bg-white p-3 md:grid-cols-[220px_1fr_auto]">
        <div className="space-y-2">
          <label className="block text-[11px] font-semibold uppercase text-gray-500">Registration Date</label>
          <DateField className={inputCls} value={regDate} disabled={disabled} onChange={(e) => setRegDate(e.target.value)} />
          <label className="block text-[11px] font-semibold uppercase text-gray-500">Project</label>
          <div className="text-[13px] font-semibold">{doc?.projectCode || projectCode}</div>
        </div>
        <div className="space-y-2">
          <label className="block text-[11px] font-semibold uppercase text-gray-500">Remarks</label>
          <textarea className={`${inputCls} h-[78px] py-1`} value={remarks} disabled={disabled} maxLength={1000}
            placeholder="e.g. Stock count on site before go-live" onChange={(e) => setRemarks(e.target.value)} />
        </div>
        <div className="min-w-[220px] space-y-1 text-[13px]">
          <div><span className="text-gray-500">Reg No:</span> <b>{doc?.regNo || "[Auto]"}</b></div>
          <div><span className="text-gray-500">Status:</span> <Pill text={status} cls={STATUS_STYLE(status)} /></div>
          <div><span className="text-gray-500">Lines:</span> {lines.filter((l) => l.assetCode).length}</div>
          <div><span className="text-gray-500">Value:</span> <b>{qty(totalValue)}</b></div>
          {doc?.approvedBy && <div><span className="text-gray-500">Approved by:</span> {doc.approvedBy}</div>}
        </div>
      </div>

      {!disabled && (
        <div className="flex flex-wrap items-center gap-2 rounded border border-blue-100 bg-blue-50 p-2 text-[12px]">
          <span className="text-blue-900">Many lines? Fill them from Excel:</span>
          <Btn kind="ghost" onClick={downloadTemplate}>Download template</Btn>
          <Btn kind="ghost" onClick={() => fileRef.current?.click()}>Upload Excel</Btn>
          <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => importExcel(e.target.files?.[0])} />
          <span className="ml-auto text-gray-600">
            Code not in the list?{" "}
            <Link className="font-semibold text-blue-700 hover:underline" href="/master/asset-code/new" target="_blank">Create Asset Code</Link>
            {" "}then reopen the dropdown.
          </span>
        </div>
      )}

      <div className="max-h-[60vh] overflow-auto rounded border border-gray-200 bg-white">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className={`${thCls} w-[36px]`}>#</th>
              <th className={`${thCls} min-w-[260px]`}>Asset Code</th>
              <th className={`${thCls} w-[100px] text-right`}>Qty</th>
              <th className={`${thCls} w-[110px] text-right`}>Unit Cost</th>
              <th className={`${thCls} w-[140px]`}>Purchase Date</th>
              <th className={`${thCls} w-[130px]`}>Invoice Ref</th>
              <th className={`${thCls} w-[140px]`}>Location</th>
              <th className={`${thCls} min-w-[180px]`}>Serial Nos (tagged units)</th>
              <th className={`${thCls} min-w-[140px]`}>Remarks</th>
              {doc?.workflowStatus === "Approved" && <th className={thCls}>Batch</th>}
              {!disabled && <th className={`${thCls} w-[40px]`} />}
            </tr>
          </thead>
          <tbody>
            {shown.map((l) => {
              const i = lines.indexOf(l);
              const a = byCode[l.assetCode];
              const individual = a?.trackingMode === "INDIVIDUAL";
              const pr = problems(l);
              const nSerial = serialsOf(l.serialsText).length;
              return (
                <tr key={l.key} className="align-top">
                  <td className={`${tdCls} text-gray-500`}>{i + 1}</td>
                  <td className={tdCls}>
                    {disabled ? (
                      <div>
                        <div className="font-semibold">{a?.assetDisplayCode || l.assetCode}</div>
                        <div className="text-[12px] text-gray-600">{a?.assetName || l.assetName}</div>
                      </div>
                    ) : (
                      <SearchableSelect
                        options={assets} value={l.assetCode} onChange={(v) => set(i, "assetCode", v)}
                        placeholder="Select Asset Code…" labelKey="label" valueKey="assetCode"
                        searchKeys={["assetDisplayCode", "assetCode", "assetName"]}
                      />
                    )}
                    {a && (
                      <div className="mt-0.5 text-[11px] text-gray-500">
                        {TRACKING_LABEL[a.trackingMode]}{a.serialRequired ? " · serial required" : ""}
                      </div>
                    )}
                    {pr.length > 0 && <div className="mt-0.5 text-[11px] text-red-600">{pr.join(" · ")}</div>}
                  </td>
                  <td className={tdCls}>
                    <QtyInput min="0" className={`${inputCls} text-right`} disabled={disabled}
                      value={l.qty} onChange={(e) => set(i, "qty", e.target.value)} aria-label="Qty" />
                  </td>
                  <td className={tdCls}>
                    <AmountInput min="0" className={`${inputCls} text-right`} disabled={disabled}
                      value={l.unitCost} onChange={(e) => set(i, "unitCost", e.target.value)} aria-label="Unit cost" />
                  </td>
                  <td className={tdCls}>
                    <input type="date" className={inputCls} disabled={disabled} value={l.purchaseDate}
                      onChange={(e) => set(i, "purchaseDate", e.target.value)} aria-label="Purchase date" />
                  </td>
                  <td className={tdCls}>
                    <input className={inputCls} disabled={disabled} value={l.invoiceRef} maxLength={100}
                      onChange={(e) => set(i, "invoiceRef", e.target.value)} aria-label="Invoice ref" />
                  </td>
                  <td className={tdCls}>
                    <input className={inputCls} disabled={disabled} value={l.location} maxLength={200}
                      onChange={(e) => set(i, "location", e.target.value)} aria-label="Location" />
                  </td>
                  <td className={tdCls}>
                    {individual ? (
                      <>
                        <textarea className={`${inputCls} h-[56px] py-1`} disabled={disabled} value={l.serialsText}
                          placeholder="One per line (or tag later)" onChange={(e) => set(i, "serialsText", e.target.value)}
                          aria-label="Serial numbers" />
                        <div className="text-[11px] text-gray-500">{nSerial} of {num(l.qty) || 0}</div>
                      </>
                    ) : (
                      <span className="text-[12px] text-gray-400">—</span>
                    )}
                  </td>
                  <td className={tdCls}>
                    <input className={inputCls} disabled={disabled} value={l.remarks} maxLength={500}
                      onChange={(e) => set(i, "remarks", e.target.value)} aria-label="Remarks" />
                  </td>
                  {doc?.workflowStatus === "Approved" && (
                    <td className={`${tdCls} whitespace-nowrap`}>
                      {l.batchId ? <Link className="text-blue-700 hover:underline" href={`${AM_PATHS.BATCH}/${l.batchId}`}>{l.batchNo}</Link> : "—"}
                    </td>
                  )}
                  {!disabled && (
                    <td className={tdCls}>
                      <button type="button" className="text-red-600 hover:text-red-800" aria-label="Remove line"
                        onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((_, j) => j !== i) : [blank()]))}>✕</button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!disabled && (
        <Btn kind="ghost" onClick={() => setLines((ls) => [...ls, blank()])}>+ Add line</Btn>
      )}

      {mode !== "view" && mode !== "approver" && canEdit && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {doc && editable && !editing && <Btn kind="ghost" onClick={() => setEditing(true)} disabled={busy}>Edit</Btn>}
          {doc && editable && editing && <Btn kind="ghost" onClick={load} disabled={busy}>Cancel</Btn>}
          {doc?.workflowStatus === "Draft" && !doc?.submittedAt && !editing && (
            <Btn kind="danger" onClick={remove} disabled={busy}>Delete draft</Btn>
          )}
          {editable && editing && <Btn onClick={save} disabled={busy || !projectCode}>{id ? "Save" : "Save as Draft"}</Btn>}
          {doc && editable && !editing && <Btn onClick={submit} disabled={busy}>Submit</Btn>}
        </div>
      )}
    </div>
  );
}
