"use client";

import { useState } from "react";
import QtyInput from "@/components/common/QtyInput";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Btn, TrackingInfo, inputCls, parseSerialPaste } from "@/lib/assetMgmt";
import { Input } from "@/components/ui/input";
import ExpandableTextField from "@/components/common/ExpandableTextField";
import SearchableSelect from "@/components/common/SearchableSelect";
import { getInputClass } from "@/lib/formStyles";
import { useColumnResize } from "@/hooks/useColumnResize";
import HistorySuggestButton from "@/components/common/history-suggest/HistorySuggestButton";

// HEADER
const TH = ({ children, w = "auto", center = false }) => (
  <th
    style={{
      minWidth: w,
      width: w,
    }}
    className={`
      sticky top-0 z-10
      border border-[#b7bcc5]
      bg-[#d2d2d2]
      px-1 py-1
      text-[12px]
      font-semibold
      whitespace-nowrap
      align-middle
      ${center ? "text-center" : "text-left"}
    `}
  >
    {children}
  </th>
);

// CELL
const TD = ({
  children,
  center = false,
  className = "",
}) => (
  <td
    className={`
      border border-[#d5d5d5]
      px-[2px]
      py-[2px]
      text-[12px]
      align-top
      bg-[#faf7e6]
      ${center ? "text-center" : ""}
      ${className}
    `}
  >
    {children}
  </td>
);

// READ ONLY
const ReadCell = ({
  value,
  disabled = true,
}) => (
  <div
    className={`
      ${getInputClass(false, disabled)}
      h-[28px]
      px-2
      flex
      items-center
      text-[12px]
      border-0
      bg-transparent
      min-w-[60px]
    `}
  >
    {value ?? ""}
  </div>
);

// ── BATCH / SERIAL ───────────────────────────────────────────────────────────
// Stock items: the vendor's batch / lot no. (optional); approval makes the stock batch.
// Asset Code lines:
// By-quantity codes: the vendor's batch / lot no. Tagged-unit codes: one serial per
// unit. Both optional; the Asset Register gives its own batch no. on approval.

const serialText = (serials) =>
  (serials || []).map((s) => [s.serialNo, s.make, s.modelNo].map((x) => x || "").join(", ").replace(/(, )+$/, "")).join("\n");

