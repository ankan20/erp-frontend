// Asset Management helpers (backend: erp_backend/app/modules/asset_management,
// design in erp_backend/ASSET_MANAGEMENT_PLAN.md). UI bits reuse the planning kit.

import Link from "next/link";
import { API_ENDPOINTS } from "@/config/api.config";
import { qty } from "@/lib/planning";
import { downloadReport, toDate } from "@/lib/excel/erpExcel";

export {
  useProjectCode, STATUS_STYLE, Pill, Btn, qty, num, inputBase, inputCls, thCls, tdCls,
} from "@/lib/planning";

export const AM = API_ENDPOINTS.ASSET_MGMT;

export const AM_PATHS = {
  REGISTER: "/asset-management/asset-register",
  BATCH: "/asset-management/asset-register/batch",
  UNIT: "/asset-management/asset-register/unit",
  OPENING: "/asset-management/opening-registration",
  TAG: "/asset-management/tag-units",
  LOANS: "/asset-management/loans",
  RECEIPTS: "/asset-management/asset-receipts",
  RETURNS: "/asset-management/loan-returns",
  INCIDENTS: "/asset-management/loan-incidents",
  CUSTODY: "/asset-management/daily-issue-return",
  MAINTENANCE: "/asset-management/maintenance-repair",
  DISPOSAL: "/asset-management/depreciation-disposal",
  DASHBOARD: "/asset-management/dashboard",
  ORG_DASHBOARD: "/asset-management/org-dashboard",
  REPORTS: "/asset-management/reports",
};

