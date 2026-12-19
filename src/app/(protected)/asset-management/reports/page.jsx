"use client";

// Asset Reports (ASSET_MANAGEMENT_PLAN.md §11 "P4 design" Q3): holdings (today or a past date),
// movements, outstanding & overdue with ageing, maintenance, disposals, reconciliation.
// Scope = the selected project, or the whole company with the "Asset Reports (Company)" page.
// Every tab exports what it shows to Excel.

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

import DataTable from "@/components/common/DataTable";
import PageHeader from "@/components/layout/PageHeader";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { getPageActions } from "@/components/common/PageActionButtons";
import { KpiCard, fmtNumber } from "@/components/common/dashboard";
import { getPageAccess } from "@/helper/getPageAccess";
import { apiRequest } from "@/lib/apiClient";
import {
  AM, AM_PATHS, BUCKET_LABEL, Pill, downloadXlsx, money, qty, slotText, useProjectCode,
} from "@/lib/assetMgmt";

const R = AM.REPORTS;
const TABS = [
  { key: "holdings", label: "Holdings" },
  { key: "movements", label: "Movements" },
  { key: "outstanding", label: "Outstanding & overdue" },
  { key: "maintenance", label: "Maintenance" },
  { key: "disposals", label: "Disposals" },
  { key: "reconciliation", label: "Reconciliation", orgOnly: true },
];
const KIND_LABEL = { LOAN_LENT: "Lent", LOAN_BORROWED: "Borrowed", CUSTODY: "Custody" };
const DISPOSAL_TYPE = { SCRAP: "Scrap", SALE: "Sale", WRITE_OFF: "Write-off" };
const BUCKETS = ["AVAILABLE", "IN_USE", "MAINTENANCE", "DAMAGED", "EARMARKED", "IN_TRANSIT"];
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

const inputCls = "rounded border border-gray-300 px-2 py-1 text-xs";

function Field({ label, children }) {
  return (
    <label className="flex flex-col gap-0.5">
      <span className="text-[10px] font-semibold uppercase tracking-wide text-gray-500">{label}</span>
      {children}
    </label>
  );
}

