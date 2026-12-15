"use client";

import QtyInput from "@/components/common/QtyInput";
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

export default function GRNItemsTable({
  items,
  onItemChange,
  disabled,
  storeLocations = [],
  grnId,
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