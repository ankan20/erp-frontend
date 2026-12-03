"use client";

// Bulk upload page for Sale Claim / Sale Certified / Uncertified Statement.
// Same flow and look as the Sale Order bulk upload: template → upload →
// review (fix on screen or in Excel) → import ready documents as Draft.

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Upload, FileSpreadsheet, Download, CheckCircle2, AlertCircle, AlertTriangle, ChevronRight,
  RefreshCw, Trash2, Loader2, ExternalLink, Pencil, X,
} from "lucide-react";
import { EdoxMark } from "@/components/common/EdoxLoader";

import { apiRequest }      from "@/lib/apiClient";
import { getLocalStorage } from "@/lib/localStorage";
import { formatAmount }    from "@/helper/numberFormatter";
import { BULK_KINDS, allColumns } from "./billingBulkConfig";
import { downloadBulkTemplate, downloadBulkErrors, parseBulkFile } from "./billingBulkFile";

let _k = 0;
const newKey = () => `b${Date.now().toString(36)}${(_k++).toString(36)}`;
const isoToDmy = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(String(s || "")) ? String(s).split("-").reverse().join("-") : s ?? "");

export default function BillingBulkUpload({ kind }) {
  const cfg = BULK_KINDS[kind];
  const projectCode = getLocalStorage("projectInfo")?.projectCode || "";
  const isUA = kind === "uncertified";
  const dateKey = cfg.headerColumns.find((c) => c.date)?.key;

  const [step,     setStep]     = useState("upload");
  const [fileName, setFileName] = useState("");
  const [busy,     setBusy]     = useState("");
  const [busyKey,  setBusyKey]  = useState(null);
  const [docs,     setDocs]     = useState([]);
  const [orphans,  setOrphans]  = useState([]);
  const [created,  setCreated]  = useState([]);
  const [tab,      setTab]      = useState("fix");
  const [open,     setOpen]     = useState({});
  const [dragOver, setDragOver] = useState(false);
  const [reference, setReference] = useState({});
  const fileRef = useRef(null);

  useEffect(() => {
    if (!projectCode) return;
    const q = cfg.mode ? `&mode=${cfg.mode}` : "";
    apiRequest({ url: `${cfg.ep.BULK_REFERENCE}?projectCode=${projectCode}${q}`, method: "GET" })
      .then((r) => setReference(r?.data || {}))
      .catch(() => {});
  }, [projectCode, cfg]);

  useEffect(() => {
    if (!docs.length && !orphans.length) return;
    const h = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [docs.length, orphans.length]);

  // server doc → screen doc
  const prep = (d) => ({
    ...d,
    ...(dateKey ? { [dateKey]: isoToDmy(d[dateKey]) } : {}),
    items: (d.items || []).map((i) => ({ ...i, _key: newKey() })),
    _key: newKey(),
    _dirty: false,
  });
  const prepAll = (list) => (list || []).map(prep);
  const prepRows = (list) => (list || []).map((i) => ({ ...i, _key: newKey() }));

  // screen docs → rows the API takes (header columns repeated on every row)
  const toRows = (list, orph = []) => [
    ...list.flatMap((d) => d.items.map((i) => {
      const r = { rowNo: i.rowNo };
      cfg.headerColumns.forEach(({ key }) => { r[key] = key === cfg.groupKey ? d.ref : (d[key] ?? ""); });
      cfg.itemColumns.forEach(({ key }) => { r[key] = i[key] ?? ""; });
      return r;
    })),
    ...orph.map((i) => {
      const r = { rowNo: i.rowNo };
      allColumns(cfg).forEach(({ key }) => { r[key] = i[key] ?? ""; });
      return r;
    }),
  ];

  const body = (rows) => ({ projectCode, ...(cfg.mode ? { mode: cfg.mode } : {}), rows });
  const callValidate = (list, orph = []) =>
    apiRequest({ url: cfg.ep.BULK_VALIDATE, method: "POST", data: body(toRows(list, orph)) }).then((r) => r.data);
  const callImport = (list) =>
    apiRequest({ url: cfg.ep.BULK_IMPORT, method: "POST", data: body(toRows(list)) }).then((r) => ({ ...r.data, message: r.message }));
  const docsOf = (data) => data.bills || data.docs || [];

  const fixList   = useMemo(() => docs.filter((d) => !d.valid), [docs]);
  const readyList = useMemo(() => docs.filter((d) => d.valid), [docs]);
  const fixCount  = fixList.length + (orphans.length ? 1 : 0);

  const handleFile = async (file) => {
    if (!file) return;
    if (!projectCode) { toast.error("Select a project first"); return; }
    try {
      setBusy("parsing");
      const parsed = await parseBulkFile(file, cfg);
      setBusy("validating");
      const data = await callValidate([], parsed.rows.map((r) => ({ ...r })));
      const ds = prepAll(docsOf(data));
      const orph = prepRows(data.orphanRows);
      setDocs(ds); setOrphans(orph); setCreated([]); setFileName(file.name); setStep("review");
      const bad = ds.filter((d) => !d.valid);
      setTab(bad.length || orph.length ? "fix" : "ready");
      setOpen(bad.length && bad.length <= 5 ? Object.fromEntries(bad.map((d) => [d._key, true])) : {});
      toast.success(
        `${ds.length} ${cfg.docWord}${ds.length === 1 ? "" : "s"} read (${ds.length - bad.length} ready` +
        `${bad.length ? `, ${bad.length} need correction` : ""})` +
        (orph.length ? `. ${orph.length} row(s) have no ${cfg.headerColumns[0].header}.` : "") +
        (parsed.skippedExamples ? ` ${parsed.skippedExamples} example rows ignored.` : "") +
        (parsed.unknownHeaders.length ? ` Ignored columns: ${parsed.unknownHeaders.join(", ")}.` : ""),
      );
    } catch (e) {
      toast.error(e?.message || "Could not read the file");
    } finally {
      setBusy("");
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const replace = (keys, fresh) => setDocs((prev) => {
    const idx = prev.findIndex((d) => keys.includes(d._key));
    const rest = prev.filter((d) => !keys.includes(d._key));
    rest.splice(Math.max(idx, 0), 0, ...fresh);
    return rest;
  });

  const recheck = async (keys, withOrphans = false) => {
    const target = docs.filter((d) => keys.includes(d._key));
    if (!target.length && !(withOrphans && orphans.length)) return;
    try {
      setBusyKey(keys.length === 1 && !withOrphans ? keys[0] : "__all");
      const data = await callValidate(target, withOrphans ? orphans : []);
      const fresh = prepAll(docsOf(data));
      replace(keys, fresh);
      if (withOrphans) setOrphans(prepRows(data.orphanRows));
      setOpen((p) => { const n = { ...p }; fresh.forEach((d) => { if (!d.valid) n[d._key] = true; }); return n; });
      const ok = fresh.filter((d) => d.valid).length;
      if (ok === fresh.length && !(data.orphanRows || []).length) toast.success(fresh.length === 1 ? "Looks good — ready to import" : `All ${ok} are ready`);
      else toast.warning(`${ok} ready, ${fresh.length - ok} still need correction`);
    } catch (e) {
      toast.error(e?.message || "Validation failed");
    } finally { setBusyKey(null); }
  };

  const importDocs = async (keys) => {
    const target = docs.filter((d) => keys.includes(d._key));
    if (!target.length) return;
    try {
      if (keys.length === 1) setBusyKey(keys[0]); else setBusy("importing");
      const data = await callImport(target);
      const failed = prepAll(data.failed);
      setCreated((p) => [...p, ...(data.created || [])]);
      replace(keys, failed);
      setOpen((p) => { const n = { ...p }; failed.forEach((d) => { n[d._key] = true; }); return n; });
      const nC = data.created?.length || 0;
      if (nC && !failed.length) toast.success(data.message);
      else if (nC) toast.warning(data.message);
      else toast.error("Nothing imported — please correct the errors shown");
      if (nC && docs.length - target.length + failed.length === 0) setTab("imported");
    } catch (e) {
      toast.error(e?.message || "Import failed");
    } finally { setBusy(""); setBusyKey(null); }
  };

  const patchDoc = (key, fn) => setDocs((prev) => prev.map((d) => (d._key === key ? { ...fn(d), _dirty: true } : d)));
  const setField = (key, f, v) => patchDoc(key, (d) => ({ ...d, [f === cfg.groupKey ? "ref" : f]: v }));
  const setItem = (key, ik, f, v) => patchDoc(key, (d) => ({ ...d, items: d.items.map((i) => (i._key === ik ? { ...i, [f]: v } : i)) }));
  const delItem = (key, ik) => patchDoc(key, (d) => ({ ...d, items: d.items.filter((i) => i._key !== ik) }));
  const setOrphan = (ik, f, v) => setOrphans((p) => p.map((i) => (i._key === ik ? { ...i, [f]: v } : i)));
  const delOrphan = (ik) => setOrphans((p) => p.filter((i) => i._key !== ik));

  const reset = () => {
    if ((docs.length || orphans.length) && !window.confirm("Some documents are not imported yet. Discard them and upload a new file?")) return;
    setDocs([]); setOrphans([]); setCreated([]); setStep("upload"); setFileName(""); setOpen({});
  };

  const getTemplate = async () => {
    try { setBusy("template"); await downloadBulkTemplate(cfg, { reference, projectCode }); }
    catch { toast.error("Could not create template"); }
    finally { setBusy(""); }
  };

  const datalists = (
    <>
      <datalist id="bb-parents">
        {(reference.saleOrders || []).map((o) => <option key={o.erpNo} value={o.erpNo}>{o.title}</option>)}
        {(reference.claimBills || []).map((b) => <option key={b.erpNo} value={b.erpNo}>{[b.billNo, b.saleOrderNo].filter(Boolean).join(" · ")}</option>)}
      </datalist>
      <datalist id="bb-cert">
        {(reference.certifiedBills || []).map((b) => <option key={b.erpNo} value={b.erpNo}>{[b.billNo, b.saleOrderNo].filter(Boolean).join(" · ")}</option>)}
      </datalist>
      <datalist id="bb-locations">
        {(reference.jobLocations || []).map((l) => <option key={l} value={l} />)}
      </datalist>
    </>
  );

  // ── UPLOAD STEP ─────────────────────────────────────────────────────────────
  if (step === "upload") {
    const loading = busy === "parsing" || busy === "validating";
    const parentCount = (reference.saleOrders || reference.claimBills || reference.certifiedBills || []).length;
    return (
      <div className="p-4 max-w-4xl mx-auto space-y-4">
        <div>
          <h1 className="text-[17px] font-semibold text-gray-800">Bulk upload {cfg.title.toLowerCase()}</h1>
          <p className="text-[12.5px] text-gray-500 mt-0.5">
            Create many {cfg.docWord}s at once from one Excel sheet. Each row picks a line of the {cfg.parentWord} and gives the
            values you would type in the form. Everything is checked before saving; documents are saved as Draft.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {[
            ["1", "Download template", `Excel with the upload sheet, instructions, and the approved ${cfg.parentWord.toLowerCase()}s of this project`],
            ["2", "Fill one row per line", `Same ${cfg.headerColumns[0].header} = same document. Lines not in the file are saved with 0`],
            ["3", "Upload & review", "Ready documents save as Draft. Fix the rest right here or in Excel"],
          ].map(([n, t, d]) => (
            <div key={n} className="flex gap-2.5 rounded-lg border bg-white p-3">
              <span className="flex-none w-6 h-6 rounded-full bg-blue-50 text-blue-700 text-[12px] font-semibold flex items-center justify-center">{n}</span>
              <div>
                <div className="text-[12.5px] font-medium text-gray-800">{t}</div>
                <div className="text-[11.5px] text-gray-500 leading-snug">{d}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-white p-3">
          <span className="text-[12.5px] text-gray-700 mr-auto">
            Start with the template:
            {reference && Object.keys(reference).length > 0 && parentCount === 0 && (
              <span className="ml-2 text-amber-700">No approved {cfg.parentWord.toLowerCase()} in this project yet.</span>
            )}
          </span>
          <button type="button" onClick={getTemplate} disabled={busy === "template"}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-green-600 text-green-700 text-[12.5px] font-medium hover:bg-green-50 disabled:opacity-50">
            <FileSpreadsheet className="w-4 h-4" /> Excel template (.xlsx)
          </button>
        </div>

        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files?.[0]); }}
          onClick={() => !loading && fileRef.current?.click()}
          role="button" tabIndex={0}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") fileRef.current?.click(); }}
          className={`rounded-xl border-2 border-dashed p-10 text-center cursor-pointer transition
            ${dragOver ? "border-blue-500 bg-blue-50" : "border-gray-300 bg-gray-50 hover:border-blue-400 hover:bg-blue-50/40"}`}
        >
          <input ref={fileRef} type="file" accept=".xlsx,.xls,.xlsm,.csv" className="hidden" data-testid="bulk-file"
            onChange={(e) => handleFile(e.target.files?.[0])} />
          {loading ? (
            <div className="flex flex-col items-center gap-2 text-gray-600">
              <EdoxMark size={40} />
              <div className="text-[13px]">{busy === "parsing" ? "Reading file…" : "Checking every row…"}</div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <Upload className="w-8 h-8 text-blue-600" />
              <div className="text-[13.5px] font-medium text-gray-800">Drop your file here, or click to browse</div>
              <div className="text-[11.5px] text-gray-500">.xlsx, .xls or .csv · up to 5000 rows</div>
            </div>
          )}
        </div>

        <div className="rounded-lg border bg-white">
          <div className="px-3 py-2 border-b text-[12px] font-medium text-gray-700">Columns</div>
          <table className="w-full text-[12px]">
            <tbody className="text-gray-700">
              {cfg.help.map(([c, r, w]) => (
                <tr key={c} className="border-t first:border-t-0">
                  <td className="px-3 py-1 font-medium whitespace-nowrap align-top">{c}</td>
                  <td className="px-2 py-1 text-gray-500 whitespace-nowrap align-top">{r}</td>
                  <td className="px-2 py-1 text-gray-600">{w}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ── REVIEW STEP ─────────────────────────────────────────────────────────────
  const list = tab === "fix" ? fixList : tab === "ready" ? readyList : [];
  const amountOf = (d) => (isUA ? d.totalDifference : d.totalAmount) || 0;

  return (
    <div className="p-3 space-y-3">
      {datalists}
      <div className="flex flex-wrap items-center gap-2">
        <FileSpreadsheet className="w-4 h-4 text-green-700" />
        <span className="text-[13px] font-medium text-gray-800 truncate max-w-[280px]" title={fileName}>{fileName}</span>
        <button type="button" onClick={reset} className="text-[12px] text-blue-600 hover:underline ml-1">Upload another file</button>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {fixCount > 0 && (
            <button type="button" onClick={() => downloadBulkErrors(cfg, fixList, orphans)}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border text-[12.5px] text-gray-700 hover:bg-gray-50"
              title="Download only the rows that need correction, with an Errors column. Fix them in Excel and upload that file.">
              <Download className="w-4 h-4" /> Download corrections
            </button>
          )}
          {(docs.length > 0 || orphans.length > 0) && (
            <button type="button" onClick={() => recheck(docs.map((d) => d._key), true)} disabled={!!busyKey || !!busy}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border text-[12.5px] text-gray-700 hover:bg-gray-50 disabled:opacity-50">
              <RefreshCw className={`w-4 h-4 ${busyKey === "__all" ? "animate-spin" : ""}`} /> Re-check all
            </button>
          )}
          <button type="button" onClick={() => importDocs(readyList.map((d) => d._key))}
            disabled={!readyList.length || !!busy || !!busyKey}
            className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-md bg-blue-600 text-white text-[12.5px] font-medium hover:bg-blue-700 disabled:opacity-40">
            {busy === "importing" ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            Import {readyList.length} ready as Draft
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Stat label="Need correction" value={fixList.length} sub={orphans.length ? `+ ${orphans.length} row${orphans.length === 1 ? "" : "s"} without ${cfg.headerColumns[0].header}` : ""} tone={fixCount ? "red" : "gray"} />
        <Stat label="Ready to import" value={readyList.length} sub={!isUA && readyList.length ? `₹ ${formatAmount(readyList.reduce((s, d) => s + amountOf(d), 0))}` : ""} tone="green" />
        <Stat label="Imported (Draft)" value={created.length} tone="blue" />
        <Stat label="Rows pending" value={docs.reduce((s, d) => s + d.items.length, 0) + orphans.length} tone="gray" />
      </div>

      <div className="flex gap-1 border-b">
        {[["fix", "Need correction", fixCount, "text-red-600"], ["ready", "Ready", readyList.length, "text-green-700"], ["imported", "Imported", created.length, "text-blue-700"]]
          .map(([k, l, n, c]) => (
            <button key={k} type="button" onClick={() => setTab(k)}
              className={`px-3 py-1.5 text-[12.5px] -mb-px border-b-2 ${tab === k ? "border-blue-600 text-gray-900 font-medium" : "border-transparent text-gray-500 hover:text-gray-700"}`}>
              {l} <span className={`ml-1 ${n ? c : "text-gray-400"}`}>({n})</span>
            </button>
          ))}
      </div>

      {tab === "fix" && fixCount > 0 && (
        <div className="text-[12px] text-gray-600 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
          Fix the fields marked in red, then click <b>Re-check</b> or <b>Import</b> on a document, or <b>Re-check all</b> above.
          Or use <b>Download corrections</b>, fix in Excel and upload that file.
        </div>
      )}

      {tab === "fix" && orphans.length > 0 && (
        <div className="rounded-lg border border-red-200 bg-white">
          <div className="px-3 py-2 flex items-start gap-2 text-[12.5px] text-gray-700">
            <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 flex-none" />
            <span><b>{orphans.length} row{orphans.length === 1 ? "" : "s"} without {cfg.headerColumns[0].header}.</b> Fill it in (then <b>Re-check all</b>) or delete them.</span>
          </div>
          <div className="border-t px-3 py-2">
            <RowsTable cfg={cfg} rows={orphans} extraCols={[cfg.headerColumns[0]]} onCell={setOrphan} onDel={delOrphan} />
          </div>
        </div>
      )}

      {tab !== "imported" && (list.length === 0 ? (
        (tab !== "fix" || !orphans.length) && (
          <div className="rounded-lg border border-dashed bg-white py-10 text-center text-[13px] text-gray-600">
            <CheckCircle2 className="w-7 h-7 mx-auto text-gray-300" />
            {tab === "fix" ? "Nothing needs correction." : "Nothing ready yet — fix the documents in Need correction."}
          </div>
        )
      ) : (
        <div className="space-y-2">
          {list.map((d) => (
            <DocCard key={d._key} cfg={cfg} isUA={isUA} d={d} expanded={!!open[d._key]} busy={busyKey === d._key}
              disabled={!!busy || (busyKey && busyKey !== d._key)}
              onToggle={() => setOpen((p) => ({ ...p, [d._key]: !p[d._key] }))}
              onField={(f, v) => setField(d._key, f, v)}
              onItem={(ik, f, v) => setItem(d._key, ik, f, v)}
              onDelItem={(ik) => delItem(d._key, ik)}
              onRecheck={() => recheck([d._key])}
              onImport={() => importDocs([d._key])}
              onDiscard={() => setDocs((p) => p.filter((x) => x._key !== d._key))} />
          ))}
        </div>
      ))}

      {tab === "imported" && (
        created.length === 0 ? (
          <div className="rounded-lg border border-dashed bg-white py-10 text-center text-[13px] text-gray-600">Nothing imported yet.</div>
        ) : (
          <div className="rounded-lg border bg-white overflow-x-auto">
            <div className="px-3 py-2 border-b text-[12.5px] text-gray-700">
              Saved as <b>Draft</b>. Open each one to review, add attachments and submit for approval.
            </div>
            <table className="w-full text-[12.5px]">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-3 py-1.5 text-left font-medium">Your Ref</th>
                  <th className="px-3 py-1.5 text-left font-medium">{isUA ? "UA No" : "ERP No"}</th>
                  <th className="px-3 py-1.5 text-left font-medium">Date</th>
                  <th className="px-3 py-1.5 text-left font-medium">{isUA ? "Certified Bills" : "Sale Order"}</th>
                  <th className="px-3 py-1.5 text-right font-medium">{isUA ? "Lines" : "Rows"}</th>
                  <th className="px-3 py-1.5 text-right font-medium">{isUA ? "Difference" : "Total"}</th>
                  <th className="px-3 py-1.5 text-left font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {created.map((c) => (
                  <tr key={c.id} className="border-t">
                    <td className="px-3 py-1.5 text-gray-600">{c.ref}</td>
                    <td className="px-3 py-1.5">
                      <a href={`${cfg.listPath}/${c.id}`} target="_blank" rel="noreferrer"
                        className="inline-flex items-center gap-1 text-blue-600 hover:underline font-medium">
                        {isUA ? c.uaNo : [c.billingNo, c.erpNo].filter(Boolean).join(" - ")} <ExternalLink className="w-3 h-3" />
                      </a>
                    </td>
                    <td className="px-3 py-1.5 whitespace-nowrap">{isoToDmy(c.billDate || c.uaDate)}</td>
                    <td className="px-3 py-1.5">{isUA ? (c.certifiedBills || []).join(", ") : c.saleOrderNo}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{isUA ? c.lineCount : c.itemCount}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{formatAmount(isUA ? c.totalDifference : c.amount)}</td>
                    <td className="px-3 py-1.5"><span className="text-[11.5px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-700">Draft</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════

function Stat({ label, value, sub, tone }) {
  const c = { red: "text-red-600", green: "text-green-700", blue: "text-blue-700", gray: "text-gray-800" }[tone];
  return (
    <div className="rounded-lg border bg-white px-3 py-2">
      <div className="text-[11.5px] text-gray-500">{label}</div>
      <div className={`text-[18px] font-semibold tabular-nums leading-tight ${c}`}>{value}</div>
      {sub ? <div className="text-[11.5px] text-gray-500 tabular-nums">{sub}</div> : null}
    </div>
  );
}

const cell = "h-[28px] w-full text-[12.5px] px-1.5 border rounded outline-none focus:ring-1 focus:ring-blue-300 bg-white";
const BAD = "border-red-400 bg-red-50";
const OK = "border-gray-200";
const LIST_FOR = { saleOrderNo: "bb-parents", claimBill: "bb-parents", certifiedBill: "bb-cert", jobLocation: "bb-locations" };

function RowsTable({ cfg, rows, extraCols = [], onCell, onDel, showAmount }) {
  const cols = [...extraCols, ...cfg.itemColumns];
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[12.5px]" style={{ minWidth: 120 + cols.length * 95 }}>
        <thead className="text-gray-500">
          <tr>
            <th className="w-12 text-left font-medium px-1 py-1">Row</th>
            {cols.map((c) => <th key={c.key} className={`font-medium px-1 ${c.num ? "text-right" : "text-left"}`} style={{ minWidth: c.width * 7 }}>{c.header}</th>)}
            {showAmount && <th className="w-28 text-right font-medium px-1">{showAmount}</th>}
            <th className="w-8" />
          </tr>
        </thead>
        <tbody>
          {rows.map((i) => {
            const ef = new Set(i.errorFields || []);
            return [
              <tr key={i._key}>
                <td className="px-1 py-0.5 text-gray-400 tabular-nums" title="Row number in the file">{i.rowNo}</td>
                {cols.map((c) => (
                  <td key={c.key} className="px-1 py-0.5">
                    <input className={`${cell} ${c.num ? "text-right tabular-nums" : ""} ${ef.has(c.key) ? BAD : OK}`}
                      inputMode={c.num ? "decimal" : undefined} list={LIST_FOR[c.key]}
                      value={i[c.key] ?? ""} onChange={(e) => onCell(i._key, c.key, e.target.value)} />
                  </td>
                ))}
                {showAmount && <td className="px-1 py-0.5 text-right tabular-nums text-gray-700">{i.amount !== undefined ? formatAmount(i.amount) : i.justifiedAmount !== undefined ? formatAmount(i.justifiedAmount) : "—"}</td>}
                <td className="px-1 py-0.5">
                  <button type="button" onClick={() => onDel(i._key)} className="h-7 w-7 inline-flex items-center justify-center rounded text-gray-400 hover:text-red-600 hover:bg-red-50" title="Delete row">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>,
              (i.errors?.length || i.warnings?.length) ? (
                <tr key={`${i._key}e`}>
                  <td />
                  <td colSpan={cols.length + 2} className="px-1 pb-1.5 text-[11.5px]">
                    {i.errors?.length ? <span className="text-red-600">{i.errors.join(" · ")}</span> : null}
                    {i.warnings?.length ? <span className="text-orange-600 ml-1">{i.warnings.join(" · ")}</span> : null}
                  </td>
                </tr>
              ) : null,
            ];
          })}
        </tbody>
      </table>
    </div>
  );
}

function DocCard({ cfg, isUA, d, expanded, busy, disabled, onToggle, onField, onItem, onDelItem, onRecheck, onImport, onDiscard }) {
  const itemErr = d.items.filter((i) => i.errors?.length).length;
  const ownErr = (d.errors || []).filter((e) => !/rows? needs? correction/.test(e)).length;
  const errCount = ownErr + itemErr;
  const hdrBad = new Set(d._dirty ? [] : d.errorFields || []);
  const dateKey = cfg.headerColumns.find((c) => c.date)?.key;
  const parent = isUA ? (d.certifiedBills || []).join(", ") : (d.saleOrderNo || d.parentRef || "");

  const badge = d._dirty
    ? <span className="text-[11px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 inline-flex items-center gap-1"><Pencil className="w-3 h-3" />Edited, re-check</span>
    : d.valid
      ? (d.warnings?.length || d.items.some((i) => i.warnings?.length)
        ? <span className="text-[11px] px-1.5 py-0.5 rounded bg-orange-50 text-orange-700 inline-flex items-center gap-1"><AlertTriangle className="w-3 h-3" />Ready · check warning</span>
        : <span className="text-[11px] px-1.5 py-0.5 rounded bg-green-50 text-green-700 inline-flex items-center gap-1"><CheckCircle2 className="w-3 h-3" />Ready</span>)
      : <span className="text-[11px] px-1.5 py-0.5 rounded bg-red-50 text-red-700 inline-flex items-center gap-1"><AlertCircle className="w-3 h-3" />{errCount || 1} issue{errCount === 1 ? "" : "s"}</span>;

  return (
    <div className={`rounded-lg border bg-white ${!d.valid && !d._dirty ? "border-red-200" : ""}`} data-testid="bulk-doc">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
        <button type="button" onClick={onToggle} className="flex items-center gap-1.5 text-left" aria-expanded={expanded}>
          <ChevronRight className={`w-4 h-4 text-gray-400 transition-transform ${expanded ? "rotate-90" : ""}`} />
          <span className="text-[12.5px] text-gray-500">{cfg.headerColumns[0].header}</span>
          <span className="text-[13px] font-medium text-gray-800">{d.ref || <i className="text-red-500">missing</i>}</span>
        </button>
        <span className="text-[12px] text-gray-500">{d[dateKey] || "no date"}</span>
        {parent && <span className="text-[12px] text-gray-700">{parent}</span>}
        <span className="text-[12px] text-gray-500">{d.items.length} row{d.items.length === 1 ? "" : "s"}{d.lineCount ? ` of ${d.lineCount} lines` : ""}</span>
        <span className="text-[12px] tabular-nums text-gray-800 font-medium">
          {isUA ? `Diff ₹ ${formatAmount(d.totalDifference || 0)}` : `₹ ${formatAmount(d.totalAmount || 0)}`}
        </span>
        {badge}
        <div className="ml-auto flex items-center gap-1.5">
          {!expanded && !d.valid && (
            <button type="button" onClick={onToggle} className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border text-[12px] text-gray-700 hover:bg-gray-50">
              <Pencil className="w-3.5 h-3.5" /> Fix
            </button>
          )}
          <button type="button" onClick={onRecheck} disabled={disabled || busy}
            className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border text-[12px] text-gray-700 hover:bg-gray-50 disabled:opacity-40">
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? "animate-spin" : ""}`} /> Re-check
          </button>
          <button type="button" onClick={onImport} disabled={disabled || busy}
            className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md bg-blue-600 text-white text-[12px] hover:bg-blue-700 disabled:opacity-40"
            title="Validate and save this document as Draft">
            <CheckCircle2 className="w-3.5 h-3.5" /> Import
          </button>
          <button type="button" onClick={() => { if (window.confirm("Remove this document from the upload?")) onDiscard(); }} disabled={disabled || busy}
            className="h-7 w-7 inline-flex items-center justify-center rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-40" title="Remove from upload">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {(d.errors?.length > 0 || (!d._dirty && d.warnings?.length > 0)) && (
        <div className="px-3 pb-2 -mt-0.5 space-y-0.5">
          {(d.errors || []).map((e, idx) => (
            <div key={`e${idx}`} className="text-[12px] text-red-600 flex items-start gap-1"><AlertCircle className="w-3.5 h-3.5 mt-[1px] flex-none" />{e}</div>
          ))}
          {!d._dirty && (d.warnings || []).map((w, idx) => (
            <div key={`w${idx}`} className="text-[12px] text-orange-600 flex items-start gap-1"><AlertTriangle className="w-3.5 h-3.5 mt-[1px] flex-none" />{w} (allowed)</div>
          ))}
        </div>
      )}

      {expanded && (
        <div className="border-t px-3 py-2 space-y-2">
          <div className="flex flex-wrap gap-3 items-end">
            {cfg.headerColumns.map((c) => (
              <label key={c.key} className="text-[11.5px] text-gray-500">
                {c.header}{c.date ? " (DD-MM-YYYY)" : ""}
                <input className={`${cell} mt-0.5 block ${c.key === "note" || c.key === "remarks" ? "w-64" : "w-40"} ${hdrBad.has(c.key) ? BAD : OK}`}
                  value={(c.key === cfg.groupKey ? d.ref : d[c.key]) ?? ""} list={LIST_FOR[c.key]}
                  onChange={(e) => onField(c.key, e.target.value)} />
              </label>
            ))}
          </div>
          <RowsTable cfg={cfg} rows={d.items} onCell={onItem} onDel={onDelItem} showAmount={isUA ? "Justified" : "Amount"} />
        </div>
      )}
    </div>
  );
}