export default function Page() {
  const router = useRouter();
  const params = useSearchParams();
  const access = getPageAccess({ pageCode: "am_asset_register", pageType: "LIST" });
  const projectCode = useProjectCode();
  const actions = getPageActions({ router });

  const [tab, setTab] = useState(TABS.some((t) => t.key === params.get("tab")) ? params.get("tab") : "holdings");
  const [org, setOrg] = useState(false);          // may see company-wide
  const [scope, setScope] = useState("project");  // project | org
  const [asOf, setAsOf] = useState("");
  const [range, setRange] = useState({ from: "", to: "" });
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [result, setResult] = useState({ url: null, data: null }); // last loaded report

  useEffect(() => {
    apiRequest({ url: R.ACCESS }).then((r) => setOrg(!!r.data?.org)).catch(() => setOrg(false));
  }, []);

  const scopeQ = scope === "org" ? "scope=org" : `projectCode=${projectCode}`;
  const rangeQ = `${range.from ? `&from=${range.from}` : ""}${range.to ? `&to=${range.to}` : ""}`;
  const url = useMemo(() => {
    switch (tab) {
      case "holdings": return `${R.HOLDINGS}?${scopeQ}${asOf ? `&asOf=${asOf}` : ""}`;
      case "movements": return `${AM.LEDGER}?${scope === "org" ? "" : `projectCode=${projectCode}`}${rangeQ}`;
      case "outstanding": return `${R.OUTSTANDING}?${scopeQ}${overdueOnly ? "&overdue=1" : ""}`;
      case "maintenance": return `${R.MAINTENANCE}?${scopeQ}${rangeQ}&dueWithin=7`;
      case "disposals": return `${R.DISPOSALS}?${scopeQ}${rangeQ}`;
      case "reconciliation": return R.RECONCILIATION;
      default: return null;
    }
  }, [tab, scopeQ, asOf, rangeQ, overdueOnly, scope, projectCode]);

  const canLoad = access.allowed && !!url && !(scope === "project" && !projectCode)
    && !(tab === "reconciliation" && !org);
  useEffect(() => {
    if (!canLoad) return;
    let live = true;
    apiRequest({ url })
      .then((r) => live && setResult({ url, data: r.data }))
      .catch((e) => {
        if (!live) return;
        setResult({ url, data: null });
        toast.error(e.message || "Failed to load the report");
      });
    return () => { live = false; };
  }, [url, canLoad]);
  const data = result.url === url ? result.data : null;
  const loading = canLoad && result.url !== url;

  const showProject = scope === "org";
  const view = useMemo(() => buildView(tab, data, { showProject, router }), [tab, data, showProject, router]);

  if (!access.allowed) return <PageNotAvailable />;

  const where = scope === "org" ? "company" : projectCode;
  const exportIt = () => {
    if (!view.rows.length) return toast.info("Nothing to export");
    const name = `asset-${tab}-${where}-${tab === "holdings" ? asOf || today() : today()}`;
    downloadXlsx(name, TABS.find((t) => t.key === tab).label, view.columns.filter((c) => c.xl).map((c) => ({
      header: c.header, value: c.xl,
    })), view.rows);
  };

  return (
    <HeaderWrapper header={<PageHeader actions={actions} />}>
      <div className="space-y-3 p-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex rounded-md border border-gray-300 text-xs" role="group" aria-label="Scope">
            <button type="button" onClick={() => setScope("project")}
              className={`px-3 py-1.5 ${scope === "project" ? "bg-[#1e40af] text-white" : "text-gray-700"}`}>
              This project {projectCode ? `(${projectCode})` : ""}
            </button>
            <button type="button" disabled={!org} onClick={() => setScope("org")}
              title={org ? "" : "Needs the 'Asset Reports (Company)' page"}
              className={`px-3 py-1.5 ${scope === "org" ? "bg-[#1e40af] text-white" : "text-gray-700"} disabled:cursor-not-allowed disabled:text-gray-300`}>
              Company
            </button>
          </div>
          {tab === "holdings" && (
            <Field label="As of">
              <input type="date" className={inputCls} value={asOf} max={today()}
                onChange={(e) => setAsOf(e.target.value)} />
            </Field>
          )}
          {["movements", "maintenance", "disposals"].includes(tab) && (
            <>
              <Field label="From">
                <input type="date" className={inputCls} value={range.from}
                  onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} />
              </Field>
              <Field label="To">
                <input type="date" className={inputCls} value={range.to}
                  onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} />
              </Field>
            </>
          )}
          {tab === "outstanding" && (
            <label className="flex items-center gap-1.5 pb-1 text-xs text-gray-700">
              <input type="checkbox" checked={overdueOnly} onChange={(e) => setOverdueOnly(e.target.checked)} />
              Overdue only
            </label>
          )}
          <button type="button" onClick={exportIt}
            className="ml-auto rounded-md border border-green-700 px-3 py-1 text-xs font-semibold text-green-700 hover:bg-green-50">
            Export to Excel
          </button>
        </div>

        <div className="flex gap-1 border-b border-gray-200" role="tablist">
          {TABS.filter((t) => !t.orgOnly || org).map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
              className={`border-b-2 px-3 py-1.5 text-xs font-semibold ${
                tab === t.key ? "border-[#1e40af] text-[#1e40af]" : "border-transparent text-gray-600 hover:text-gray-900"}`}>
              {t.label}
            </button>
          ))}
        </div>

        {view.hint && <p className="text-[12px] text-gray-500">{view.hint}</p>}
        {view.kpis && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-6">
            {view.kpis.map((k) => <KpiCard key={k.label} compact {...k} />)}
          </div>
        )}
        {loading ? (
          <div className="flex h-[240px] items-center justify-center"><EdoxMark size={32} /></div>
        ) : (
          <>
            <DataTable key={`${tab}-${scope}`} columns={view.columns} data={view.rows} showCreatedOn={false}
              clickAnyCell onRowClick={view.onRowClick} />
            {view.extra}
          </>
        )}
      </div>
    </HeaderWrapper>
  );
}

// ── one builder per tab: columns (with `xl` = Excel cell), rows, KPIs, hint ──

function sl(rows) {
  return rows.map((r, i) => ({ ...r, sl: i + 1 }));
}

