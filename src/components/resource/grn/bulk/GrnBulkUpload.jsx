"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Upload, FileSpreadsheet, Download, CheckCircle2, AlertCircle, AlertTriangle, ChevronRight,
  RefreshCw, Trash2, Plus, Loader2, Send, ExternalLink, Pencil, X, Link2, Layers, Info,
} from "lucide-react";
import { EdoxMark } from "@/components/common/EdoxLoader";

import { apiRequest }      from "@/lib/apiClient";
import { API_ENDPOINTS }   from "@/config/api.config";
import { getLocalStorage } from "@/lib/localStorage";
import { formatAmount }    from "@/helper/numberFormatter";
import {
  GRN_COLUMNS, ITEM_COLUMNS, downloadGrnTemplate, downloadErrorReport, parseGrnFile,
} from "./grnBulkFile";

const EP = API_ENDPOINTS.RESOURCE.MATERIAL_MANAGEMENT.GRN;
const GRN_PATH    = "/resource-management/material/grn";
const ORDER_PATH  = "/resource-management/procurement/order/material-order";
const INDENT_PATH = "/resource-management/procurement/indent";

const CATEGORY_LABEL = {
  Purchases_Order: "Purchases",
  Customer_Supply_Order: "Customer Supply",
  Site_Transfer_Order: "Site Transfer",
};

let _k = 0;
const newKey = () => `g${Date.now().toString(36)}${(_k++).toString(36)}`;

