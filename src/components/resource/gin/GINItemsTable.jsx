"use client";

import ExpandableTextField from "@/components/common/ExpandableTextField";
import SearchableSelect from "@/components/common/SearchableSelect";
import QtyInput from "@/components/common/QtyInput";
import { getInputClass } from "@/lib/formStyles";
import { useColumnResize } from "@/hooks/useColumnResize";
import { TrackingInfo, inputCls, qty as fmtQty } from "@/lib/assetMgmt";
import HistorySuggestButton from "@/components/common/history-suggest/HistorySuggestButton";

const fmtNum = (v) => {
  const n = Number(v);
  if (!n && n !== 0) return "";
  return n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

// ── HEADER CELL ───────────────────────────────────────────────────────────────
const TH = ({ children, w = "auto", center = false }) => (
  <th
    style={{ minWidth: w, width: w }}
    className={`
      sticky top-0 z-10
      border border-[#b7bcc5]
      bg-[#d2d2d2]
      px-1 py-1
      text-[12px] font-semibold
      whitespace-nowrap align-middle
      ${center ? "text-center" : "text-left"}
    `}
  >
    {children}
  </th>
);

// ── DATA CELL ─────────────────────────────────────────────────────────────────
const TD = ({ children, center = false, className = "" }) => (
  <td
    className={`
      border border-[#d5d5d5]
      px-[2px] py-[2px]
      text-[12px] align-top
      bg-[#faf7e6]
      ${center ? "text-center" : ""}
      ${className}
    `}
  >
    {children}
  </td>
);

// ── READ-ONLY CELL ────────────────────────────────────────────────────────────
const ReadCell = ({ value, disabled = true, right = false }) => (
  <div
    className={`
      ${getInputClass(false, disabled)}
      h-[28px] px-2
      flex items-center
      text-[12px] border-0 bg-transparent
      min-w-[60px]
      ${right ? "justify-end" : ""}
    `}
  >
    {value ?? ""}
  </div>
);

// ── BATCH / SERIAL ────────────────────────────────────────────────────────────
// Stock items: one batch, or oldest first. Asset Codes on a PO line:
// By-quantity codes: one batch, or oldest first. Tagged-unit codes: tick the units.
function BatchCell({ item, index, avail, disabled, onAssetPick }) {
  if (disabled) return <TrackingInfo item={item} />;
  if (!item.isAsset) {
    if (!(Number(item.issueQty) > 0)) return null;
    if (!item.stockLocation) return <div className="px-1 text-[11px] text-gray-500">Pick the store to see its batches</div>;
    if (!avail) return <div className="px-1 text-[11px] text-gray-500">Reading batches…</div>;
    const old = avail.batches.find((b) => !b.batchId);
    const batches = avail.batches.filter((b) => b.batchId);
    if (!batches.length) return <div className="px-1 text-[11px] text-gray-500">Old stock, at its average rate</div>;
    return (
      <select
        className={`${inputCls} w-full`} aria-label={`Batch, line ${index + 1}`} value={item.stockBatchId || ""}
        onChange={(e) => onAssetPick(index, { stockBatchId: e.target.value })}
      >
        <option value="">Any batch (oldest first)</option>
        {old && <option disabled value="old">Old stock · {fmtQty(old.free)} left @ {fmtQty(old.unitCost)} · goes first</option>}
        {batches.map((b) => (
          <option key={b.batchId} value={b.batchId}>
            {b.batchNo}{b.supplierBatchNo ? ` · Lot ${b.supplierBatchNo}` : ""} · {fmtQty(b.free)} left
            {" "}@ {fmtQty(b.unitCost)} · {b.receiptDate}{b.sameOrder ? " · this order" : ""}
          </option>
        ))}
      </select>
    );
  }
  if (!avail) return <div className="px-1 text-[11px] text-gray-500">Reading the Asset Register…</div>;
  if (!avail.batches.length) {
    return <div className="px-1 text-[11px] text-gray-500">Nothing free in the Asset Register here</div>;
  }
  const individual = avail.trackingMode === "INDIVIDUAL";
  if (!individual) {
    return (
      <select
        className={`${inputCls} w-full`} aria-label={`Batch, line ${index + 1}`} value={item.assetBatchId || ""}
        onChange={(e) => onAssetPick(index, { assetBatchId: e.target.value })}
      >
        <option value="">Any batch (oldest first)</option>
        {avail.batches.map((b) => (
          <option key={b.batchId} value={b.batchId}>
            {b.batchNo}{b.supplierBatchNo ? ` · Lot ${b.supplierBatchNo}` : ""} · {fmtQty(b.free)} free
            {b.unitCost != null ? ` @ ${fmtQty(b.unitCost)}` : ""} · {b.receiptDate}
          </option>
        ))}
      </select>
    );
  }
  const picked = item.unitIds || [];
  const units = avail.batches.flatMap((b) => b.units.map((u) => ({ ...u, batchNo: b.batchNo })));
  const untagged = avail.batches.reduce((s, b) => s + b.untagged, 0);
  const toggle = (u) => {
    const unitIds = picked.includes(u.id) ? picked.filter((x) => x !== u.id) : [...picked, u.id];
    onAssetPick(index, { unitIds, issueQty: unitIds.length });
  };
  return (
    <div className="max-h-[120px] space-y-0.5 overflow-auto px-1">
      {units.map((u) => (
        <label key={u.id} className="flex items-center gap-1.5 whitespace-nowrap text-[12px]">
          <input
            type="checkbox" className="shrink-0" style={{ width: 14, height: 14, minWidth: 14 }}
            checked={picked.includes(u.id)} onChange={() => toggle(u)}
          />
          {u.unitTag}
          <span className="text-gray-500">{u.serialNo ? ` · ${u.serialNo}` : ""} · {u.batchNo}</span>
        </label>
      ))}
      {untagged > 0 && (
        <div className="text-[11px] text-amber-700">{untagged} unit(s) have no tag yet, so they can&apos;t be issued. Tag them first.</div>
      )}
    </div>
  );
}

// ── COMPONENT ─────────────────────────────────────────────────────────────────
export default function GINItemsTable({ items, onItemChange, disabled, storeLocations = [], isPoRequired, projectCode,
  availOf = () => undefined, stockOf = (it) => Number(it.stockQty ?? 0), onAssetPick }) {
  const { tableRef } = useColumnResize();

  if (!items?.length) {
    return (
      <div className="border rounded-sm p-4 text-center text-[13px] text-gray-400 italic">
        {isPoRequired
          ? "Select an Order No from the left panel to load items"
          : "Select an Issue Category to load stock items"}
      </div>
    );
  }

  // Compute totals
  const totalAmount = items.reduce((sum, it) => {
    const amt = Number(it.amount) || 0;
    return sum + amt;
  }, 0);

  return (
    <div className="border border-[#b7bcc5] overflow-hidden">
      <div className="overflow-x-auto overflow-y-auto max-h-[840px] w-full">
        <table ref={tableRef} className="erp-skin border-collapse text-[12px] min-w-[1300px] w-full">
          <thead>
            <tr>
              <TH w="50px"  center>SL no</TH>
              <TH w="120px">Item Code</TH>
              <TH w="200px">Item Name</TH>
              <TH w="70px"  center>Unit</TH>
              <TH w="100px" center>Stock Qty</TH>
              <TH w="110px" center>Issue Qty</TH>
              <TH w="250px">Batch / Serial No</TH>
              <TH w="110px" center>Rate</TH>
              <TH w="120px" center>Amount</TH>
              <TH w="180px">Store Location</TH>
              <TH w="180px">Item Used Location</TH>
            </tr>
          </thead>

          <tbody>
            {items.map((item, index) => {
              const avail = availOf(item);
              // tagged units: the quantity is the number of units ticked
              const byUnits = avail?.trackingMode === "INDIVIDUAL" && avail.batches.length > 0;
              const stockQty = stockOf(item);
              const issueQty = item.issueQty;
              const issueNum = issueQty === "" || issueQty == null ? 0 : Number(issueQty);
              const qtyError = issueNum > stockQty && issueNum > 0;
              const rate = Number(item.rate) || 0;
              const amount = Number(item.amount) || 0;

              return (
                <tr key={`${index}-${item.orderItemId ?? item.itemId ?? ''}`}>

                  <TD center>{index + 1}</TD>

                  <TD>
                    <ReadCell value={item.itemCode} />
                  </TD>

                  <TD>
                    <ExpandableTextField
                      value={item.itemName || ""}
                      onChange={() => {}}
                      disabled
                      title="Item Name"
                      minHeight="min-h-[28px]"
                      modalHeight="min-h-[180px]"
                    />
                  </TD>

                  <TD center>
                    <ReadCell value={item.itemUnit} />
                  </TD>

                  <TD center>
                    <div className="flex items-center gap-0.5">
                      <ReadCell value={stockQty} />
                      <HistorySuggestButton
                        context="item_stock"
                        params={{ itemCode: item.itemCode, projectCode, scope: undefined }}
                        current={issueQty}
                        currentLabel="Issuing now"
                        title="Stock by location, movements and consumption (Ctrl+Q)"
                      />
                    </div>
                  </TD>

                  <TD>
                    <QtyInput
                      value={issueQty ?? ""}
                      disabled={disabled || byUnits}
                      onChange={(e) => (onAssetPick
                        ? onAssetPick(index, { issueQty: e.target.value })
                        : onItemChange(index, "issueQty", e.target.value))}
                      title={qtyError ? `Max allowed: ${stockQty}` : byUnits ? "Tick the units to issue" : undefined}
                      className={`${getInputClass(qtyError, disabled)} h-[28px]`}
                    />
                  </TD>

                  <TD>
                    <BatchCell item={item} index={index} avail={avail} disabled={disabled} onAssetPick={onAssetPick} />
                  </TD>

                  <TD>
                    <ReadCell value={fmtNum(rate)} right />
                  </TD>

                  <TD>
                    <ReadCell value={fmtNum(amount)} right />
                  </TD>

                  <TD>
                    {!isPoRequired ? (
                      <ReadCell value={item.stockLocation} />
                    ) : (
                      <SearchableSelect
                        options={storeLocations}
                        value={item.stockLocation || ""}
                        disabled={disabled}
                        onChange={(value) => onItemChange(index, "stockLocation", value)}
                        placeholder="Select store"
                        labelKey="locationName"
                        valueKey="locationName"
                        searchKeys={["locationName"]}
                        className="rounded-none border-0"
                      />
                    )}
                  </TD>

                  <TD>
                    <ExpandableTextField
                      value={item.itemUsedLocation || ""}
                      onChange={() => {}}
                      disabled
                      title="Item Used Location"
                      minHeight="min-h-[28px]"
                    />
                  </TD>

                </tr>
              );
            })}

            {/* ── TOTALS ROW ────────────────────────────────────────────── */}
            <tr className="bg-[#e8e8d8] font-semibold">
              <td colSpan={8} className="border border-[#b7bcc5] px-2 py-1 text-[12px] text-right">
                Total
              </td>
              <td className="border border-[#b7bcc5] px-2 py-1 text-[12px] text-right">
                {fmtNum(totalAmount)}
              </td>
              <td colSpan={2} className="border border-[#b7bcc5]" />
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