function buildView(tab, data, { showProject, router }) {
  const proj = showProject ? [{ header: "Project", accessor: "projectCode", width: "100px", xl: (r) => r.projectCode }] : [];
  const SL = { header: "Sl. No", accessor: "sl", width: "60px" };
  if (!data) return { columns: [SL], rows: [] };

  if (tab === "holdings") {
    const rows = sl(data.rows || []);
    const sum = (k) => rows.reduce((t, r) => t + (r[k] || 0), 0);
    return {
      hint: `Position as of ${data.asOf} at purchase cost. Owned = ours wherever it is; At site = physically here (borrowed included).`,
      kpis: [
        { label: "Owned", value: fmtNumber(sum("owned")), sub: money(sum("ownedValue")), tone: "blue" },
        { label: "At site", value: fmtNumber(sum("atSite")), sub: money(sum("atSiteValue")) },
        { label: "Lent out", value: fmtNumber(sum("lentOut")) },
        { label: "Borrowed", value: fmtNumber(sum("borrowed")) },
      ],
      rows,
      onRowClick: (r) => router.push(`${AM_PATHS.REGISTER}/${encodeURIComponent(r.assetCode)}`),
      columns: [
        SL, ...proj,
        { header: "Asset Code", accessor: "assetCode", width: "110px", xl: (r) => r.assetCode },
        { header: "Asset Name", accessor: "assetName", xl: (r) => r.assetName },
        { header: "Owned", accessor: "owned", width: "75px", align: "right", render: (r) => qty(r.owned), xl: (r) => r.owned },
        { header: "Value (owned)", accessor: "ownedValue", width: "110px", align: "right", render: (r) => money(r.ownedValue), xl: (r) => r.ownedValue },
        { header: "At Site", accessor: "atSite", width: "75px", align: "right", render: (r) => qty(r.atSite), xl: (r) => r.atSite },
        ...BUCKETS.map((b) => ({
          header: BUCKET_LABEL[b], accessor: `b_${b}`, width: "85px", align: "right",
          render: (r) => (r.buckets?.[b] ? qty(r.buckets[b]) : ""), xl: (r) => r.buckets?.[b] || 0,
        })),
        { header: "Lent Out", accessor: "lentOut", width: "80px", align: "right", render: (r) => (r.lentOut ? qty(r.lentOut) : ""), xl: (r) => r.lentOut },
        { header: "Borrowed", accessor: "borrowed", width: "80px", align: "right", render: (r) => (r.borrowed ? qty(r.borrowed) : ""), xl: (r) => r.borrowed },
      ],
    };
  }

  if (tab === "movements") {
    const rows = sl(data || []);
    return {
      hint: "Every quantity move in the asset ledger (newest first, up to 5000). Reversal rows are marked.",
      rows,
      columns: [
        SL,
        { header: "Date", accessor: "txnDate", width: "95px", xl: (r) => r.txnDate },
        { header: "Movement", accessor: "txnLabel", width: "170px", xl: (r) => (r.isReversal ? `Reversal: ${r.txnLabel}` : r.txnLabel),
          render: (r) => (
            <span className={r.isReversed ? "text-gray-400 line-through" : ""}>
              {r.isReversal && <Pill text="Reversal" cls="mr-1 bg-gray-200 text-gray-700" />}{r.txnLabel}
            </span>
          ) },
        { header: "Asset", accessor: "assetCode", width: "100px", xl: (r) => r.assetCode },
        { header: "Batch / Unit", accessor: "batchNo", width: "130px", render: (r) => r.unitTag || r.batchNo, xl: (r) => r.unitTag || r.batchNo },
        { header: "Qty", accessor: "qty", width: "65px", align: "right", render: (r) => qty(r.qty), xl: (r) => r.qty },
        { header: "From", accessor: "from", width: "170px", render: (r) => slotText(r.fromOwner, r.fromHolder, r.fromBucket), xl: (r) => slotText(r.fromOwner, r.fromHolder, r.fromBucket) },
        { header: "To", accessor: "to", width: "170px", render: (r) => slotText(r.toOwner, r.toHolder, r.toBucket), xl: (r) => slotText(r.toOwner, r.toHolder, r.toBucket) },
        { header: "Document", accessor: "refNo", width: "120px", xl: (r) => r.refNo },
        { header: "By", accessor: "createdBy", width: "100px", xl: (r) => r.createdBy },
        { header: "Remarks", accessor: "remarks", xl: (r) => r.remarks },
      ],
    };
  }

  if (tab === "outstanding") {
    const rows = sl(data.rows || []);
    const link = (r) => (r.kind === "CUSTODY" ? `${AM_PATHS.CUSTODY}/${r.id}` : `${AM_PATHS.LOANS}/${r.id}`);
    return {
      hint: "Open loans (both sides) and custody slips. Ageing counts days past the due date.",
      kpis: (data.ageing || []).map((a) => ({
        label: a.bucket, value: fmtNumber(a.count), sub: `${fmtNumber(a.qty)} qty`, tone: a.count ? "red" : "gray",
      })),
      rows,
      onRowClick: (r) => router.push(link(r)),
      columns: [
        SL, ...proj,
        { header: "Type", accessor: "kind", width: "85px", render: (r) => KIND_LABEL[r.kind], xl: (r) => KIND_LABEL[r.kind] },
        { header: "Document", accessor: "docNo", width: "110px", xl: (r) => r.docNo },
        { header: "With", accessor: "counterparty", width: "150px", xl: (r) => r.counterparty },
        { header: "Assets", accessor: "assets", xl: (r) => r.assets },
        { header: "Since", accessor: "since", width: "95px", xl: (r) => r.since },
        { header: "Due", accessor: "due", width: "95px", xl: (r) => r.due },
        { header: "Qty Out", accessor: "qty", width: "110px", align: "right", render: (r) => r.qtyText || qty(r.qty), xl: (r) => r.qtyText || r.qty },
        { header: "Value", accessor: "value", width: "100px", align: "right", render: (r) => money(r.value), xl: (r) => r.value },
        { header: "Overdue", accessor: "daysOverdue", width: "110px", xl: (r) => r.daysOverdue || "",
          render: (r) => (r.daysOverdue ? <Pill text={`${r.daysOverdue} d · ${r.ageing}`} cls="bg-red-100 text-red-700" /> : "") },
      ],
    };
  }

  if (tab === "maintenance") {
    const rows = sl(data.rows || []);
    const cost = rows.reduce((t, r) => t + (r.cost || 0), 0);
    const hours = rows.reduce((t, r) => t + (r.downtimeHours || 0), 0);
    return {
      hint: "Maintenance records (cancelled left out). Cost is for information only — it is not posted.",
      kpis: [
        { label: "Records", value: fmtNumber(rows.length) },
        { label: "Open", value: fmtNumber(rows.filter((r) => r.status === "OPEN").length), tone: "amber" },
        { label: "Downtime", value: fmtNumber(hours), unit: "h" },
        { label: "Cost", value: money(cost) },
        { label: "Service due (7 days)", value: fmtNumber((data.serviceDue || []).length), tone: (data.serviceDue || []).length ? "red" : "gray" },
      ],
      rows,
      onRowClick: (r) => router.push(`${AM_PATHS.MAINTENANCE}/${r.id}`),
      columns: [
        SL, ...proj,
        { header: "Record", accessor: "maintNo", width: "100px", xl: (r) => r.maintNo },
        { header: "Asset", accessor: "assetCode", width: "100px", xl: (r) => r.assetCode },
        { header: "Unit / Qty", accessor: "unitTag", width: "110px", render: (r) => r.unitTag || qty(r.qty), xl: (r) => r.unitTag || r.qty },
        { header: "Type", accessor: "maintType", width: "100px", xl: (r) => r.maintType },
        { header: "By", accessor: "vendorName", width: "130px", render: (r) => (r.doneBy === "VENDOR" ? r.vendorName : "In-house"), xl: (r) => (r.doneBy === "VENDOR" ? r.vendorName : "In-house") },
        { header: "Start", accessor: "startDate", width: "95px", xl: (r) => r.startDate },
        { header: "End", accessor: "endDate", width: "95px", xl: (r) => r.endDate },
        { header: "Outcome", accessor: "outcome", width: "100px", xl: (r) => r.outcome || r.status },
        { header: "Downtime (h)", accessor: "downtimeHours", width: "95px", align: "right", xl: (r) => r.downtimeHours },
        { header: "Cost", accessor: "cost", width: "90px", align: "right", render: (r) => money(r.cost), xl: (r) => r.cost },
        { header: "Next Service", accessor: "nextServiceDue", width: "105px", xl: (r) => r.nextServiceDue,
          render: (r) => (r.serviceDue ? <span className="font-semibold text-red-600">{r.nextServiceDue}</span> : r.nextServiceDue) },
      ],
      extra: (
        <div className="grid gap-3 lg:grid-cols-2">
          <SummaryTable title="By Asset Code" rows={data.byAsset} first={(r) => `${r.assetCode} ${r.name || ""}`} />
          <SummaryTable title="By vendor" rows={data.byVendor} first={(r) => r.vendor || "—"} />
        </div>
      ),
    };
  }

  if (tab === "disposals") {
    const rows = sl(data.rows || []);
    const pending = data.awaitingAccounting || [];
    return {
      hint: "Approved disposals and their posted value (book value at cost; Dr disposal-loss ledger / Cr asset ledger).",
      kpis: [
        { label: "Disposals", value: fmtNumber(rows.length) },
        ...Object.entries(data.byType || {}).map(([k, v]) => ({ label: DISPOSAL_TYPE[k] || k, value: money(v) })),
        { label: "Write-offs not yet booked", value: fmtNumber(pending.length), tone: pending.length ? "amber" : "gray",
          sub: pending.map((p) => p.disposalNo).join(", ") },
      ],
      rows,
      onRowClick: (r) => router.push(`${AM_PATHS.DISPOSAL}/${r.id}`),
      columns: [
        SL, ...proj,
        { header: "Disposal No", accessor: "disposalNo", width: "110px", xl: (r) => r.disposalNo },
        { header: "Date", accessor: "disposalDate", width: "95px", xl: (r) => r.disposalDate },
        { header: "Type", accessor: "disposalType", width: "90px", render: (r) => DISPOSAL_TYPE[r.disposalType], xl: (r) => DISPOSAL_TYPE[r.disposalType] },
        { header: "Assets", accessor: "assets", xl: (r) => r.assets },
        { header: "Qty", accessor: "totalQty", width: "65px", align: "right", render: (r) => qty(r.totalQty), xl: (r) => r.totalQty },
        { header: "Book Value", accessor: "totalValue", width: "105px", align: "right", render: (r) => money(r.totalValue), xl: (r) => r.totalValue },
        { header: "Proceeds (exp.)", accessor: "expectedProceeds", width: "110px", align: "right", render: (r) => money(r.expectedProceeds), xl: (r) => r.expectedProceeds },
        { header: "Buyer", accessor: "buyerName", width: "120px", xl: (r) => r.buyerName },
        { header: "Voucher", accessor: "voucherNo", width: "110px", xl: (r) => r.voucherNo },
        { header: "Source", accessor: "sourceIncidentNo", width: "120px", xl: (r) => r.sourceIncidentNo,
          render: (r) => (r.sourceIncidentNo ? `Loan loss ${r.sourceIncidentNo}` : "") },
      ],
    };
  }

  if (tab === "reconciliation") {
    const rows = sl(data.problems || []);
    return {
      hint: data.ok
        ? "All checks pass: positions match the ledger, every batch balances, tagged units match positions."
        : "These must be investigated: the register and its ledger disagree.",
      kpis: [{ label: "Problems", value: fmtNumber(rows.length), tone: rows.length ? "red" : "emerald" }],
      rows,
      columns: [
        SL,
        { header: "Check", accessor: "check", width: "170px", xl: (r) => r.check },
        { header: "Asset", accessor: "assetCode", width: "100px", xl: (r) => r.assetCode },
        { header: "Batch", accessor: "batchNo", width: "110px", render: (r) => r.batchNo || r.batchId, xl: (r) => r.batchNo || r.batchId },
        { header: "Slot", accessor: "slot", width: "200px", xl: (r) => r.slot },
        { header: "Details", accessor: "details", xl: (r) => detailText(r), render: (r) => detailText(r) },
      ],
    };
  }
  return { columns: [SL], rows: [] };
}

function detailText(r) {
  const keys = ["positions", "ledger", "activeUnits", "received", "entered", "left", "inRegister"];
  return keys.filter((k) => r[k] != null).map((k) => `${k} ${r[k]}`).join(" · ");
}

function SummaryTable({ title, rows = [], first }) {
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-3">
      <h3 className="mb-2 text-xs font-semibold text-gray-700">{title}</h3>
      {rows.length ? (
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-[10px] uppercase tracking-wide text-gray-500">
              <th className="py-1">Name</th><th className="py-1 text-right">Records</th>
              <th className="py-1 text-right">Downtime (h)</th><th className="py-1 text-right">Cost</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={first(r)} className="border-t border-gray-100">
                <td className="py-1">{first(r)}</td>
                <td className="py-1 text-right tabular-nums">{r.records}</td>
                <td className="py-1 text-right tabular-nums">{fmtNumber(r.downtimeHours)}</td>
                <td className="py-1 text-right tabular-nums">{money(r.cost)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="py-4 text-center text-xs text-gray-400">Nothing to show</p>
      )}
    </section>
  );
}
