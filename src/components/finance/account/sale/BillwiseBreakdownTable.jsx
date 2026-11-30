"use client";

/**
 * BillwiseBreakdownTable
 *
 * Per-certified-bill accounting entry selection table.
 * This is the SOURCE OF TRUTH for which accounting entries are included in the invoice.
 *
 * For each selected certified bill it generates four potential rows:
 *   REVENUE — basic amount (dynamic revenue CC selected by user)
 *   IGST  — full GST amount
 *   CGST  — half GST amount
 *   SGST  — half GST amount
 *
 * IGST is mutually exclusive with CGST+SGST across ALL bills.
 *
 * Props
 *   sources             []    — selected certified bills from CertifiedBillPickerModal
 *   gstPercent          number  — GST % to apply (e.g. 18)
 *   selections          {}    — controlled: { [key]: { checked, description } }
 *   onSelectionsChange  (newSel) => void
 *   disabled            bool
 */

const GST_TYPES = [
  { key: "IGST", ccCode: "IGST", ccName: "Output-IGST",  fraction: 1   },
  { key: "CGST", ccCode: "CGST", ccName: "Output-CGST",  fraction: 0.5 },
  { key: "SGST", ccCode: "SGST", ccName: "Output-SGST",  fraction: 0.5 },
];

import { ACC } from "@/components/finance/account/common/accountTheme";
import { formatAmount } from "@/helper/numberFormatter";
import ExpandableTextCell from "@/components/project-management/common/ExpandableTextCell";
import { useColumnResize } from "@/hooks/useColumnResize";

