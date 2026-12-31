// Customer billing bulk uploads — one config per document.
// Shared by the full bulk page (BillingBulkUpload) and the in-form item-row
// upload (FormItemsUpload). Headers are matched loosely: case, spaces, *, (…)
// and punctuation do not matter, and every alias below is accepted.

import { API_ENDPOINTS } from "@/config/api.config";

// Columns that point at a line of the parent (Sale Order / Claim Bill / Certified Bill)
const LINE_COLUMNS = [
  { key: "itemType", header: "Item Type", width: 10, aliases: ["itemtype", "type", "boqnonboq", "boq"] },
  { key: "slNo",     header: "SL No",     width: 7,  aliases: ["slno", "sl", "sno", "srno", "serialno", "sino", "lineno", "boqslno", "sr"] },
  { key: "itemCode", header: "Item Code", width: 13, aliases: ["itemcode", "code", "boqcode", "itemno", "itemdisplaycode"] },
  { key: "itemName", header: "Item Name", width: 34, aliases: ["itemname", "name", "item", "particulars", "description", "itemdescription"] },
];

const GST = { key: "gstPercent", header: "GST %", width: 8, num: true, max: 100, aliases: ["gst", "gstpercent", "gstrate", "tax", "taxpercent", "gstpct"] };

export const JUSTIFICATION_COLUMNS = [
  { key: "overBilling",   field: "overBillingCalculationMistake", header: "Over Billing / Calc Mistake (Qty)", width: 16, num: true, allowNegative: true,
    aliases: ["overbilling", "overbillingcalculationmistake", "overbillingcalcmistake", "calculationmistake", "calcmistake"] },
  { key: "certifiedHold", field: "certifiedHoldAmendmentPending", header: "Certified Hold / Amendment Pending (Qty)", width: 18, num: true, allowNegative: true,
    aliases: ["certifiedhold", "certifiedholdamendmentpending", "amendmentpending", "holdamendment"] },
  { key: "nonBoqRate",    field: "nonBoqItemsRate",               header: "Non-BOQ Items Rate (Qty)", width: 14, num: true, allowNegative: true,
    aliases: ["nonboqrate", "nonboqitemsrate", "nonboqitems", "nonboq"] },
  { key: "holdWork",      field: "holdWork",                      header: "Hold Work (Qty)", width: 11, num: true, allowNegative: true,
    aliases: ["holdwork", "unsatisfactorywork", "incompletework"] },
  { key: "holdFullWork",  field: "holdForFullWorkNotCompleted",   header: "Hold for Full Work Not Completed (Qty)", width: 18, num: true, allowNegative: true,
    aliases: ["holdfullwork", "holdforfullworknotcompleted", "fullworknotcompleted", "worknotcompleted"] },
];

const CLAIM_QTY = { key: "claimQty", header: "Claim Qty", width: 10, num: true, required: true,
  aliases: ["claimqty", "qty", "quantity", "claimquantity", "thisbillqty", "billqty", "thisclaimqty"] };
const CERT_QTY = { key: "certifiedQty", header: "Certified Qty", width: 11, num: true, required: true,
  aliases: ["certifiedqty", "certqty", "qty", "quantity", "certifiedquantity", "thisbillqty", "thiscertifiedqty"] };
const LINE_REMARKS = { key: "lineRemarks", header: "Line Remarks", width: 28, aliases: ["lineremarks", "remarks", "remark", "note", "comments"] };