function SerialDialog({ item, onSave, onClose }) {
  const [text, setText] = useState(() => serialText(item.serials));
  const [lot, setLot] = useState(item.supplierBatchNo || "");
  const max = Number(item.currentReceivedQty) || 0;
  const rows = parseSerialPaste(text);
  const seen = new Set();
  const repeated = rows.filter(({ serialNo }) => {
    const k = serialNo.toLowerCase();
    const again = k && seen.has(k);
    seen.add(k);
    return again;
  });
  const problem = rows.some((r) => !r.serialNo)
    ? "A line has no serial number"
    : repeated.length
      ? `Entered twice: ${repeated.slice(0, 3).map((r) => r.serialNo).join(", ")}`
      : rows.length > max
        ? `${rows.length} serial numbers for ${max} received`
        : "";
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogTitle className="text-[15px] font-semibold">Serial numbers · {item.itemName || item.itemCode}</DialogTitle>
        <div className="space-y-2">
          <label className="block text-[12px] text-gray-600" htmlFor="grn-serials">
            One unit per line: type, paste or scan. You can add make and model: <b>serial, make, model</b>
          </label>
          <textarea
            id="grn-serials" autoFocus value={text} onChange={(e) => setText(e.target.value)}
            placeholder={"SN-48213\nSN-48214, Dell, Latitude 5440"}
            className={`${inputCls} h-[200px] w-full py-1 font-mono text-[12px]`}
          />
          <div className="flex justify-between text-[12px]">
            <span className="text-gray-600">{rows.length} of {max} unit(s)</span>
            {problem && <span className="font-semibold text-red-600">{problem}</span>}
          </div>
          <label className="block text-[12px] text-gray-600" htmlFor="grn-lot">Vendor batch / lot no. (optional)</label>
          <input id="grn-lot" className={`${inputCls} w-full`} maxLength={60} value={lot} onChange={(e) => setLot(e.target.value)} />
          <p className="text-[12px] text-gray-500">
            Units left without a serial number arrive in the Asset Register as &quot;to tag&quot; and cannot be issued
            until they are tagged there.
          </p>
        </div>
        <div className="flex justify-end gap-2">
          <Btn kind="ghost" onClick={onClose}>Cancel</Btn>
          <Btn disabled={!!problem} onClick={() => onSave(rows, lot.trim())}>Use {rows.length} serial(s)</Btn>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function TrackingCell({ item, index, disabled, canTrack, onItemChange }) {
  const [open, setOpen] = useState(false);
  if (disabled || (item.isAsset && !canTrack)) return <TrackingInfo item={item} />;
  if (!item.isAsset || item.trackingMode !== "INDIVIDUAL") {
    return (
      <input
        className={`${getInputClass(false, false)} h-[28px] w-full px-2 text-[12px]`}
        aria-label={`Vendor batch / lot no., line ${index + 1}`} placeholder="Vendor batch / lot no."
        maxLength={60} value={item.supplierBatchNo || ""}
        onChange={(e) => onItemChange(index, "supplierBatchNo", e.target.value)}
      />
    );
  }
  const received = Number(item.currentReceivedQty) || 0;
  const n = item.serials?.length || 0;
  return (
    <>
      <button
        type="button" disabled={!received} onClick={() => setOpen(true)}
        title={received ? undefined : "Enter the received quantity first"}
        className={`h-[28px] w-full rounded border px-2 text-[12px] font-semibold disabled:opacity-50 ${
          n > received ? "border-red-400 bg-red-50 text-red-700" : "border-blue-300 bg-blue-50 text-blue-800 hover:bg-blue-100"}`}
      >
        {n ? `Serials ${n} / ${received}` : "+ Serial numbers"}
      </button>
      {item.supplierBatchNo && <div className="px-1 text-[11px] text-gray-600">Lot {item.supplierBatchNo}</div>}
      {open && (
        <SerialDialog
          item={item} onClose={() => setOpen(false)}
          onSave={(serials, lot) => {
            onItemChange(index, "serials", serials);
            onItemChange(index, "supplierBatchNo", lot);
            setOpen(false);
          }}
        />
      )}
    </>
  );
}

export default function GRNItemsTable({
  items,
  onItemChange,
  disabled,
  storeLocations = [],
  grnId,
  canTrack = false,
}) {
  const { tableRef } = useColumnResize();
  if (!items?.length) {
    return (
      <div className="border rounded-sm p-4 text-center text-gray-400">
        Select an Order No from the left panel to load items
      </div>
    );
  }

  return (
    <div className="border border-[#b7bcc5]  overflow-hidden">

      {/* BOTH X + Y SCROLL */}
      <div
        className="
          overflow-x-auto
          overflow-y-auto
          max-h-[840px]
          w-full
        "
      >
        <table
          ref={tableRef}
          className="erp-skin 
            border-collapse
            text-[12px]
            min-w-[1050px]
            w-full
          "
        >
          <thead>
            <tr>

              <TH w="50px" center>
                SL no
              </TH>

              <TH w="100px">
                Indent No
              </TH>

              <TH w="90px">
                GRNL
              </TH>

              <TH w="120px" center>
                Item Code
              </TH>

              <TH w="320px" center>
                Item Name &amp; Note
              </TH>

              <TH w="70px" center>
                Unit
              </TH>

              <TH w="90px" >
                OrderQty
              </TH>

              <TH w="110px" >
                Pre.
                Received
                Qty
              </TH>

              <TH w="110px" center>
                Balance
                Qty
              </TH>

              <TH w="130px" center>
                Current
                Received
                Qty
              </TH>

              <TH w="190px" center>
                Batch / Serial No
              </TH>

              <TH w="140px" center>
                Use Location
              </TH>

              <TH w="140px" center>
                Store Location <span className="text-red-500">*</span>
              </TH>

            </tr>
          </thead>

          <tbody>
            {items.map((item, index) => {
              const balQty =
                Number(item.balanceQty ?? 0);

              const effectiveMax =
                Number(item.effectiveMax ?? item.balanceQty ?? 0);

              const currQty =
                item.currentReceivedQty;

              const currNum =
                currQty === "" ||
                currQty == null
                  ? 0
                  : Number(currQty);

              const qtyError =
                currNum > effectiveMax &&
                currNum > 0;

              return (
                <tr key={item.orderItemId ?? index}>

                  <TD center>
                    {index + 1}
                  </TD>

                  <TD>
                    <ReadCell value={item.indentNo} />
                  </TD>

                  <TD>
                    <ReadCell value={item.grnl} />
                  </TD>

                  <TD>
                    <div className="flex items-center gap-1 px-[2px]">
                      <ReadCell value={item.itemCode} />
                      {item.isAsset && (
                        <span className="shrink-0 px-1 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-700 border border-amber-300 rounded">FA</span>
                      )}
                    </div>
                  </TD>

                  {/* ITEM */}
                  <TD>
                    <ExpandableTextField
                      value={item.itemName || ""}
                      onChange={() => {}}
                      disabled
                      title="Item Name"
                      minHeight="min-h-0"
                      modalHeight="min-h-[180px]"
                          className="!h-[24px] !min-h-0 !py-0 !text-[13px]"
                        />
                        {/* NOTE — under the item name, same cell (like Indent) */}
                        <div className="border-t border-[#e0e0e0] overflow-hidden"><ExpandableTextField
                      value={item.note || ""}
                      onChange={() => {}}
                      disabled
                      title="Note"
                      minHeight="min-h-0"
                                className="!h-[22px] !min-h-0 !py-0 !text-[12px] text-gray-600"
                      modalHeight="min-h-[180px]"
                    /></div>
                      </TD>

                  


                  <TD >
                    <ReadCell value={item.itemUnit} />
                  </TD>

                  <TD center>
                    <ReadCell value={item.orderQty} />
                  </TD>

                  <TD center>
                    <div className="flex items-center gap-0.5">
                      <ReadCell value={item.preReceivedQty} />
                      <HistorySuggestButton
                        context="po_line_receipts"
                        required={["orderItemId"]}
                        params={{ orderItemId: item.orderItemId, excludeId: grnId }}
                        current={item.currentReceivedQty}
                        currentLabel="Receiving now"
                        title="Earlier receipts on this PO line (Ctrl+Q)"
                      />
                    </div>
                  </TD>

                  <TD center>
                    <ReadCell value={balQty} />
                  </TD>

                  {/* CURRENT */}
                  <TD>
                    <QtyInput
                      value={currQty ?? ""}
                      min="0"
                      disabled={disabled}
                      onChange={(e) =>
                        onItemChange(
                          index,
                          "currentReceivedQty",
                          e.target.value
                        )
                      }
                      title={qtyError ? `Max allowed: ${effectiveMax}` : undefined}
                      className={`${getInputClass(qtyError, disabled)} h-[28px]`}
                    />
                  </TD>

                  {/* BATCH / SERIAL */}
                  <TD>
                    <TrackingCell
                      item={item} index={index} disabled={disabled}
                      canTrack={canTrack} onItemChange={onItemChange}
                    />
                  </TD>

                  {/* USE LOCATION — always read-only, comes from API */}
                  <TD>
                    <ExpandableTextField
                      value={item.useLocation || ""}
                      disabled
                      title="Use Location"
                      minHeight="min-h-[28px]"
                      onChange={() => {}}
                    />
                  </TD>

                  {/* STORE LOCATION */}
                  <TD>
                    <SearchableSelect
                      options={storeLocations}
                      value={item.storeLocation || ""}
                      disabled={disabled}
                      onChange={(value) =>
                        onItemChange(index, "storeLocation", value)
                      }
                      placeholder="Select store"
                      labelKey="locationName"
                      valueKey="locationName"
                      searchKeys={["locationName"]}
                      className="rounded-none border-0"
                    />
                  </TD>

                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}