const isoToDmy = (s) => {
  const v = String(s || "");
  const m = v.match(/^(\d{4})-(\d{2})-(\d{2})(.*)$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}${m[4]}` : s ?? "";
};
const num = (v) => Number(String(v ?? "").replace(/[,₹%]/g, "")) || 0;
const lineAmt = (i) => num(i.qty) * num(i.rate);
const lineGst = (i) => (lineAmt(i) * num(i.gstPercent)) / 100;

// server GRN → screen GRN (dates as DD-MM-YYYY, category as its short label)
const prep = (g) => ({
  ...g,
  grnDate: isoToDmy(g.grnDate),
  challanDate: isoToDmy(g.challanDate),
  partyBillDate: isoToDmy(g.partyBillDate),
  receivedCategory: CATEGORY_LABEL[g.receivedCategory] || g.receivedCategory,
  items: (g.items || []).map((i) => ({ ...i, _key: newKey() })),
  _key: newKey(),
  _dirty: false,
});
const prepAll = (list) => (list || []).map(prep);
const prepItems = (list) => (list || []).map((i) => ({ ...i, _key: newKey() }));

const grnPayload = (g) => {
  const p = { rowNo: g.rowNo };
  GRN_COLUMNS.forEach(({ key }) => { p[key] = g[key] ?? ""; });
  return p;
};
const itemPayload = (i, grnRef) => {
  const p = { rowNo: i.rowNo };
  ITEM_COLUMNS.forEach(({ key }) => { p[key] = i[key] ?? ""; });
  if (grnRef !== undefined) p.grnRef = grnRef;
  return p;
};
const buildPayload = (grns, orphans = []) => ({
  grns: grns.map(grnPayload),
  items: [
    ...grns.flatMap((g) => (g.items || []).map((i) => itemPayload(i, g.grnRef))),
    ...orphans.map((i) => itemPayload(i)),
  ],
});

const isBackfill = (g) => !String(g.erpPoNo || "").trim();
const poRefOf = (g) => (isBackfill(g) ? String(g.poRef || "").trim().toUpperCase() : "");

// a PO Ref group is validated and saved together — expand keys to the whole group
const withGroup = (list, keys) => {
  const refs = new Set(list.filter((g) => keys.includes(g._key)).map(poRefOf).filter(Boolean));
  return list.filter((g) => keys.includes(g._key) || (refs.size && refs.has(poRefOf(g)))).map((g) => g._key);
};

// ══════════════════════════════════════════════════════════════════════════════

export default function GrnBulkUpload() {
  const projectCode = getLocalStorage("projectInfo")?.projectCode || "";

  const [step,     setStep]     = useState("upload");   // upload | review
  const [fileName, setFileName] = useState("");
  const [busy,     setBusy]     = useState("");         // "" | parsing | validating | importing | submitting | template
  const [busyKey,  setBusyKey]  = useState(null);
  const [grns,     setGrns]     = useState([]);         // pending (not yet imported)
  const [orphans,  setOrphans]  = useState([]);         // items whose GRN Ref is not on the GRN sheet
  const [created,  setCreated]  = useState([]);
  const [tab,      setTab]      = useState("fix");      // fix | ready | imported
  const [open,     setOpen]     = useState({});
  const [dragOver, setDragOver] = useState(false);
  const [ref,      setRef]      = useState({});
  const [refError, setRefError] = useState("");
  const fileRef = useRef(null);

  useEffect(() => {
    if (!projectCode) return;
    apiRequest({ url: `${EP.BULK_REFERENCE}?projectCode=${projectCode}`, method: "GET" })
      .then((r) => setRef(r?.data || {}))
      .catch((e) => setRefError(e?.message || "Could not load reference data"));
  }, [projectCode]);

  // warn before leaving with un-imported GRNs
  useEffect(() => {
    if (!grns.length && !orphans.length) return;
    const h = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [grns.length, orphans.length]);

  const canBackfill = ref?.permissions?.canBackfill !== false;

  const fixList   = useMemo(() => grns.filter((g) => !g.valid), [grns]);
  const readyList = useMemo(() => grns.filter((g) => g.valid), [grns]);
  const readyAmt  = readyList.reduce((s, g) => s + Number(g.totalAmount || 0), 0);
  const readyPos  = useMemo(() => {
    const refs = new Set();
    readyList.filter(isBackfill).forEach((g) => refs.add(poRefOf(g) || `#${g._key}`));
    return refs.size;
  }, [readyList]);
  const fixCount  = fixList.length + (orphans.length ? 1 : 0);
  const groupSize = useMemo(() => {
    const m = {};
    grns.forEach((g) => { const r = poRefOf(g); if (r) m[r] = (m[r] || 0) + 1; });
    return m;
  }, [grns]);

  // ── server calls ──────────────────────────────────────────────────────────
  const callValidate = (list, orph = []) =>
    apiRequest({ url: EP.BULK_VALIDATE, method: "POST", data: { projectCode, ...buildPayload(list, orph) } })
      .then((r) => r.data);

  const callImport = (list) =>
    apiRequest({ url: EP.BULK_IMPORT, method: "POST", data: { projectCode, ...buildPayload(list) } })
      .then((r) => ({ ...r.data, message: r.message }));

  // ── 1. file → parse → validate ────────────────────────────────────────────
  const handleFile = async (file) => {
    if (!file) return;
    if (!projectCode) { toast.error("Select a project first"); return; }
    try {
      setBusy("parsing");
      const parsed = await parseGrnFile(file);
      setBusy("validating");
      const data = await callValidate(parsed.grns, parsed.items);
      const gs = prepAll(data.grns);
      const orph = prepItems(data.orphanItems);
      setGrns(gs);
      setOrphans(orph);
      setCreated([]);
      setFileName(file.name);
      setStep("review");
      const bad = gs.filter((g) => !g.valid);
      setTab(bad.length || orph.length ? "fix" : "ready");
      setOpen(bad.length && bad.length <= 5 ? Object.fromEntries(bad.map((g) => [g._key, true])) : {});
      toast.success(
        `${gs.length} GRN${gs.length === 1 ? "" : "s"} read (${gs.length - bad.length} ready` +
        `${bad.length ? `, ${bad.length} need correction` : ""})` +
        (orph.length ? `. ${orph.length} item row(s) have no matching GRN.` : "") +
        (parsed.skippedExamples ? ` ${parsed.skippedExamples} example rows ignored.` : ""),
      );
    } catch (e) {
      toast.error(e?.message || "Could not read the file");
    } finally {
      setBusy("");
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  // replace `keys` in the list with `fresh`, keeping their position
  const splice = (prev, keys, fresh) => {
    const idx = prev.findIndex((g) => keys.includes(g._key));
    const rest = prev.filter((g) => !keys.includes(g._key));
    rest.splice(Math.max(idx, 0), 0, ...fresh);
    return rest;
  };

  // ── 2. re-check: one GRN (+ its PO Ref group), or everything ─────────────
  const recheck = async (keys0, withOrphans = false) => {
    const keys = withGroup(grns, keys0);
    const target = grns.filter((g) => keys.includes(g._key));
    if (!target.length && !(withOrphans && orphans.length)) return;
    try {
      setBusyKey(keys0.length === 1 && !withOrphans ? keys0[0] : "__all");
      if (!target.length) {
        toast.warning("These item rows still have no matching GRN. Change their GRN Ref or delete them.");
        return;
      }
      const data = await callValidate(target, withOrphans ? orphans : []);
      const fresh = prepAll(data.grns);
      setGrns((prev) => splice(prev, keys, fresh));
      if (withOrphans) setOrphans(prepItems(data.orphanItems));
      setOpen((p) => {
        const n = { ...p };
        fresh.forEach((g) => { if (!g.valid) n[g._key] = true; });
        return n;
      });
      const ok = fresh.filter((g) => g.valid).length;
      const left = (data.orphanItems || []).length;
      if (ok === fresh.length && !left) toast.success(fresh.length === 1 ? "Looks good — GRN is ready" : `All ${ok} GRNs are ready`);
      else toast.warning(`${ok} ready, ${fresh.length - ok} still need correction${left ? `, ${left} unmatched item row(s)` : ""}`);
    } catch (e) {
      toast.error(e?.message || "Validation failed");
    } finally { setBusyKey(null); }
  };

  // ── 3. import (one GRN + its PO Ref group / all ready) ────────────────────
  const importGrns = async (keys0) => {
    const keys = withGroup(grns, keys0);
    const target = grns.filter((g) => keys.includes(g._key));
    if (!target.length) return;
    try {
      if (keys0.length === 1) setBusyKey(keys0[0]); else setBusy("importing");
      const data = await callImport(target);
      const failed = prepAll(data.failed);
      setCreated((p) => [...p, ...(data.created || [])]);
      setGrns((prev) => splice(prev, keys, failed));
      setOpen((p) => { const n = { ...p }; failed.forEach((g) => { n[g._key] = true; }); return n; });
      const nC = data.created?.length || 0;
      if (nC && !failed.length) toast.success(data.message);
      else if (nC) toast.warning(data.message);
      else toast.error("Nothing imported — please correct the errors shown");
      if (nC && grns.length - target.length + failed.length === 0) setTab("imported");
    } catch (e) {
      toast.error(e?.message || "Import failed");
    } finally { setBusy(""); setBusyKey(null); }
  };

  // ── 4. submit drafts linked to an already-approved PO ─────────────────────
  // (backfilled GRNs wait for their Indent → PO approval; the server enforces it)
  const linkedDrafts = created.filter((c) => !c.backfilled && c.workflowStatus === "Draft");
  const submitLinked = async () => {
    if (!linkedDrafts.length) return;
    setBusy("submitting");
    let ok = 0, bad = 0;
    for (const c of linkedDrafts) {
      try {
        const r = await apiRequest({ url: `${EP.SUBMIT_GRN_BY_ID}/${c.grnId}`, method: "POST" });
        ok++;
        setCreated((p) => p.map((x) => (x.grnId === c.grnId ? { ...x, workflowStatus: r?.data?.workflowStatus || "Submitted", submitError: null } : x)));
      } catch (e) {
        bad++;
        setCreated((p) => p.map((x) => (x.grnId === c.grnId ? { ...x, submitError: e?.message || "Submit failed" } : x)));
      }
    }
    setBusy("");
    if (bad) toast.warning(`${ok} submitted, ${bad} failed`); else toast.success(`${ok} GRN${ok === 1 ? "" : "s"} submitted for approval`);
  };

  // ── editing helpers ───────────────────────────────────────────────────────
  const patchGrn = useCallback((key, fn) => {
    setGrns((prev) => prev.map((g) => (g._key === key ? { ...fn(g), _dirty: true } : g)));
  }, []);

  const setField = (key, field, value) => patchGrn(key, (g) => ({ ...g, [field]: value }));

  const setItem = (key, ik, field, value) =>
    patchGrn(key, (g) => ({ ...g, items: g.items.map((i) => (i._key === ik ? { ...i, [field]: value, _dirty: true } : i)) }));

  const addItem = (key) =>
    patchGrn(key, (g) => {
      const last = g.items[g.items.length - 1];
      return {
        ...g,
        items: [...g.items, {
          _key: newKey(), rowNo: "new", grnRef: g.grnRef, itemCode: "", qty: "", rate: "",
          gstPercent: last?.gstPercent ?? "", useLocation: last?.useLocation || "", storeLocation: last?.storeLocation || "",
          note: "", errors: [], errorFields: [],
        }],
      };
    });

  const delItem = (key, ik) => patchGrn(key, (g) => ({ ...g, items: g.items.filter((i) => i._key !== ik) }));

  const discard = (key) => setGrns((p) => p.filter((g) => g._key !== key));

  const setOrphan = (ik, field, value) => setOrphans((p) => p.map((i) => (i._key === ik ? { ...i, [field]: value, _dirty: true } : i)));
  const delOrphan = (ik) => setOrphans((p) => p.filter((i) => i._key !== ik));

  const reset = () => {
    const n = grns.length + orphans.length;
    if (n && !window.confirm("Some GRNs are not imported yet. Discard them and upload a new file?")) return;
    setGrns([]); setOrphans([]); setCreated([]); setStep("upload"); setFileName(""); setOpen({});
  };

  const getTemplate = async () => {
    try {
      setBusy("template");
      await downloadGrnTemplate({ ref, projectCode });
    } catch { toast.error("Could not create template"); }
    finally { setBusy(""); }
  };

  // ══════════════════════════════════════════════════════════════════════════
  // RENDER
  // ══════════════════════════════════════════════════════════════════════════

  const datalists = (
    <>
      <datalist id="grnb-vendors">
        {(ref.vendors || []).map((v) => <option key={v.code} value={v.code}>{v.name}</option>)}
      </datalist>
      <datalist id="grnb-projects">
        {(ref.projects || []).map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
      </datalist>
      <datalist id="grnb-categories">
        {(ref.itemCategories || []).map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
      </datalist>
      <datalist id="grnb-orders">
        {(ref.approvedOrders || []).map((o) => (
          <option key={o.orderNo} value={o.orderNo}>{[o.partyName, isoToDmy(o.orderDate)].filter(Boolean).join(" · ")}</option>
        ))}
      </datalist>
    </>
  );

  if (step === "upload") {
    const loading = busy === "parsing" || busy === "validating";
    return (
      <div className="p-4 max-w-4xl mx-auto space-y-4">
        <div>
          <h1 className="text-[17px] font-semibold text-gray-800">Bulk upload GRNs</h1>
          <p className="text-[12.5px] text-gray-500 mt-0.5">
            Create many GRNs at once from one Excel file. If a GRN has no PO in ERP, the Indent and PO behind it
            are created for you. Everything is saved as Draft and goes through the normal approvals.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {[
            ["1", "Download template", "Excel with a GRN sheet, an Items sheet, and lists of categories, vendors, projects and approved POs"],
            ["2", "Fill GRNs and items", "One row per GRN, one row per received item. The GRN Ref links each item to its GRN"],
            ["3", "Upload & review", "Ready GRNs save as Draft, with Indent + PO where needed. Fix the rest right here"],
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

        {refError && (
          <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[12.5px] text-red-700">{refError}</div>
        )}
        {!refError && !canBackfill && (
          <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[12.5px] text-amber-800 flex gap-2">
            <AlertTriangle className="w-4 h-4 flex-none mt-0.5" />
            <span>
              You can only link GRNs to POs that already exist in ERP. Backfilling an Indent + PO needs
              {!ref.permissions?.indent && " Indent edit permission"}
              {!ref.permissions?.indent && !ref.permissions?.order && " and"}
              {!ref.permissions?.order && " PO creator + edit permission"} in this project.
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-white p-3">
          <span className="text-[12.5px] text-gray-700 mr-auto">Start with the template:</span>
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
          <input ref={fileRef} type="file" accept=".xlsx,.xls,.xlsm" className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])} />
          {loading ? (
            <div className="flex flex-col items-center gap-2 text-gray-600">
              <EdoxMark size={40} />
              <div className="text-[13px]">{busy === "parsing" ? "Reading file…" : "Checking every GRN, item and PO…"}</div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <Upload className="w-8 h-8 text-blue-600" />
              <div className="text-[13.5px] font-medium text-gray-800">Drop your file here, or click to browse</div>
              <div className="text-[11.5px] text-gray-500">.xlsx or .xls · up to 1000 GRNs and 5000 item rows</div>
            </div>
          )}
        </div>

        {/* how the PO is found */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="rounded-lg border bg-white p-3">
            <div className="flex items-center gap-1.5 text-[12.5px] font-medium text-gray-800"><Link2 className="w-4 h-4 text-blue-600" />PO already in ERP</div>
            <div className="text-[11.5px] text-gray-500 mt-1 leading-snug">
              Fill <b>ERP PO No</b>. The GRN is linked to that PO. The PO must be Approved, every item must be on it,
              and the qty must fit what is left to receive. The PO&apos;s rate is used.
            </div>
          </div>
          <div className="rounded-lg border bg-white p-3">
            <div className="flex items-center gap-1.5 text-[12.5px] font-medium text-gray-800"><Layers className="w-4 h-4 text-violet-600" />No PO in ERP — backfill</div>
            <div className="text-[11.5px] text-gray-500 mt-1 leading-snug">
              Leave <b>ERP PO No</b> blank and give a <b>Rate</b>. An Indent and a PO are created as Draft.
              GRNs with the same <b>PO Ref</b> share one Indent + PO. Approve the Indent, then the PO, then submit the GRN.
            </div>
          </div>
        </div>

        {/* format at a glance */}
        <div className="rounded-lg border bg-white">
          <div className="px-3 py-2 border-b text-[12px] font-medium text-gray-700">Sheet &quot;GRN&quot; — one row per GRN (main columns)</div>
          <GlanceTable
            cols={["GRN Ref", "GRN Date", "Received Category", "Item Category", "Party Code", "ERP PO No", "PO Ref", "Challan No"]}
            rows={[
              ["1", "05-11-2026", "Purchases", "MAT_001", "CR00012", "", "P1", "CH-101"],
              ["2", "06-11-2026", "Purchases", "MAT_001", "CR00012", "", "P1", "CH-102"],
              ["3", "07-11-2026", "Purchases", "MAT_001", "CR00012", "44128", "", "CH-110"],
              ["4", "08-11-2026", "Site Transfer", "MAT_001", "PRJ02", "", "", ""],
            ]} />
          <div className="px-3 py-2 border-y text-[12px] font-medium text-gray-700">Sheet &quot;Items&quot; — one row per received item, same GRN Ref as its GRN</div>
          <GlanceTable cols={ITEM_COLUMNS.map((c) => c.header)} rightFrom={2} lastLeft={5} rows={[
            ["1", "ITEM001", "100", "385", "18", "Block A", "Main store", ""],
            ["2", "ITEM001", "60", "385", "18", "Block B", "Main store", ""],
            ["3", "ITEM001", "25", "", "", "", "Main store", "PO rate used"],
          ]} />
          <div className="px-3 py-2 border-t text-[11.5px] text-gray-500 space-y-0.5">
            <div>• <b>Received Category</b> is Purchases, Customer Supply or Site Transfer. <b>Party Code</b> is the vendor ledger code for Purchases, the from-project code for Site Transfer, and blank for Customer Supply.</div>
            <div>• GRN 1 and 2 above share PO Ref P1, so they get one Indent + one PO. GRN 3 links to PO 44128 already in ERP.</div>
            <div>• All items of a GRN must belong to its <b>Item Category</b>. Other columns (Challan Date, Party Bill No/Date, Vehicle No, …) are optional.</div>
          </div>
        </div>
      </div>
    );
  }

  // ── REVIEW ────────────────────────────────────────────────────────────────
  const list = tab === "fix" ? fixList : tab === "ready" ? readyList : [];
  const pendingCount = grns.length;
  const createdBackfilled = created.filter((c) => c.backfilled);

  return (
    <div className="p-3 space-y-3">
      {datalists}

      {/* top bar */}
      <div className="flex flex-wrap items-center gap-2">
        <FileSpreadsheet className="w-4 h-4 text-green-700" />
        <span className="text-[13px] font-medium text-gray-800 truncate max-w-[280px]" title={fileName}>{fileName}</span>
        <button type="button" onClick={reset} className="text-[12px] text-blue-600 hover:underline ml-1">Upload another file</button>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {(fixList.length > 0 || orphans.length > 0) && (
            <button type="button" onClick={() => downloadErrorReport(fixList, orphans)}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border text-[12.5px] text-gray-700 hover:bg-gray-50"
              title="Download only the GRNs that need correction (GRN + Items sheets) with an Errors column. Fix them in Excel and upload that file.">
              <Download className="w-4 h-4" /> Download corrections
            </button>
          )}
          {(pendingCount > 0 || orphans.length > 0) && (
            <button type="button" onClick={() => recheck(grns.map((g) => g._key), true)} disabled={!!busyKey || !!busy}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border text-[12.5px] text-gray-700 hover:bg-gray-50 disabled:opacity-50">
              <RefreshCw className={`w-4 h-4 ${busyKey === "__all" ? "animate-spin" : ""}`} /> Re-check all
            </button>
          )}
          <button type="button" onClick={() => importGrns(readyList.map((g) => g._key))}
            disabled={!readyList.length || !!busy || !!busyKey}
            className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-md bg-blue-600 text-white text-[12.5px] font-medium hover:bg-blue-700 disabled:opacity-40">
            {busy === "importing" ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            Import {readyList.length} ready GRN{readyList.length === 1 ? "" : "s"} as Draft
          </button>
        </div>
      </div>

      {/* stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Stat label="Need correction" value={fixList.length} sub={orphans.length ? `+ ${orphans.length} unmatched item row${orphans.length === 1 ? "" : "s"}` : ""} tone={fixCount ? "red" : "gray"} />
        <Stat label="Ready to import" value={readyList.length} sub={readyList.length ? `₹ ${formatAmount(readyAmt)}` : ""} tone="green" />
        <Stat label="Indent + PO to backfill" value={readyPos} sub={readyList.length ? `${readyList.filter((g) => !isBackfill(g)).length} GRN linked to existing PO` : ""} tone="violet" />
        <Stat label="Imported" value={created.length} sub={created.length ? `₹ ${formatAmount(created.reduce((s, c) => s + Number(c.amount || 0), 0))}` : ""} tone="blue" />
      </div>

      {/* tabs */}
      <div className="flex gap-1 border-b">
        {[
          ["fix", "Need correction", fixCount, "text-red-600"],
          ["ready", "Ready", readyList.length, "text-green-700"],
          ["imported", "Imported", created.length, "text-blue-700"],
        ].map(([k, l, n, c]) => (
          <button key={k} type="button" onClick={() => setTab(k)}
            className={`px-3 py-1.5 text-[12.5px] -mb-px border-b-2 ${tab === k ? "border-blue-600 text-gray-900 font-medium" : "border-transparent text-gray-500 hover:text-gray-700"}`}>
            {l} <span className={`ml-1 ${n ? c : "text-gray-400"}`}>({n})</span>
          </button>
        ))}
        {tab !== "imported" && list.length > 1 && (
          <button type="button" className="ml-auto text-[12px] text-gray-500 hover:text-gray-700 px-2"
            onClick={() => {
              const allOpen = list.every((g) => open[g._key]);
              setOpen((p) => ({ ...p, ...Object.fromEntries(list.map((g) => [g._key, !allOpen])) }));
            }}>
            {list.every((g) => open[g._key]) ? "Collapse all" : "Expand all"}
          </button>
        )}
      </div>

      {tab === "fix" && fixCount > 0 && (
        <div className="text-[12px] text-gray-600 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
          Fix the fields marked in red, then click <b>Re-check</b> or <b>Import</b> on a GRN, or <b>Re-check all</b> above.
          GRNs sharing a PO Ref are checked and imported together. To fix them in Excel instead, use <b>Download corrections</b>.
        </div>
      )}

      {tab === "fix" && orphans.length > 0 && (
        <OrphanCard items={orphans} onCell={setOrphan} onDel={delOrphan} />
      )}

      {tab !== "imported" && (
        list.length === 0 ? (
          (tab !== "fix" || !orphans.length) && (
            <Empty tab={tab} hasCreated={created.length > 0} onGo={() => setTab(tab === "fix" ? (readyList.length ? "ready" : "imported") : "fix")} />
          )
        ) : (
          <div className="space-y-2">
            {list.map((g) => (
              <GrnCard
                key={g._key} g={g} expanded={!!open[g._key]} busy={busyKey === g._key} disabled={!!busy || (busyKey && busyKey !== g._key)}
                groupSize={groupSize[poRefOf(g)] || 0}
                onToggle={() => setOpen((p) => ({ ...p, [g._key]: !p[g._key] }))}
                onField={(f, v) => setField(g._key, f, v)}
                onItem={(ik, f, v) => setItem(g._key, ik, f, v)}
                onAddItem={() => addItem(g._key)}
                onDelItem={(ik) => delItem(g._key, ik)}
                onRecheck={() => recheck([g._key])}
                onImport={() => importGrns([g._key])}
                onDiscard={() => discard(g._key)}
              />
            ))}
          </div>
        )
      )}

      {tab === "imported" && (
        created.length === 0 ? (
          <Empty tab="imported" onGo={() => setTab(readyList.length ? "ready" : "fix")} />
        ) : (
          <div className="rounded-lg border bg-white">
            <div className="flex flex-wrap items-start gap-2 px-3 py-2 border-b">
              <div className="text-[12.5px] text-gray-700 space-y-0.5 mr-auto">
                <div>Imported GRNs are saved as <b>Draft</b>{linkedDrafts.length ? <>. The {linkedDrafts.length} linked to an already approved PO can be submitted now.</> : "."}</div>
                {createdBackfilled.length > 0 && (
                  <div className="flex items-start gap-1 text-gray-600">
                    <Info className="w-3.5 h-3.5 mt-[2px] flex-none text-violet-600" />
                    <span>
                      {createdBackfilled.length} GRN{createdBackfilled.length === 1 ? " has" : "s have"} a backfilled Indent + PO.
                      Approve the <b>Indent</b> first, then the <b>PO</b>, then submit the <b>GRN</b> — each step is blocked until the one before is approved.
                    </span>
                  </div>
                )}
              </div>
              {linkedDrafts.length > 0 && (
                <button type="button" onClick={submitLinked} disabled={busy === "submitting"}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-blue-600 text-white text-[12.5px] font-medium hover:bg-blue-700 disabled:opacity-40"
                  title="GRNs linked to an already approved PO can be sent for approval now">
                  {busy === "submitting" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  Submit {linkedDrafts.length} linked GRN{linkedDrafts.length === 1 ? "" : "s"}
                </button>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[12.5px]">
                <thead className="bg-gray-50 text-gray-600">
                  <tr>
                    <th className="px-3 py-1.5 text-left font-medium">Your Ref</th>
                    <th className="px-3 py-1.5 text-left font-medium">GRN No</th>
                    <th className="px-3 py-1.5 text-left font-medium">Date</th>
                    <th className="px-3 py-1.5 text-left font-medium">Party</th>
                    <th className="px-3 py-1.5 text-left font-medium">PO</th>
                    <th className="px-3 py-1.5 text-left font-medium">Indent</th>
                    <th className="px-3 py-1.5 text-right font-medium">Items</th>
                    <th className="px-3 py-1.5 text-right font-medium">Total</th>
                    <th className="px-3 py-1.5 text-left font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {created.map((c) => (
                    <tr key={c.grnId} className="border-t">
                      <td className="px-3 py-1.5 text-gray-600">{c.grnRef}</td>
                      <td className="px-3 py-1.5"><DocLink href={`${GRN_PATH}/${c.grnId}`}>{c.grnNo}</DocLink></td>
                      <td className="px-3 py-1.5 whitespace-nowrap">{isoToDmy(c.grnDate)}</td>
                      <td className="px-3 py-1.5 max-w-[200px] truncate" title={c.partyName}>{c.partyName || "—"}</td>
                      <td className="px-3 py-1.5 whitespace-nowrap">
                        <DocLink href={`${ORDER_PATH}/${c.orderId}`}>{c.orderNo}</DocLink>
                        <span className={`ml-1.5 text-[10.5px] px-1 py-0.5 rounded ${c.backfilled ? "bg-violet-50 text-violet-700" : "bg-blue-50 text-blue-700"}`}>
                          {c.backfilled ? "new" : "linked"}
                        </span>
                      </td>
                      <td className="px-3 py-1.5 whitespace-nowrap">
                        {c.indentId ? <DocLink href={`${INDENT_PATH}/${c.indentId}`}>{c.indentNo}</DocLink> : <span className="text-gray-400">—</span>}
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{c.itemCount}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{formatAmount(c.amount)}</td>
                      <td className="px-3 py-1.5">
                        <span className={`text-[11.5px] px-1.5 py-0.5 rounded ${c.submitError ? "bg-red-50 text-red-700" : c.workflowStatus === "Draft" ? "bg-gray-100 text-gray-700" : "bg-green-50 text-green-700"}`}
                          title={c.submitError || (c.backfilled && c.workflowStatus === "Draft" ? "Waiting for its Indent and PO to be approved" : "")}>
                          {c.workflowStatus}{c.submitError ? ` — not submitted: ${c.submitError}` : ""}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════

function DocLink({ href, children }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-blue-600 hover:underline font-medium">
      {children} <ExternalLink className="w-3 h-3" />
    </a>
  );
}

function GlanceTable({ cols, rows, rightFrom = 99, lastLeft = 99 }) {
  const right = (j) => j >= rightFrom && j < lastLeft;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[12px]">
        <thead className="bg-gray-50 text-gray-600">
          <tr>{cols.map((c, j) => <th key={c} className={`px-2 py-1.5 font-medium whitespace-nowrap ${right(j) ? "text-right" : "text-left"}`}>{c}</th>)}</tr>
        </thead>
        <tbody className="text-gray-700 tabular-nums">
          {rows.map((r, i) => (
            <tr key={i} className="border-t">
              {r.map((c, j) => <td key={j} className={`px-2 py-1 whitespace-nowrap ${right(j) ? "text-right" : ""}`}>{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Stat({ label, value, sub, tone }) {
  const c = { red: "text-red-600", green: "text-green-700", blue: "text-blue-700", violet: "text-violet-700", gray: "text-gray-800" }[tone];
  return (
    <div className="rounded-lg border bg-white px-3 py-2">
      <div className="text-[11.5px] text-gray-500">{label}</div>
      <div className={`text-[18px] font-semibold tabular-nums leading-tight ${c}`}>{value}</div>
      {sub ? <div className="text-[11.5px] text-gray-500 tabular-nums">{sub}</div> : null}
    </div>
  );
}

function Empty({ tab, hasCreated, onGo }) {
  const msg = {
    fix:      ["No errors", hasCreated ? "Everything that needed fixing is done." : "Every GRN passed the checks.", "View ready GRNs"],
    ready:    ["Nothing ready yet", "Fix the GRNs in Need correction and they will show up here.", "Go to Need correction"],
    imported: ["Nothing imported yet", "Import the ready GRNs to create them.", "View ready GRNs"],
  }[tab];
  return (
    <div className="rounded-lg border border-dashed bg-white py-10 text-center">
      <CheckCircle2 className="w-7 h-7 mx-auto text-gray-300" />
      <div className="mt-2 text-[13px] font-medium text-gray-700">{msg[0]}</div>
      <div className="text-[12px] text-gray-500">{msg[1]}</div>
      <button type="button" onClick={onGo} className="mt-2 text-[12px] text-blue-600 hover:underline">{msg[2]}</button>
    </div>
  );
}

const cell = "h-[28px] w-full text-[12.5px] px-1.5 border rounded outline-none focus:ring-1 focus:ring-blue-300 bg-white";
const BAD = "border-red-400 bg-red-50";
const OK = "border-gray-200";

const partyList = (cat) => {
  const k = String(cat || "").toLowerCase();
  if (k.includes("transfer")) return "grnb-projects";
  if (k.includes("purchase")) return "grnb-vendors";
  return undefined;
};

const GRN_INPUTS = [
  { key: "grnRef",               label: "GRN Ref",                    w: "w-24" },
  { key: "grnDate",              label: "GRN Date (DD-MM-YYYY)",      w: "w-32", placeholder: "05-11-2026" },
  { key: "receivedCategory",     label: "Received Category",          w: "w-40", select: ["Purchases", "Customer Supply", "Site Transfer"] },
  { key: "itemCategory",         label: "Item Category",              w: "w-32", list: "grnb-categories" },
  { key: "costHead",             label: "Cost Head (blank = auto)",   w: "w-40", select: ["Project_Work", "Fixed_Asset"], blank: true },
  { key: "partyCode",            label: "Party Code",                 w: "w-32", party: true },
  { key: "erpPoNo",              label: "ERP PO No (blank = backfill)", w: "w-44", list: "grnb-orders" },
  { key: "poRef",                label: "PO Ref (backfill group)",    w: "w-36" },
  { key: "challanNo",            label: "Challan No",                 w: "w-32" },
  { key: "challanDate",          label: "Challan Date",               w: "w-36", placeholder: "04-11-2026 10:30" },
  { key: "partyBillNo",          label: "Party Bill No",              w: "w-32" },
  { key: "partyBillDate",        label: "Party Bill Date",            w: "w-32", placeholder: "04-11-2026" },
  { key: "vehicleNo",            label: "Vehicle No",                 w: "w-32" },
  { key: "deliveredConcern",     label: "Delivered Concern",          w: "w-44" },
  { key: "physicallyVerifiedBy", label: "Physically Verified By",     w: "w-44" },
  { key: "billingAddress",       label: "Billing Address (blank = PO / project)", w: "w-72" },
  { key: "shippingAddress",      label: "Shipping Address (blank = PO / project)", w: "w-72" },
];

function ItemsTable({ items, showRef, backfill, onCell, onDel }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[12.5px] min-w-[1080px]">
        <thead className="text-gray-500">
          <tr>
            <th className="w-12 text-left font-medium px-1 py-1">Row</th>
            {showRef && <th className="w-20 text-left font-medium px-1">GRN Ref</th>}
            <th className="w-28 text-left font-medium px-1">Item Code</th>
            <th className="min-w-[170px] text-left font-medium px-1">Item</th>
            <th className="w-20 text-right font-medium px-1">Qty</th>
            <th className="w-24 text-right font-medium px-1" title={backfill ? "Required: used for the backfilled PO" : "Taken from the PO"}>Rate{backfill === false ? " (PO)" : ""}</th>
            <th className="w-16 text-right font-medium px-1">GST %</th>
            <th className="w-32 text-left font-medium px-1">Use Location</th>
            <th className="w-32 text-left font-medium px-1">Store Location</th>
            <th className="w-40 text-left font-medium px-1">Note</th>
            <th className="w-28 text-right font-medium px-1">Amount</th>
            <th className="w-8" />
          </tr>
        </thead>
        <tbody>
          {items.map((i) => {
            const ef = new Set(i.errorFields || []);
            const c = (f, extra = "") => `${cell} ${extra} ${ef.has(f) ? BAD : OK}`;
            // linked to an existing PO: the server returns the PO's amounts
            const amt = backfill === false && i.amount != null && !i._dirty ? Number(i.amount) : lineAmt(i);
            const gst = backfill === false && i.gstAmount != null && !i._dirty ? Number(i.gstAmount) : lineGst(i);
            return [
              <tr key={i._key} className="align-middle">
                <td className="px-1 py-0.5 text-gray-400 tabular-nums" title="Row number on the Items sheet">{i.rowNo}</td>
                {showRef && (
                  <td className="px-1 py-0.5"><input className={c("grnRef")} value={i.grnRef ?? ""} onChange={(e) => onCell(i._key, "grnRef", e.target.value)} /></td>
                )}
                <td className="px-1 py-0.5"><input className={c("itemCode")} value={i.itemCode ?? ""} onChange={(e) => onCell(i._key, "itemCode", e.target.value)} /></td>
                <td className="px-1 py-0.5 text-gray-700 truncate max-w-[220px]" title={i.itemName || ""}>
                  {i.itemName || <span className="text-gray-400">—</span>}
                  {i.isAsset && <span className="ml-1 text-[10.5px] px-1 rounded bg-amber-50 text-amber-700">asset</span>}
                  {i.unit && <span className="ml-1 text-gray-400">{i.unit}</span>}
                  {i.orderQty != null && (
                    <div className="text-[10.5px] text-gray-400 tabular-nums">PO {i.orderQty} · received {i.preReceivedQty}</div>
                  )}
                </td>
                <td className="px-1 py-0.5"><input className={c("qty", "text-right tabular-nums")} inputMode="decimal" value={i.qty ?? ""} onChange={(e) => onCell(i._key, "qty", e.target.value)} /></td>
                <td className="px-1 py-0.5"><input className={c("rate", "text-right tabular-nums")} inputMode="decimal" value={i.rate ?? ""} onChange={(e) => onCell(i._key, "rate", e.target.value)} placeholder={backfill === false ? "PO rate" : ""} /></td>
                <td className="px-1 py-0.5"><input className={c("gstPercent", "text-right tabular-nums")} inputMode="decimal" value={i.gstPercent ?? ""} onChange={(e) => onCell(i._key, "gstPercent", e.target.value)} /></td>
                <td className="px-1 py-0.5"><input className={c("useLocation")} value={i.useLocation ?? ""} onChange={(e) => onCell(i._key, "useLocation", e.target.value)} /></td>
                <td className="px-1 py-0.5"><input className={c("storeLocation")} value={i.storeLocation ?? ""} onChange={(e) => onCell(i._key, "storeLocation", e.target.value)} /></td>
                <td className="px-1 py-0.5"><input className={c("note")} value={i.note ?? ""} onChange={(e) => onCell(i._key, "note", e.target.value)} /></td>
                <td className="px-1 py-0.5 text-right tabular-nums text-gray-700" title={`GST ${formatAmount(gst)}`}>{formatAmount(amt)}</td>
                <td className="px-1 py-0.5">
                  <button type="button" onClick={() => onDel(i._key)} className="h-7 w-7 inline-flex items-center justify-center rounded text-gray-400 hover:text-red-600 hover:bg-red-50" title="Delete item">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>,
              (i.errors?.length || i.warnings?.length) ? (
                <tr key={`${i._key}e`}>
                  <td />
                  <td colSpan={showRef ? 11 : 10} className="px-1 pb-1.5 text-[11.5px]">
                    {i.errors?.length > 0 && <span className="text-red-600">{i.errors.join(" · ")}</span>}
                    {i.warnings?.length > 0 && <span className="text-orange-600 ml-2">{i.warnings.join(" · ")}</span>}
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

function OrphanCard({ items, onCell, onDel }) {
  return (
    <div className="rounded-lg border border-red-200 bg-white">
      <div className="px-3 py-2 flex items-start gap-2">
        <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 flex-none" />
        <div className="text-[12.5px] text-gray-700">
          <b>{items.length} item row{items.length === 1 ? "" : "s"} with no matching GRN.</b>{" "}
          Their GRN Ref is not on the GRN sheet. Change the GRN Ref to a GRN&apos;s ref (then <b>Re-check all</b>), or delete them.
        </div>
      </div>
      <div className="border-t px-3 py-2">
        <ItemsTable items={items} showRef onCell={onCell} onDel={onDel} />
      </div>
    </div>
  );
}

function GrnCard({ g, expanded, busy, disabled, groupSize, onToggle, onField, onItem, onAddItem, onDelItem, onRecheck, onImport, onDiscard }) {
  const backfill = isBackfill(g);
  const itemErr = g.items.filter((i) => i.errors?.length).length;
  const ownErr = (g.errors || []).filter((e) => !/item rows? needs? correction/.test(e)).length;
  const errCount = ownErr + itemErr;
  const basic = backfill || g._dirty ? g.items.reduce((s, i) => s + lineAmt(i), 0) : Number(g.basicAmount || 0);
  const gst = backfill || g._dirty ? g.items.reduce((s, i) => s + lineGst(i), 0) : Number(g.gstAmount || 0);
  const hdrBad = new Set(g._dirty ? [] : g.errorFields || []);
  const inGroup = backfill && groupSize > 1;

  const badge = g._dirty
    ? <span className="text-[11px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 inline-flex items-center gap-1"><Pencil className="w-3 h-3" />Edited, re-check</span>
    : g.valid
      ? (g.warnings?.length
        ? <span className="text-[11px] px-1.5 py-0.5 rounded bg-orange-50 text-orange-700 inline-flex items-center gap-1" title={g.warnings.join("\n")}><AlertTriangle className="w-3 h-3" />Ready · check warning</span>
        : <span className="text-[11px] px-1.5 py-0.5 rounded bg-green-50 text-green-700 inline-flex items-center gap-1"><CheckCircle2 className="w-3 h-3" />Ready</span>)
      : <span className="text-[11px] px-1.5 py-0.5 rounded bg-red-50 text-red-700 inline-flex items-center gap-1"><AlertCircle className="w-3 h-3" />{errCount || 1} issue{errCount === 1 ? "" : "s"}</span>;

  const mode = backfill
    ? <span className="text-[11px] px-1.5 py-0.5 rounded bg-violet-50 text-violet-700 inline-flex items-center gap-1"
        title={inGroup ? `Shares one Indent + PO with ${groupSize - 1} other GRN(s) of PO Ref ${g.poRef}` : "A new Indent + PO will be created for this GRN"}>
        <Layers className="w-3 h-3" />New Indent + PO{g.poRef ? ` · ${g.poRef}${inGroup ? ` (${groupSize} GRNs)` : ""}` : ""}
      </span>
    : <span className="text-[11px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 inline-flex items-center gap-1"><Link2 className="w-3 h-3" />PO {g.erpPoNo}</span>;

  return (
    <div className={`rounded-lg border bg-white ${!g.valid && !g._dirty ? "border-red-200" : ""}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
        <button type="button" onClick={onToggle} className="flex items-center gap-1.5 text-left" aria-expanded={expanded}>
          <ChevronRight className={`w-4 h-4 text-gray-400 transition-transform ${expanded ? "rotate-90" : ""}`} />
          <span className="text-[12.5px] text-gray-500">Ref</span>
          <span className="text-[13px] font-medium text-gray-800">{g.grnRef || <i className="text-red-500">missing</i>}</span>
        </button>
        <span className="text-[12px] text-gray-500">{g.grnDate || "no date"}</span>
        <span className="text-[12px] text-gray-700">{g.receivedCategory || <i className="text-red-500">no category</i>}</span>
        <span className="text-[12px] text-gray-500 truncate max-w-[200px]" title={g.partyName || g.partyCode}>{g.partyName || g.partyCode || "—"}</span>
        {mode}
        <span className="text-[12px] text-gray-500">{g.items.length} item{g.items.length === 1 ? "" : "s"}</span>
        <span className="text-[12px] tabular-nums text-gray-800 font-medium" title={`Basic ${formatAmount(basic)} + GST ${formatAmount(gst)}`}>₹ {formatAmount(basic + gst)}</span>
        {badge}
        <div className="ml-auto flex items-center gap-1.5">
          {!expanded && !g.valid && (
            <button type="button" onClick={onToggle} className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border text-[12px] text-gray-700 hover:bg-gray-50">
              <Pencil className="w-3.5 h-3.5" /> Fix
            </button>
          )}
          <button type="button" onClick={onRecheck} disabled={disabled || busy}
            className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border text-[12px] text-gray-700 hover:bg-gray-50 disabled:opacity-40"
            title={inGroup ? `Re-checks all ${groupSize} GRNs of PO Ref ${g.poRef}` : "Re-check this GRN"}>
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? "animate-spin" : ""}`} /> Re-check
          </button>
          <button type="button" onClick={onImport} disabled={disabled || busy}
            className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md bg-blue-600 text-white text-[12px] hover:bg-blue-700 disabled:opacity-40"
            title={inGroup ? `Imports all ${groupSize} GRNs of PO Ref ${g.poRef} with their shared Indent + PO` : "Validate and save as Draft"}>
            <CheckCircle2 className="w-3.5 h-3.5" /> Import{inGroup ? ` group` : ""}
          </button>
          <button type="button" onClick={() => { if (window.confirm("Remove this GRN from the upload?")) onDiscard(); }} disabled={disabled || busy}
            className="h-7 w-7 inline-flex items-center justify-center rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-40" title="Remove from upload">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {(g.errors?.length > 0 || (!g._dirty && g.warnings?.length > 0)) && (
        <div className="px-3 pb-2 -mt-0.5 space-y-0.5">
          {(g.errors || []).map((e, idx) => (
            <div key={`e${idx}`} className="text-[12px] text-red-600 flex items-start gap-1"><AlertCircle className="w-3.5 h-3.5 mt-[1px] flex-none" />{e}</div>
          ))}
          {!g._dirty && (g.warnings || []).map((w, idx) => (
            <div key={`w${idx}`} className="text-[12px] text-orange-600 flex items-start gap-1"><AlertTriangle className="w-3.5 h-3.5 mt-[1px] flex-none" />{w} (allowed)</div>
          ))}
        </div>
      )}

      {expanded && (
        <div className="border-t px-3 py-2 space-y-2">
          <div className="flex flex-wrap gap-3 items-end">
            {GRN_INPUTS.map((f) => (
              <label key={f.key} className="text-[11.5px] text-gray-500">
                {f.label}
                {f.select ? (
                  <select className={`${cell} mt-0.5 ${f.w} block ${hdrBad.has(f.key) ? BAD : OK}`} value={g[f.key] ?? ""}
                    onChange={(e) => onField(f.key, e.target.value)}>
                    {f.blank && <option value="">Auto</option>}
                    {!f.select.includes(g[f.key]) && (g[f.key] || !f.blank) && <option value={g[f.key] ?? ""}>{g[f.key] || "—"}</option>}
                    {f.select.map((o) => <option key={o} value={o}>{o.replace(/_/g, " ")}</option>)}
                  </select>
                ) : (
                  <input className={`${cell} mt-0.5 ${f.w} block ${hdrBad.has(f.key) ? BAD : OK}`} value={g[f.key] ?? ""}
                    placeholder={f.party && /customer/i.test(g.receivedCategory || "") ? "not needed" : f.placeholder}
                    disabled={f.party && /customer/i.test(g.receivedCategory || "")}
                    list={f.party ? partyList(g.receivedCategory) : f.list} onChange={(e) => onField(f.key, e.target.value)} />
                )}
              </label>
            ))}
          </div>
          {(g.partyName || g.itemCategoryName) && (
            <div className="text-[11.5px] text-gray-500">
              {g.partyName && <>Party: <b className="text-gray-700">{g.partyName}</b></>}
              {g.partyName && g.itemCategoryName && " · "}
              {g.itemCategoryName && <>Item category: <b className="text-gray-700">{g.itemCategoryName}</b></>}
            </div>
          )}

          <ItemsTable items={g.items} backfill={backfill} onCell={onItem} onDel={onDelItem} />
          <div className="flex items-center gap-3">
            <button data-shortcut="add-row" type="button" onClick={onAddItem} className="inline-flex items-center gap-1 text-[12px] text-blue-600 hover:underline">
              <Plus className="w-3.5 h-3.5" /> Add item
            </button>
            <span className="ml-auto text-[12px] text-gray-600 tabular-nums">
              Basic {formatAmount(basic)} · GST {formatAmount(gst)} · <b>Total {formatAmount(basic + gst)}</b>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