export const BULK_KINDS = {
  claim: {
    title: "Sale Claim Bills",
    docWord: "claim bill",
    mode: "sale_claim_bill",
    pageCode: "sale_claim_bill",
    ep: API_ENDPOINTS.PROJECT.SALE_CLAIM_BILL,
    listPath: "/project-management/customer-billing/sale-bill-claim",
    fileBase: "Sale_Claim_Bill",
    parentWord: "Sale Order",
    groupKey: "billNo",
    // header columns repeat on every row of a bill
    headerColumns: [
      { key: "billNo",      header: "Bill No",       width: 12, required: true, aliases: ["billno", "billnumber", "billref", "ref", "claimbillno", "rabillno", "bill"] },
      { key: "billDate",    header: "Bill Date",     width: 12, required: true, date: true, aliases: ["billdate", "date", "claimdate", "billingdate"] },
      { key: "saleOrderNo", header: "Sale Order No", width: 14, required: true, aliases: ["saleorderno", "saleorder", "sono", "orderno", "ogsaleorderno", "erpno", "soerpno", "customerorderno"] },
      { key: "jobLocation", header: "Job Location",  width: 16, required: true, aliases: ["joblocation", "location", "uselocation", "site"] },
      { key: "note",        header: "Note",          width: 22, aliases: ["note", "notes", "billnote", "narration"] },
    ],
    itemColumns: [...LINE_COLUMNS, CLAIM_QTY, GST],
    qtyKey: "claimQty",
    example: {
      header: [["RA-01", "30-11-2026", "OSO001", "Block A", "RA bill Nov"], ["RA-01"], ["RA-02", "30-11-2026", "OSO002", "Block B", ""]],
      items: [["Non-BOQ", 1, "EX01", "Excavation", 120, ""], ["BOQ", 1, "", "", 35, 12], ["", 1, "", "", 10, ""]],
    },
    help: [
      ["Bill No", "Yes", "Your bill number. All rows with the same Bill No make one claim bill."],
      ["Bill Date", "Yes", "DD-MM-YYYY. Excel date cells also work."],
      ["Sale Order No", "Yes", "ERP No of an Approved Sale Order (e.g. OSO001) — or its customer order no if that is unique."],
      ["Job Location", "Yes", "A 'Use' location of this project (see Reference sheet)."],
      ["Note", "No", "Free text."],
      ["Item Type", "No", "BOQ | Non-BOQ. Only needed when the same SL No / code is on both lists."],
      ["SL No / Item Code / Item Name", "One of them", "Which line of the Sale Order this row is for."],
      ["Claim Qty", "Yes", "0 or more. Rate always comes from the Sale Order."],
      ["GST %", "No", "0 to 100. Blank = the Sale Order line's GST %."],
    ],
  },

  certified: {
    title: "Sale Certified Bills",
    docWord: "certified bill",
    mode: "sale_certified_bill",
    pageCode: "sale_certified_bill",
    ep: API_ENDPOINTS.PROJECT.SALE_CERTIFIED_BILL,
    listPath: "/project-management/customer-billing/sale-bill-certified",
    fileBase: "Sale_Certified_Bill",
    parentWord: "Claim Bill",
    groupKey: "claimBill",
    headerColumns: [
      { key: "claimBill",   header: "Claim Bill",   width: 14, required: true, aliases: ["claimbill", "claimbillno", "claimbillerpno", "claimerpno", "claimno", "billno", "ref"] },
      { key: "billDate",    header: "Bill Date",    width: 12, required: true, date: true, aliases: ["billdate", "date", "certifieddate", "certificationdate", "billingdate"] },
      { key: "jobLocation", header: "Job Location", width: 16, aliases: ["joblocation", "location", "uselocation", "site"] },
      { key: "note",        header: "Note",         width: 22, aliases: ["note", "notes", "billnote", "narration"] },
    ],
    itemColumns: [...LINE_COLUMNS, CERT_QTY, GST],
    qtyKey: "certifiedQty",
    example: {
      header: [["CLM001", "05-12-2026", "", ""], ["CLM001"], ["CLM002", "05-12-2026", "Block B", "Client cert #4"]],
      items: [["Non-BOQ", 1, "EX01", "", 110, ""], ["BOQ", 1, "", "", 35, ""], ["", "", "PCC1", "", 8, 18]],
    },
    help: [
      ["Claim Bill", "Yes", "ERP No of an Approved claim bill (e.g. CLM001) — or its Bill No if unique. One certified bill per Claim Bill in the file."],
      ["Bill Date", "Yes", "DD-MM-YYYY. Excel date cells also work."],
      ["Job Location", "No", "Blank = the claim bill's job location."],
      ["Note", "No", "Blank = the claim bill's note."],
      ["Item Type", "No", "BOQ | Non-BOQ. Only needed when the same SL No / code is on both lists."],
      ["SL No / Item Code / Item Name", "One of them", "Which line of the claim bill this row is for."],
      ["Certified Qty", "Yes", "0 or more. More than the claim qty is a warning."],
      ["GST %", "No", "0 to 100. Blank = the claim bill line's GST %."],
    ],
  },

  uncertified: {
    title: "Uncertified Statements",
    docWord: "uncertified statement",
    pageCode: "uncertified_statement",
    ep: API_ENDPOINTS.PROJECT.UNCERTAIN_ALLOCATION,
    listPath: "/project-management/customer-billing/uncertified-statement",
    fileBase: "Uncertified_Statement",
    parentWord: "Claim Bill",
    groupKey: "uaRef",
    headerColumns: [
      { key: "uaRef",   header: "UA Ref",  width: 9,  required: true, aliases: ["uaref", "ref", "refno", "statementref", "group", "entryno"] },
      { key: "uaDate",  header: "UA Date", width: 12, required: true, date: true, aliases: ["uadate", "date", "statementdate"] },
      { key: "remarks", header: "Remarks", width: 22, aliases: ["remarks", "statementremarks", "overallremarks"] },
    ],
    itemColumns: [
      // "certifiedbill…": files made before the statement was picked by claim
      { key: "claimBill", header: "Claim Bill", width: 14, required: true, aliases: ["claimbill", "claimbillno", "claimno", "claimerpno", "rano", "certifiedbill", "certifiedbillno", "certbill", "certbillno", "crtno", "certifiederpno", "billno"] },
      ...LINE_COLUMNS, ...JUSTIFICATION_COLUMNS, LINE_REMARKS,
    ],
    example: {
      header: [["1", "06-12-2026", "Dec statement"], ["1"], ["2", "06-12-2026", ""]],
      items: [["CLM001", "Non-BOQ", 1, "EX01", "", "", "", "", 2, "", "Work held"], ["CLM001", "BOQ", 1, "", "", -1, "", "", "", "", ""], ["CLM004", "", "", "PCC1", "", "", 0.5, "", "", "", ""]],
    },
    help: [
      ["UA Ref", "Yes", "Any ref. All rows with the same UA Ref make one statement (not saved; the system gives the UA No)."],
      ["UA Date", "Yes", "DD-MM-YYYY."],
      ["Remarks", "No", "Statement remarks."],
      ["Claim Bill", "Yes", "ERP No of a claim bill that has an approved certified bill (e.g. CLM001), or its Bill No if only one claim has it."],
      ["Item Type", "No", "BOQ | Non-BOQ."],
      ["SL No / Item Code / Item Name", "One of them", "Which line of the claim bill this row is for."],
      ["Justification columns", "No", "QUANTITIES (amount = qty x unit rate). Can be negative. Blank = 0. They should add up to the line's difference (warning if not)."],
      ["Line Remarks", "No", "Remarks for that line."],
    ],
  },
};

export const allColumns = (cfg) => [...cfg.headerColumns, ...cfg.itemColumns];