/** ₹ amount, no decimals ("₹1,20,000"); blank for null. */
export const money = (v) =>
  v == null || v === "" ? "" : `₹${Number(v).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

/**
 * Download rows as an .xlsx file.
 * cols: [{ header, value: (row) => cell }] — what the sheet shows, in order.
 */
export function downloadXlsx(fileName, sheetName, cols, rows, lines = []) {
  const columns = cols.map((c) => {
    const values = rows.map((r) => c.value(r)).filter((v) => v !== null && v !== undefined && v !== "");
    const longest = Math.max(c.header.length, ...values.slice(0, 300).map((v) => String(v).length));
    const type = values.length && values.every((v) => typeof v === "number") ? (/value|cost|amount|rate|price|₹/i.test(c.header) ? "money" : "plain") : values.length && values.every((v) => toDate(v)) ? "date" : "text";
    return { head: c.header, get: (r) => c.value(r) ?? "", type, width: type === "money" ? 16 : type === "date" ? 13 : Math.min(38, Math.max(10, longest + 3)) };
  });
  return downloadReport({ file: fileName, title: sheetName.toUpperCase(), sheet: sheetName, lines, columns, rows });
}

export const CUSTODY_STATUS_STYLE = {
  OPEN: "bg-amber-100 text-amber-800",
  PARTIALLY_RETURNED: "bg-indigo-100 text-indigo-700",
  CLOSED: "bg-green-100 text-green-700",
  CANCELLED: "bg-gray-100 text-gray-600",
  OVERDUE: "bg-red-100 text-red-700",
};
export const MAINT_STATUS_STYLE = {
  OPEN: "bg-orange-100 text-orange-700",
  CLOSED: "bg-green-100 text-green-700",
  CANCELLED: "bg-gray-100 text-gray-600",
};

export const LOAN_STATUS_STYLE = {
  IN_TRANSIT: "bg-blue-100 text-blue-700",
  OPEN: "bg-amber-100 text-amber-800",
  PARTIALLY_RETURNED: "bg-indigo-100 text-indigo-700",
  SETTLED: "bg-green-100 text-green-700",
  CANCELLED: "bg-gray-100 text-gray-600",
};
export const loanStatusText = (s) => (s || "").toLowerCase().replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

export const BUCKET_LABEL = {
  AVAILABLE: "Available",
  IN_TRANSIT: "In transit",
  EARMARKED: "Earmarked",
  ALLOCATED: "Allocated",
  IN_USE: "In use",
  MAINTENANCE: "Maintenance",
  DAMAGED: "Damaged",
};

/** Bucket colours for charts (same families as BUCKET_STYLE), in stacking order. */
export const BUCKET_LEGEND = [
  { key: "AVAILABLE", label: "Available", color: "#16a34a" },
  { key: "IN_USE", label: "In use", color: "#d97706" },
  { key: "MAINTENANCE", label: "Maintenance", color: "#ea580c" },
  { key: "DAMAGED", label: "Damaged", color: "#dc2626" },
  { key: "EARMARKED", label: "Earmarked", color: "#4f46e5" },
  { key: "IN_TRANSIT", label: "In transit", color: "#2563eb" },
  { key: "ALLOCATED", label: "Allocated", color: "#ca8a04" },
];

export const BUCKET_STYLE = {
  AVAILABLE: "bg-green-100 text-green-700",
  IN_TRANSIT: "bg-blue-100 text-blue-700",
  EARMARKED: "bg-indigo-100 text-indigo-700",
  ALLOCATED: "bg-amber-100 text-amber-800",
  IN_USE: "bg-amber-100 text-amber-800",
  MAINTENANCE: "bg-orange-100 text-orange-700",
  DAMAGED: "bg-red-100 text-red-700",
};

export const TRACKING_LABEL = { BATCH: "By quantity", INDIVIDUAL: "Tagged units" };

/** GRN categories whose Asset Code lines make a new batch in the register. */
export const isPurchaseGrn = (category) =>
  ["purchases_order", "with_out_purchases_order"].includes(String(category || "").toLowerCase());

const batchName = (b, many) =>
  `${b.batchNo}${b.supplierBatchNo ? ` (Lot ${b.supplierBatchNo})` : ""}${many ? ` × ${qty(b.qty)}` : ""}`;

const unitName = (u) => (u.serialNo ? `${u.unitTag} / ${u.serialNo}` : u.unitTag);

/** Batch and serial numbers of a GRN / GIN line as text lines, for prints and downloads. */
export const trackingLines = (it) => {
  if (!it) return [];
  const batches = it.batches || [];
  const units = it.units || [];
  const typed = (it.serials || []).map((s) => s.serialNo);
  return [
    batches.length
      ? `Batch${it.batchesPlanned ? " (planned)" : ""}: ${batches.map((b) => batchName(b, batches.length > 1)).join(", ")}`
      : it.supplierBatchNo ? `Vendor batch / lot: ${it.supplierBatchNo}` : "",
    units.length
      ? `Serial: ${units.map(unitName).join(", ")}`
      : typed.length ? `Serial: ${typed.join(", ")}` : "",
  ].filter(Boolean);
};

/** Asset batches have a page of their own; a stock batch opens the GRN it came on. */
const batchHref = (b) => {
  if (!b.isStock) return `${AM_PATHS.BATCH}/${b.batchId}`;
  return b.grnId ? `/resource-management/material/grn/${b.grnId}` : null;
};

/** The same on screen, each number opening its page in the Asset Register. */
export function TrackingInfo({ item }) {
  const batches = item?.batches || [];
  const units = item?.units || [];
  const typed = item?.serials || [];
  const link = "text-blue-700 hover:underline";
  return (
    <div className="space-y-0.5 px-1 text-[12px]">
      {batches.length > 0 ? (
        <div>
          {batches.map((b) => (
            <div key={b.batchId ?? b.batchNo} className="whitespace-nowrap">
              {batchHref(b)
                ? <Link className={`font-semibold ${link}`} href={batchHref(b)}>{b.batchNo}</Link>
                : <span className="font-semibold">{b.batchNo}</span>}
              {b.supplierBatchNo && <span className="text-gray-600"> · Lot {b.supplierBatchNo}</span>}
              {batches.length > 1 && <span className="text-gray-600"> × {qty(b.qty)}</span>}
              {b.unitCost != null && <span className="text-gray-500"> @ {qty(b.unitCost)}</span>}
            </div>
          ))}
          {item.batchesPlanned && !item.assetBatchId && !item.stockBatchId && !units.length && (
            <div className="text-[11px] text-amber-700">oldest first — fixed on approval</div>
          )}
        </div>
      ) : (
        item?.supplierBatchNo && <div>Lot {item.supplierBatchNo}</div>
      )}
      {units.length > 0 ? (
        <div className="flex max-h-[90px] flex-wrap gap-x-2 overflow-auto">
          {units.map((u) => (
            <Link key={u.id} className={`whitespace-nowrap ${link}`} href={`${AM_PATHS.UNIT}/${u.id}`}>{unitName(u)}</Link>
          ))}
        </div>
      ) : (
        typed.length > 0 && <div className="max-h-[90px] overflow-auto">{typed.map((s) => s.serialNo).join(", ")}</div>
      )}
      {item?.untagged > 0 && batches[0] && (
        <Link className="text-[11px] text-amber-700 underline" href={`${AM_PATHS.TAG}?batchId=${batches[0].batchId}`}>
          {item.untagged} unit(s) still to tag
        </Link>
      )}
    </div>
  );
}

/** Purchase rate (not rounded) of what a GIN line takes: picked units / chosen batch / oldest first. */
export const lineRate = (avail, line) => {
  const batches = avail?.batches || [];
  let parts;
  if (line.unitIds?.length) {
    parts = batches.map((b) => [b, b.units.filter((u) => line.unitIds.includes(u.id)).length]);
  } else if (line.assetBatchId) {
    parts = batches.filter((b) => String(b.batchId) === String(line.assetBatchId)).map((b) => [b, 1]);
  } else {
    let left = Number(line.issueQty) || 0;
    parts = batches.map((b) => {
      const take = Math.min(left, b.free);
      left -= take;
      return [b, take];
    });
  }
  parts = parts.filter(([b, q]) => q > 0 && b.unitCost != null);
  const total = parts.reduce((s, [, q]) => s + q, 0);
  return total ? parts.reduce((s, [b, q]) => s + b.unitCost * q, 0) / total : 0;
};

/** Where a batch came from → its document page. */
export const sourceHref = (b) =>
  b?.sourceType === "OPENING"
    ? `${AM_PATHS.OPENING}/${b.sourceId}`
    : b?.grnId
      ? `/resource-management/material/grn/${b.grnId}`
      : null;

/** The GRN / GIN / opening registration behind an asset ledger row. */
export const ledgerDocHref = (r) =>
  ({
    GRN: `/resource-management/material/grn/${r.refId}`,
    GIN: `/resource-management/material/gin/${r.refId}`,
    OPENING: `${AM_PATHS.OPENING}/${r.refId}`,
  })[r.refType] || null;

/** "PRJ-A → PRJ-B" style from/to for a ledger row. */
export const slotText = (owner, holder, bucket) => {
  if (!bucket) return "—";
  const who = owner === holder ? owner : `${owner} (held by ${holder})`;
  return `${who} · ${BUCKET_LABEL[bucket] || bucket}`;
};

/** Paste of serials: one unit per line; "serial, make, model" columns optional (comma or tab). */
export const parseSerialPaste = (text) =>
  (text || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [serialNo = "", make = "", modelNo = ""] = l.split(/\t|,/).map((x) => x.trim());
      return { serialNo, make, modelNo };
    });

// A loan mixing assets (Nos) and items (BAG, KG…) gets byUnit from the API — show
// "2 Nos + 30 BAG" rather than one meaningless sum. Single-unit loans fall back to qty().
export const loanQty = (r, key) => {
  const parts = (r?.byUnit || []).filter((u) => Number(u[key]) > 0).map((u) => `${qty(u[key])} ${u.unit}`);
  if (r?.byUnit?.length) return parts.length ? parts.join(" + ") : qty(0);
  return qty(r?.[key]);
};
