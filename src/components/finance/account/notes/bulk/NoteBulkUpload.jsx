"use client";

/**
 * Many debit / credit notes at once: fill (Excel file, or invoices picked here) → check → save as Draft.
 * Every rule is on the server and is the same as on the form (finance/invoices/note_bulk.py). All notes on
 * the page are always checked together, because they share what is left on an invoice.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, ExternalLink, FileSpreadsheet, ListChecks, Loader2, Plus, Save, Upload } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { getLocalStorage } from "@/lib/localStorage";
import { selectProject } from "@/lib/projectSelect";
import { formatAmount } from "@/helper/numberFormatter";
import { EdoxMark } from "@/components/common/EdoxLoader";
import InvoiceChooser from "./InvoiceChooser";
import NoteRows, { sumsOf } from "./NoteRows";
import { MAX_ROWS, WORDS, dmy, readNoteFile, today, writeNoteFile } from "./noteBulkFile";

const API = { debit: API_ENDPOINTS.FINANCE.DEBIT_NOTE, credit: API_ENDPOINTS.FINANCE.CREDIT_NOTE };
const SHARED = ["site", "noteNo", "date", "invoiceNo", "gstType", "refNo", "refDate", "remarks"];      // the same on every line of a note
const LINE = ["reason", "ccCode", "description", "basic", "gstPercent"];
const PAGE = 50;
const NONE = [];
let count = 0;
const newId = () => `n${Date.now().toString(36)}${(count += 1).toString(36)}`;
const plainNo = (v) => String(v ?? "").trim().toUpperCase().replace(/^0+/, "");
const numberIn = (v) => Number(/(\d+)$/.exec(String(v ?? "").trim())?.[1] || 0);

const newLine = (shared = {}, line = {}) => ({ id: newId(), rowNo: "", ...Object.fromEntries([...SHARED, ...LINE].map((k) => [k, ""])), ...shared, ...line, errors: [] });
const newNote = (shared, line) => {
  const row = newLine(shared, line);
  return { key: newId(), ...Object.fromEntries(SHARED.map((k) => [k, row[k]])), rows: [row], errors: [], warnings: [], valid: false, dirty: true, invoice: null, totalAmount: null };
};
const rowsOf = (notes) => notes.flatMap((n) => n.rows.map((r) => ({ id: r.id, group: n.key, rowNo: r.rowNo, ...Object.fromEntries([...SHARED, ...LINE].map((k) => [k, r[k] ?? ""])) })));

const BTN = "inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-[12.5px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40";
const PRIMARY = `${BTN} border-blue-600 bg-blue-600 text-white hover:bg-blue-700`;
const PLAIN = `${BTN} border-gray-300 bg-white text-gray-700 hover:bg-gray-50`;
const HEAD = [["", "w-[34px]"], ["Site *", "w-[112px]"], ["Note No *", "w-[72px]"], ["Status", "w-[104px]"], ["Date *", "w-[124px]"], ["Invoice No *", "w-[220px]"], ["Reason * / Description", "w-[230px]"], ["CC Code", "w-[128px]"],
  ["Basic *", "w-[108px] text-right"], ["GST %", "w-[64px] text-right"], ["GST Type", "w-[146px]"], ["Total", "w-[108px] text-right"], ["", "w-[84px]"]];

export default function NoteBulkUpload({ note: which }) {
  const W = WORDS[which], api = API[which];
  const many = `${W.title.toLowerCase()}s`;
  const path = `/finance-management/account/${which}-note`;
  const projectCode = getLocalStorage("projectInfo")?.projectCode || "";

  const [options, setOptions] = useState(null);
  const [failed, setFailed] = useState("");
  const [notes, setNotes] = useState([]);
  const [saved, setSaved] = useState([]);
  const [busy, setBusy] = useState("");                  // "" | reading | checking | saving | excel
  const [choosing, setChoosing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [onlyKeys, setOnlyKeys] = useState(null);        // Set of notes shown, or null for all
  const [shownCount, setShownCount] = useState(PAGE);
  const [over, setOver] = useState(false);
  const fileRef = useRef(null);

  const loadOptions = useCallback(() => {
    apiRequest({ url: api.BULK_OPTIONS, method: "GET" })
      .then((r) => { setOptions(r.data); setFailed(""); })
      .catch((e) => setFailed(e?.message || "Could not load the invoices"));
  }, [api]);
  useEffect(() => { loadOptions(); }, [loadOptions]);

  // closing the tab would lose what is not saved
  useEffect(() => {
    if (!notes.length) return undefined;
    const stop = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", stop);
    return () => window.removeEventListener("beforeunload", stop);
  }, [notes.length]);

  const lists = useMemo(() => {
    const byNo = new Map();
    const keyOf = (site, no) => `${site}|${plainNo(no)}`;
    (options?.invoices || []).forEach((i) => { const k = keyOf(i.site, i.invoiceNo); byNo.set(k, byNo.has(k) ? null : i); });
    // the lists of the smart selects are made once and shared by all rows
    const sites = options?.sites || [], reasons = options?.reasons || [];
    const ccOption = (c) => ({ value: c.ccCode, label: [c.ccCode, c.ccName].filter(Boolean).join(" - ") });
    const others = (options?.ccs || []).map(ccOption);
    const perSite = new Map(sites.map((x) => [x.code, []]));
    (options?.invoices || []).forEach((i) => perSite.get(i.site)?.push({
      value: i.invoiceNo, label: `${i.invoiceNo} - ${i.partyName || ""}, left ${formatAmount(i.remaining)}`, partyInvoiceNo: i.partyInvoiceNo, orderNo: i.orderNo,
    }));
    const perNature = new Map(), perCc = new Map();
    const once = (map, key, make) => { if (!map.has(key)) map.set(key, make()); return map.get(key); };
    return {
      sites, siteOf: new Map(sites.map((x) => [x.code, x])),
      siteOptions: sites.map((x) => ({ value: x.code, label: [x.code, x.name].filter(Boolean).join(" - ") })),
      invoiceOf: (site, no) => (no ? byNo.get(keyOf(site, no)) || null : null),
      invoicesOf: (site) => perSite.get(site) || NONE,
      reasonsOf: (nature) => once(perNature, nature || "", () => reasons.filter((r) => !r.only || !nature || r.only === nature).map((r) => ({ value: r.code, label: r.name }))),
      // as on the form: a correction takes a CC of the invoice, a recovery also a Profit & Loss CC, the customer's supply a cost CC
      ccsOf: (inv, reasonCode) => {
        const account = reasons.find((r) => r.code === reasonCode)?.account || "any";
        return once(perCc, `${inv?.invoiceId || ""}|${account}`, () => {
          const own = (inv?.ccs || []).map((c) => ({ ...ccOption(c), label: `${ccOption(c).label} (on this invoice)` }));
          if (account === "cost") return others;
          if (account !== "any" && own.length) return own;
          return [...own, ...others.filter((o) => !own.some((x) => x.value === o.value))];
        });
      },
    };
  }, [options]);

  const firstSite = lists.siteOf.has(projectCode) ? projectCode : options?.sites[0]?.code || "";
  const ready = notes.filter((n) => n.valid && !n.dirty);
  const wrong = notes.filter((n) => !n.valid && !n.dirty);
  const unchecked = notes.filter((n) => n.dirty);
  const warned = ready.filter((n) => n.warnings.length);
  const inOrder = [...ready].sort((a, b) => a.site.localeCompare(b.site) || numberIn(a.fullNo) - numberIn(b.fullNo));
  const readyTotal = ready.reduce((s, n) => s + n.totalAmount, 0);
  const visible = onlyKeys ? notes.filter((n) => onlyKeys.has(n.key)) : notes;
  const step = !notes.length ? 1 : unchecked.length || (wrong.length && !ready.length) ? 2 : 3;

  // ── the server's answer onto the page: a note keeps its place and its key ──
  const fromServer = (list, before) => {
    const keyOf = new Map(before.flatMap((n) => n.rows.map((r) => [r.id, n.key])));
    const used = new Set();
    return list.map((n) => {
      const old = keyOf.get(n.rows[0].id);
      const key = old && !used.has(old) ? old : newId();
      used.add(key);
      return { ...n, key, dirty: false, autoNo: false, rows: n.rows.map((r) => ({ ...r, id: r.id || newId() })) };
    });
  };

  const check = async (list, extraRows = [], { quiet = false } = {}) => {
    const rows = [...rowsOf(list), ...extraRows];
    if (!rows.length) return null;
    if (rows.length > MAX_ROWS) { toast.error(`${rows.length} lines are too many, at most ${MAX_ROWS} at once`); return null; }
    const res = await apiRequest({ url: api.BULK_VALIDATE, method: "POST", data: { projectCode: firstSite, rows } });
    const fresh = fromServer(res.data.notes, list);
    setNotes(fresh);
    const bad = fresh.filter((n) => !n.valid).length;
    setOnlyKeys(null);
    if (!quiet) {
      if (bad) toast.warning(`${fresh.length - bad} ready, ${bad} to fix. The mistakes are written in red under each line`);
      else toast.success(`All ${fresh.length} ${fresh.length === 1 ? W.title.toLowerCase() : many} are ready to save`);
    }
    return fresh;
  };

  const run = async (name, work, problem) => {
    if (busy) return undefined;
    setBusy(name);
    try { return await work(); } catch (e) { toast.error(e?.message || problem); return undefined; } finally { setBusy(""); }
  };

  const takeFile = (file) => file && run("reading", async () => {
    const rows = await readNoteFile(file, which);
    // the same number again is the newer version of that note, such as a file with corrections
    const same = (x) => `${String(x.site).trim().toUpperCase()}|${numberIn(x.noteNo)}`;
    const inFile = new Set(rows.filter((r) => numberIn(r.noteNo)).map(same));
    const keep = notes.filter((n) => !inFile.has(same(n)));
    const done = await check(keep, rows.map((r) => ({ id: newId(), ...r })));
    if (done && keep.length < notes.length) toast.info(`${notes.length - keep.length} on this page replaced by the ones in the file`);
  }, "The file could not be read").finally(() => { if (fileRef.current) fileRef.current.value = ""; });

  const checkAll = () => run("checking", () => check(notes), "The check failed");

  const save = () => run("saving", async () => {
    setConfirming(false);
    const good = notes.filter((n) => n.valid && !n.dirty), rest = notes.filter((n) => !good.includes(n));
    const res = await apiRequest({ url: api.BULK_IMPORT, method: "POST", data: { projectCode: firstSite, rows: rowsOf(good) } });
    const back = fromServer(res.data.failed, good);
    setSaved((s) => [...res.data.created, ...s]);
    setNotes([...back, ...rest]);
    setOnlyKeys(null);
    loadOptions();
    if (back.length) toast.warning(res.message); else toast.success(res.message);
  }, "Nothing was saved");

  // ── editing ──
  const patch = useCallback((key, fn) => setNotes((list) => list.map((n) => (n.key === key ? { ...fn(n), dirty: true } : n))), []);
  const onShared = useCallback((key, field, value) => patch(key, (n) => ({ ...n, [field]: value, autoNo: field === "noteNo" ? false : n.autoNo, rows: n.rows.map((r) => ({ ...r, [field]: value })) })), [patch]);
  const onCell = useCallback((key, i, field, value) => patch(key, (n) => ({ ...n, rows: n.rows.map((r, j) => (j === i ? { ...r, [field]: value } : r)) })), [patch]);
  const onAddLine = useCallback((key) => patch(key, (n) => ({ ...n, rows: [...n.rows, newLine(Object.fromEntries(SHARED.map((k) => [k, n[k] ?? ""])))] })), [patch]);
  const onRemoveLine = useCallback((key, i) => patch(key, (n) => ({ ...n, rows: n.rows.filter((_, j) => j !== i) })), [patch]);
  const onRemove = useCallback((key) => setNotes((list) => list.filter((n) => n.key !== key)), []);

  // the next number of a site, after the ones on this page
  const nextNo = useCallback((list, site) => {
    const about = lists.siteOf.get(site);
    if (!about) return "";
    const here = [...list.filter((n) => n.site === site).map((n) => n.noteNo), ...saved.filter((s) => s.site === site).map((s) => s.fullNo)].map(numberIn);
    return String(Math.max(about.next - 1, ...here) + 1).padStart(2, "0");
  }, [lists, saved]);
  // another site: a number given by the page is given again, a typed one stays
  const onSite = useCallback((key, site) => setNotes((list) => list.map((n) => {
    if (n.key !== key) return n;
    const noteNo = n.autoNo || !n.noteNo ? nextNo(list.filter((x) => x.key !== key), site) : n.noteNo;
    // the same invoice number can be another invoice there, so it is chosen again; only a wrong site code is just put right
    const moved = site !== n.site && lists.siteOf.has(n.site);
    const invoiceNo = moved ? "" : n.invoiceNo;
    return { ...n, site, noteNo, invoiceNo, dirty: true, rows: n.rows.map((r) => ({ ...r, site, noteNo, ...(moved && { invoiceNo: "", ccCode: "" }) })) };
  })), [nextNo, lists]);
  // a CC that came from the old invoice does not fit another one
  const onInvoice = useCallback((key, invoiceNo) => patch(key, (n) => {
    const inv = lists.invoiceOf(n.site, invoiceNo);
    const fits = (r) => !r.ccCode || lists.ccsOf(inv, r.reason).some((c) => c.value === r.ccCode);
    return { ...n, invoiceNo, rows: n.rows.map((r) => ({ ...r, invoiceNo, ccCode: fits(r) ? r.ccCode : "" })) };
  }), [patch, lists]);
  const onSplit = useCallback((key, i) => setNotes((list) => {
    const at = list.findIndex((n) => n.key === key), from = list[at], row = from.rows[i];
    const own = newNote({ ...Object.fromEntries(SHARED.map((k) => [k, row[k] || from[k] || ""])), noteNo: nextNo(list, from.site) }, Object.fromEntries(LINE.map((k) => [k, row[k]])));
    own.rows[0].rowNo = row.rowNo;
    own.autoNo = true;
    return [...list.slice(0, at), { ...from, dirty: true, rows: from.rows.filter((_, j) => j !== i) }, own, ...list.slice(at + 1)];
  }), [nextNo]);

  const startWith = (list, { invoices, date, reason }) => {
    const made = [];
    invoices.forEach((inv) => {
      const r = options.reasons.find((x) => x.code === reason);
      const fits = r && (!r.only || !inv.nature || r.only === inv.nature);
      made.push({ ...newNote({ site: inv.site, noteNo: nextNo([...list, ...made], inv.site), date, invoiceNo: inv.invoiceNo }, { reason: fits ? reason : "" }), autoNo: true });
    });
    return made;
  };
  const fillHere = (chosen) => { setNotes((list) => [...list, ...startWith(list, chosen)]); setShownCount((c) => Math.max(c, notes.length + chosen.invoices.length)); setOnlyKeys(null); setChoosing(false); };
  const addEmpty = () => { setNotes((list) => [...list, { ...newNote({ site: firstSite, noteNo: nextNo(list, firstSite), date: today() }), autoNo: true }]); setShownCount((c) => Math.max(c, notes.length + 1)); setOnlyKeys(null); };

  const excel = (rows, withErrors) => run("excel", () => writeNoteFile({ which, options, rows, withErrors }), "The Excel file could not be made");
  const corrections = () => excel(wrong.flatMap((n) => n.rows.map((r, i) => ({
    ...r, site: n.site, noteNo: n.noteNo, errorText: [...(i === 0 ? n.errors : []), ...r.errors].map((e) => e.text).join(". "),
  }))), true);

  const sample = options?.invoices.find((i) => i.site === firstSite) || options?.invoices[0];
  const perSite = [...new Set(inOrder.map((n) => n.site))].map((code) => {
    const own = inOrder.filter((n) => n.site === code);
    return [code, `${own.length} ${own.length === 1 ? "note" : "notes"}: ${own.length > 3 ? `${own[0].fullNo} to ${own[own.length - 1].fullNo}` : own.map((n) => n.fullNo).join(", ")}, ₹ ${formatAmount(own.reduce((s, n) => s + n.totalAmount, 0))}`];
  });

  // a draft opens in its own site; for another site that one is entered first, as with the project picker
  const openDraft = async (s) => {
    const url = `${path}/${s.id}`;
    if (s.site === projectCode) { window.open(url, "_blank", "noopener"); return; }
    const about = lists.siteOf.get(s.site), tab = window.open("", "_blank");
    try {
      await selectProject({ id: about.id, projectCode: s.site, projectName: about.name, clientName: about.client });
      toast.info(`Site ${s.site} is open now`);
      if (tab) tab.location.href = url;
    } catch (e) { tab?.close(); toast.error(e?.message || `Site ${s.site} could not be opened`); }
  };

  // ── screen ──
  if (failed) {
    return (
      <div className="p-10 text-center text-[13px] text-gray-600">
        <p>{failed}</p>
        <button type="button" onClick={loadOptions} className={`${PLAIN} mt-3`}>Try again</button>
      </div>
    );
  }
  if (!options) return <div className="flex h-[300px] items-center justify-center"><EdoxMark size={32} /></div>;

  return (
    <div className="space-y-3 p-3">
      <ol className="flex flex-wrap gap-2 text-[12.5px]" aria-label="Steps">
        {[["Fill", "Upload the Excel file, or pick invoices here"], ["Check", "Mistakes are shown in red under the line"], ["Save as Draft", "Only correct notes are saved"]].map(([name, text], i) => (
          <li key={name} aria-current={step === i + 1 ? "step" : undefined}
            className={`flex min-w-[220px] flex-1 items-center gap-2 rounded-md border px-3 py-2 ${step === i + 1 ? "border-blue-500 bg-blue-50" : "border-gray-200 bg-white"}`}>
            <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold ${step === i + 1 ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600"}`}>{i + 1}</span>
            <span><b className="block text-gray-800">{name}</b><span className="text-[11.5px] text-gray-500">{text}</span></span>
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap items-center gap-2"
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); takeFile(e.dataTransfer.files?.[0]); }}>
        <input ref={fileRef} type="file" hidden accept=".xlsx,.xls,.xlsm,.csv" onChange={(e) => takeFile(e.target.files?.[0])} />
        <button type="button" onClick={() => excel([], false)} disabled={!!busy} className={`${BTN} border-green-600 bg-white text-green-700 hover:bg-green-50`}>
          {busy === "excel" ? <Loader2 size={15} className="animate-spin" /> : <FileSpreadsheet size={15} />} Excel template
        </button>
        <button type="button" onClick={() => fileRef.current?.click()} disabled={!!busy} className={notes.length ? PLAIN : PRIMARY}>
          {busy === "reading" ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />} {notes.length ? "Add another file" : "Upload Excel file"}
        </button>
        <span className="text-[12px] text-gray-500">or</span>
        <button type="button" onClick={() => setChoosing(true)} disabled={!!busy} className={PLAIN}><ListChecks size={15} /> Pick invoices</button>
        <button type="button" onClick={addEmpty} disabled={!!busy} className={PLAIN}><Plus size={15} /> Empty note</button>
        <span className="ml-auto text-[12px] text-gray-500" title={options.sites.map((x) => `${x.code}: next ${x.prefix}${nextNo(notes, x.code)}`).join("\n")}>
          Your sites: <b className="text-gray-700">{options.sites.slice(0, 6).map((x) => x.code).join(", ")}{options.sites.length > 6 ? ` and ${options.sites.length - 6} more` : ""}</b></span>
      </div>

      {!notes.length && !saved.length && (
        <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); takeFile(e.dataTransfer.files?.[0]); }}
          className={`rounded-lg border-2 border-dashed px-4 py-10 text-center text-[13px] text-gray-600 ${over ? "border-blue-500 bg-blue-50" : "border-gray-300 bg-gray-50"}`}>
          <p className="font-medium text-gray-800">Drop the filled Excel file here</p>
          <p className="mt-1">New here? Download the Excel template. It has lists for your {options.sites.length === 1 ? "site" : `${options.sites.length} sites`}, {options.invoices.length} open invoices, the reasons and the CC codes, and a sheet that explains every column. One file can be for all your sites.</p>
          <p className="mt-1">Only a few notes? Use Pick invoices and fill them in on this page, without Excel.</p>
        </div>
      )}

      {!notes.length && (
        <div className="overflow-x-auto rounded-md border bg-white">
          <div className="border-b px-3 py-2 text-[12.5px] font-medium text-gray-700">How to write each value</div>
          <table className="w-full min-w-[640px] text-[12.5px]">
            <thead className="bg-gray-50 text-gray-600"><tr>{["Column", "Write it like this", "What it means"].map((h) => <th key={h} className="px-3 py-1.5 text-left font-medium">{h}</th>)}</tr></thead>
            <tbody>
              {[
                ["Site *", firstSite, "Site code. Only sites where you have permission to create this note"],
                ["Note No *", nextNo(notes, firstSite), `Only the number. In site ${firstSite} it becomes ${lists.siteOf.get(firstSite)?.prefix}${nextNo(notes, firstSite)}. Same site and number on several rows = one note`],
                ["Invoice No *", sample?.invoiceNo || "001", `The number our system gave the ${which === "debit" ? "purchase" : "sale"} invoice, and of the same site${which === "debit" ? `. Not the vendor's own bill number${sample?.partyInvoiceNo ? ` (${sample.partyInvoiceNo})` : ""}` : ""}`],
                ["Date *", "20-06-2026", "Day-Month-Year, not before the invoice date"],
                ["Reason *", options.reasons[0]?.name, "Choose it from the list"],
                ["Basic *", "10000", "Amount without GST"],
                ["GST %", "18", "Empty: as on the form. 0: no GST"],
                ["GST Type", "IGST or CGST+SGST", "Empty: as on the invoice"],
                ["CC Code", options.ccs[0]?.ccCode, "Empty: the invoice's own CC. Needed if the invoice has several, or for a cost CC"],
              ].map(([column, value, text]) => (
                <tr key={column} className="border-t"><td className="whitespace-nowrap px-3 py-1.5 font-medium text-gray-700">{column}</td><td className="whitespace-nowrap px-3 py-1.5 font-semibold text-gray-900">{value}</td><td className="px-3 py-1.5 text-gray-600">{text}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {notes.length > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border bg-white px-3 py-2 text-[12.5px]">
            <span className="text-gray-700"><b>{notes.length}</b> {notes.length === 1 ? W.title.toLowerCase() : many}</span>
            <span className="text-green-700"><b>{ready.length}</b> ready{ready.length ? `, ₹ ${formatAmount(readyTotal)}` : ""}</span>
            <span className={wrong.length ? "text-red-600" : "text-gray-500"}><b>{wrong.length}</b> to fix</span>
            {unchecked.length > 0 && <span className="text-amber-700"><b>{unchecked.length}</b> not checked yet</span>}
            {(wrong.length > 0 || onlyKeys) && (
              <button type="button" className="text-blue-600 hover:underline" onClick={() => setOnlyKeys(onlyKeys ? null : new Set(wrong.map((n) => n.key)))}>{onlyKeys ? "Show all" : "Show only the ones to fix"}</button>
            )}
            <div className="ml-auto flex flex-wrap gap-2">
              {wrong.length > 0 && <button type="button" onClick={corrections} disabled={!!busy} className={PLAIN} title="The notes to fix as an Excel file, with the mistakes in the last column"><Download size={15} /> Corrections in Excel</button>}
              <button type="button" onClick={checkAll} disabled={!!busy} className={unchecked.length || !ready.length ? PRIMARY : PLAIN}>
                {busy === "checking" ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />} {unchecked.length ? "Check" : "Check again"}
              </button>
              <button type="button" onClick={() => setConfirming(true)} disabled={!!busy || !ready.length || unchecked.length > 0} className={ready.length && !unchecked.length ? PRIMARY : PLAIN}
                title={unchecked.length ? "Check first" : !ready.length ? "No note is ready yet" : ""}>
                {busy === "saving" ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Save {ready.length || ""} as Draft
              </button>
            </div>
          </div>

          <fieldset disabled={!!busy} inert={!!busy} className={`overflow-x-auto rounded-md border bg-white ${busy ? "opacity-70" : ""}`}>
            <table className="w-full min-w-[1540px] table-fixed text-[12px]">
              <thead className="bg-gray-50 text-gray-600">
                <tr>{HEAD.map(([h, cls], i) => <th key={i} className={`px-1 py-1.5 text-left font-medium ${cls}`}>{h}</th>)}</tr>
              </thead>
              {visible.slice(0, shownCount).map((n) => (
                <NoteRows key={n.key} note={n} lists={lists} otherTitle={W.other} columns={HEAD.length} onShared={onShared} onSite={onSite} onInvoice={onInvoice} onCell={onCell}
                  onAddLine={onAddLine} onRemoveLine={onRemoveLine} onSplit={onSplit} onRemove={onRemove} />
              ))}
            </table>
          </fieldset>
          {visible.length > shownCount && (
            <div className="text-center"><button type="button" className={PLAIN} onClick={() => setShownCount((c) => c + PAGE)}>Show more ({visible.length - shownCount} left)</button></div>
          )}
        </>
      )}

      {saved.length > 0 && (
        <div className="overflow-x-auto rounded-md border bg-white">
          <div className="border-b px-3 py-2 text-[12.5px] text-gray-700"><b>{saved.length} saved as Draft.</b> Open each one to attach its document, and to submit it for approval.</div>
          <table className="w-full min-w-[640px] text-[12.5px]">
            <thead className="bg-gray-50 text-gray-600"><tr>{["Site", "Note No", "Date", "Invoice No", W.party, "Total", "Status"].map((h, i) => <th key={h} className={`px-3 py-1.5 font-medium ${i === 5 ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
            <tbody>
              {saved.map((s) => (
                <tr key={s.id} className="border-t">
                  <td className="whitespace-nowrap px-3 py-1.5">{s.site}</td>
                  <td className="whitespace-nowrap px-3 py-1.5"><button type="button" onClick={() => openDraft(s)} title={s.site === projectCode ? "Open the draft" : `Opens site ${s.site} first`} className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline">{s.fullNo} <ExternalLink size={12} /></button></td>
                  <td className="whitespace-nowrap px-3 py-1.5">{dmy(s.date)}</td>
                  <td className="whitespace-nowrap px-3 py-1.5">{s.invoiceNo}</td>
                  <td className="max-w-[320px] truncate px-3 py-1.5" title={s.partyName}>{s.partyName}</td>
                  <td className="whitespace-nowrap px-3 py-1.5 text-right tabular-nums">{formatAmount(s.totalAmount)}</td>
                  <td className="px-3 py-1.5">{s.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {choosing && <InvoiceChooser options={options} title={W.title} party={W.party} openSite={projectCode} onFill={fillHere} onClose={() => setChoosing(false)}
        onExcel={(chosen) => { setChoosing(false); excel(startWith([], chosen).flatMap((n) => n.rows), false); }} />}

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Save {ready.length} {ready.length === 1 ? W.title.toLowerCase() : many} as Draft?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-1.5 text-left text-[13px] text-gray-700">
                {[...perSite, ["Basic", formatAmount(ready.reduce((s, n) => s + sumsOf(n).basic, 0))], ["GST", formatAmount(ready.reduce((s, n) => s + sumsOf(n).gst, 0))], ["Total", formatAmount(readyTotal)]].map(([k, v]) => (
                  <div key={k} className="flex gap-2"><span className="w-[80px] shrink-0 text-gray-500">{k}</span><span className="min-w-0 break-words font-medium">{v}</span></div>
                ))}
                {warned.length > 0 && (
                  <div className="max-h-[140px] overflow-auto rounded border border-amber-300 bg-amber-50 px-2 py-1.5 text-amber-800">
                    <div className="flex items-center gap-1 font-medium"><AlertTriangle size={13} /> Please look at {warned.length === 1 ? "this one" : "these"} again:</div>
                    {warned.slice(0, 8).map((n) => <div key={n.key}>{n.fullNo}: {n.warnings.join(". ")}</div>)}
                    {warned.length > 8 && <div>and {warned.length - 8} more</div>}
                  </div>
                )}
                {wrong.length > 0 && <div>{wrong.length} with mistakes stay on this page and are not saved.</div>}
                <div>Nothing goes to the accounts until a note is submitted and approved.</div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Back</AlertDialogCancel>
            <AlertDialogAction onClick={save}>Save as Draft</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
