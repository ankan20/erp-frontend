"use client";

import ExpandableTextField from "@/components/common/ExpandableTextField";
import SearchableSelect from "@/components/common/SearchableSelect";
import QtyInput from "@/components/common/QtyInput";
import { getInputClass } from "@/lib/formStyles";
import { useColumnResize } from "@/hooks/useColumnResize";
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

// ── COMPONENT ─────────────────────────────────────────────────────────────────
export default function GINItemsTable({ items, onItemChange, disabled, storeLocations = [], isPoRequired, projectCode }) {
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
              <TH w="110px" center>Rate (WAC)</TH>
              <TH w="120px" center>Amount</TH>
              <TH w="180px">Store Location</TH>
              <TH w="180px">Item Used Location</TH>
            </tr>
          </thead>

          <tbody>
            {items.map((item, index) => {
              const stockQty = Number(item.stockQty ?? 0);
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
                      disabled={disabled}
                      onChange={(e) => onItemChange(index, "issueQty", e.target.value)}
                      title={qtyError ? `Max allowed: ${stockQty}` : undefined}
                      className={`${getInputClass(qtyError, disabled)} h-[28px]`}
                    />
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
              <td colSpan={7} className="border border-[#b7bcc5] px-2 py-1 text-[12px] text-right">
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