export default function BillwiseBreakdownTable({
  sources             = [],
  gstPercent          = 18,
  selections          = {},
  onSelectionsChange,
  disabled            = false,
}) {
  const { tableRef } = useColumnResize();
  if (sources.length === 0) return null;

  // Determine global GST mode from current selections
  const anyIgstChecked = sources.some((s) => selections[`${s.certifiedBillId}_IGST`]?.checked);
  const anyCgstChecked = sources.some((s) => selections[`${s.certifiedBillId}_CGST`]?.checked);
  const anySgstChecked = sources.some((s) => selections[`${s.certifiedBillId}_SGST`]?.checked);

  const handleCheck = (key, checked) => {
    if (disabled) return;
    const [billIdStr, type] = key.split("_");

    let next = { ...selections };

    // Enforce IGST ↔ CGST/SGST mutual exclusion GLOBALLY across all bills
    // CGST and SGST always move together
    if (type === "IGST") {
      if (checked) {
        // Clear CGST/SGST for every bill
        sources.forEach((s) => {
          next[`${s.certifiedBillId}_CGST`] = { ...(next[`${s.certifiedBillId}_CGST`] || {}), checked: false };
          next[`${s.certifiedBillId}_SGST`] = { ...(next[`${s.certifiedBillId}_SGST`] || {}), checked: false };
        });
      }
      next[key] = { ...(next[key] || {}), checked };
    } else if (type === "CGST" || type === "SGST") {
      if (checked) {
        // Clear IGST for every bill; pair CGST+SGST for every bill
        sources.forEach((s) => {
          next[`${s.certifiedBillId}_IGST`] = { ...(next[`${s.certifiedBillId}_IGST`] || {}), checked: false };
          next[`${s.certifiedBillId}_CGST`] = { ...(next[`${s.certifiedBillId}_CGST`] || {}), checked: true };
          next[`${s.certifiedBillId}_SGST`] = { ...(next[`${s.certifiedBillId}_SGST`] || {}), checked: true };
        });
      } else {
        // Unchecking one clears both for every bill
        sources.forEach((s) => {
          next[`${s.certifiedBillId}_CGST`] = { ...(next[`${s.certifiedBillId}_CGST`] || {}), checked: false };
          next[`${s.certifiedBillId}_SGST`] = { ...(next[`${s.certifiedBillId}_SGST`] || {}), checked: false };
        });
      }
    } else {
      next[key] = { ...(next[key] || {}), checked };
    }
    onSelectionsChange?.(next);
  };

  const handleDescription = (key, description) => {
    if (disabled) return;
    onSelectionsChange?.({ ...selections, [key]: { ...(selections[key] || {}), description } });
  };

  const handleHsnSac = (key, hsnSac) => {
    if (disabled) return;
    onSelectionsChange?.({ ...selections, [key]: { ...(selections[key] || {}), hsnSac } });
  };

  return (
    <div className="mb-4">
      {/* Header */}
      <div className={`px-3 py-1.5 ${ACC.gstHeader}`}>
        <span className={ACC.sectionTitle}>Bill-wise Accounting Entries:</span>
      </div>

      <div className="overflow-x-auto">
        <table ref={tableRef} className="w-full border-collapse text-[11px] min-w-[760px]">
          <thead>
            <tr className={ACC.tableHead}>
              <th className="border border-[#b0b0b0] px-2 py-1.5 text-left font-semibold w-[90px]">
                ERP No
              </th>
              <th className="border border-[#b0b0b0] px-2 py-1.5 text-left font-semibold w-[90px]">
                Sale Order
              </th>
              <th className="border border-[#b0b0b0] px-2 py-1.5 text-left font-semibold w-[80px]">
                Bill No
              </th>
              <th className="border border-[#b0b0b0] px-2 py-1.5 text-left font-semibold">
                CC Name &amp; Description
              </th>
              <th className="border border-[#b0b0b0] px-2 py-1.5 text-left font-semibold w-[90px]">
                HSN/SAC
              </th>
              <th className="border border-[#b0b0b0] px-2 py-1.5 text-right font-semibold w-[110px]">
                Amount
              </th>
              {!disabled && (
                <th className="border border-[#b0b0b0] px-2 py-1.5 text-center font-semibold w-[55px]" data-col-resize-last="true">
                  Select
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {sources.map((source, si) => {
              const billBasic = Number(source.basicAmount) || 0;
              const sourceGst = Number(source.totalGst || source.gstAmount || 0);
              const totalGst  = sourceGst > 0 ? sourceGst : (billBasic * gstPercent) / 100;
              const halfGst   = totalGst / 2;

              // Build revenue rows — may be multi-CC (_REVENUE_SMCR etc.) or single (_REVENUE)
              const prefix = `${source.certifiedBillId}_REVENUE`;
              const multiCcKeys = Object.keys(selections).filter((k) => k.startsWith(prefix + "_"));
              const revenueRows = [];
              if (multiCcKeys.length > 0) {
                multiCcKeys.forEach((k) => {
                  const sel = selections[k] || {};
                  const amt = Number(sel.amount || 0);
                  if (amt <= 0 && !sel.checked) return;
                  revenueRows.push({
                    key:    k,
                    ccCode: sel.ccCode || "SRCW",
                    ccName: sel.ccName || "",
                    amount: amt,
                    gstRelated: false,
                    disabled:   false,
                    isRevenue:  true,
                  });
                });
              } else if (selections[prefix]) {
                const revSel = selections[prefix];
                const revAmt = revSel.amount != null ? Number(revSel.amount || 0) : billBasic;
                if (revAmt > 0 || revSel.checked) {
                  revenueRows.push({
                    key:    prefix,
                    ccCode: revSel.ccCode || "SRCW",
                    ccName: revSel.ccName || "Sale against Civil Construction Work",
                    amount: revAmt,
                    gstRelated: false,
                    disabled:   false,
                    isRevenue:  true,
                  });
                }
              }

              const rows = [
                ...revenueRows,
                {
                  key:    `${source.certifiedBillId}_IGST`,
                  ccCode: "IGST",
                  ccName: "Output-IGST",
                  amount: totalGst,
                  gstRelated: true,
                  disabled:   anyCgstChecked || anySgstChecked,
                },
                {
                  key:    `${source.certifiedBillId}_CGST`,
                  ccCode: "CGST",
                  ccName: "Output-CGST",
                  amount: halfGst,
                  gstRelated: true,
                  disabled:   anyIgstChecked,
                },
                {
                  key:    `${source.certifiedBillId}_SGST`,
                  ccCode: "SGST",
                  ccName: "Output-SGST",
                  amount: halfGst,
                  gstRelated: true,
                  disabled:   anyIgstChecked,
                },
              ];

              // In view mode, only count visible (checked) rows for rowSpan
              const visibleRows = disabled ? rows.filter((r) => (selections[r.key]?.checked ?? false)) : rows;
              const visibleCount = visibleRows.length || 1;
              let visibleRi = -1;

              return rows.map((row, ri) => {
                const sel         = selections[row.key] || {};
                const isChecked   = sel.checked ?? false;
                const description = sel.description ?? "";
                // In view/disabled mode hide unselected rows entirely
                if (disabled && !isChecked) return null;
                visibleRi++;
                // row.disabled dims the row (mutex exclusion) but checkbox stays clickable
                // so users can click CGST/SGST to automatically switch from IGST and vice-versa
                const isRowMuted       = disabled || row.disabled;
                const isCheckboxDisabled = disabled;
                // Description is only editable for non-GST (revenue) rows when checked
                const isDescEditable = !row.gstRelated && isChecked && !disabled;

                return (
                  <tr
                    key={row.key}
                    className={`${isChecked ? "bg-green-50" : ri % 2 === 0 ? "bg-white" : "bg-gray-50"} ${isRowMuted ? "opacity-50" : ""}`}
                  >
                    {/* ERP No — only on first visible row of each bill */}
                    {visibleRi === 0 ? (
                      <td
                        className="border border-[#d0d0d0] px-2 py-1 font-semibold text-[#1c3a5e] text-[10px]"
                        rowSpan={visibleCount}
                      >
                        {source.saleOrderErpNo || "—"}
                      </td>
                    ) : null}

                    {/* Sale Order (Customer Order No) — only on first visible row */}
                    {visibleRi === 0 ? (
                      <td
                        className="border border-[#d0d0d0] px-2 py-1 text-gray-700 text-[10px]"
                        rowSpan={visibleCount}
                      >
                        {source.saleOrderNo || "—"}
                      </td>
                    ) : null}

                    {/* Bill No — only on first visible row */}
                    {visibleRi === 0 ? (
                      <td
                        className="border border-[#d0d0d0] px-2 py-1 font-semibold text-[#1c3a5e]"
                        rowSpan={visibleCount}
                      >
                        {source.certifiedBillNo || "—"}
                      </td>
                    ) : null}

                    {/* CC Name + Description combined */}
                    <td className="border border-[#d0d0d0] px-1 py-0.5 min-w-[160px]">
                      <div className="text-[11px] font-semibold text-gray-700 px-1 pb-0.5">
                        {row.isRevenue ? `${row.ccCode} — ${row.ccName}` : row.ccName}
                      </div>
                      {!row.gstRelated && (
                        <ExpandableTextCell
                          value={description}
                          onChange={(val) => isDescEditable && handleDescription(row.key, val)}
                          disabled={!isDescEditable}
                          placeholder="Add description..."
                          label="Description"
                          textSize="text-[10px]"
                        />
                      )}
                    </td>
                    {/* HSN/SAC — editable for revenue rows only */}
                    <td className="border border-[#d0d0d0] px-1 py-1">
                      {!row.gstRelated ? (
                        <input
                          type="text"
                          value={sel.hsnSac || ""}
                          onChange={(e) => handleHsnSac(row.key, e.target.value)}
                          disabled={disabled}
                          placeholder="HSN/SAC"
                          className="w-full text-[11px] border border-gray-300 rounded px-1 py-0.5 bg-white disabled:bg-gray-50 disabled:text-gray-600 disabled:cursor-default focus:outline-none focus:border-blue-400"
                        />
                      ) : null}
                    </td>
                    <td className="border border-[#d0d0d0] px-2 py-1 text-right font-semibold">
                      {formatAmount(row.amount)}
                    </td>
                    {!disabled && (
                      <td className="border border-[#d0d0d0] px-2 py-1 text-center">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => handleCheck(row.key, e.target.checked)}
                          disabled={isCheckboxDisabled}
                          className="h-3.5 w-3.5 accent-blue-600 cursor-pointer disabled:cursor-not-allowed"
                        />
                      </td>
                    )}
                  </tr>
                );
              });
            })}
          </tbody>
        </table>
      </div>

      {/* GST mode note */}
      {sources.length > 0 && (
        <p className="text-[10px] text-gray-400 mt-1 px-1">
          IGST and CGST/SGST are mutually exclusive across all bills. CGST and SGST are always selected together.
          {gstPercent > 0 ? ` GST rate applied: ${gstPercent}%.` : ""}
        </p>
      )}
    </div>
  );
}
