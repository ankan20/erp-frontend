// GRN bulk upload — Excel template (GRN + Items sheets) and parsing.
// Same approach as the Sale Order / Journal bulk uploads: parse in the browser,
// the backend validates, backfills Indent + PO where needed, and imports.
import { writeStyledFile } from "@/lib/excel/styledWorkbook";

export const GRN_COLUMNS = [
  { key: "grnRef",               header: "GRN Ref",               width: 10 },
  { key: "grnDate",              header: "GRN Date",              width: 13 },
  { key: "receivedCategory",     header: "Received Category",     width: 18 },
  { key: "itemCategory",         header: "Item Category",         width: 16 },
  { key: "costHead",             header: "Cost Head",             width: 14 },
  { key: "partyCode",            header: "Party Code",            width: 14 },
  { key: "erpPoNo",              header: "ERP PO No",             width: 12 },
  { key: "poRef",                header: "PO Ref",                width: 10 },
  { key: "challanNo",            header: "Challan No",            width: 14 },
  { key: "challanDate",          header: "Challan Date",          width: 16 },
  { key: "partyBillNo",          header: "Party Bill No",         width: 14 },
  { key: "partyBillDate",        header: "Party Bill Date",       width: 14 },
  { key: "vehicleNo",            header: "Vehicle No",            width: 13 },
  { key: "deliveredConcern",     header: "Delivered Concern",     width: 20 },
  { key: "physicallyVerifiedBy", header: "Physically Verified By", width: 20 },
  { key: "billingAddress",       header: "Billing Address",       width: 30 },
  { key: "shippingAddress",      header: "Shipping Address",      width: 30 },
];

export const ITEM_COLUMNS = [
  { key: "grnRef",        header: "GRN Ref",        width: 10 },
  { key: "itemCode",      header: "Item Code",      width: 14 },
  { key: "qty",           header: "Qty",            width: 10 },
  { key: "rate",          header: "Rate",           width: 12 },
  { key: "gstPercent",    header: "GST %",          width: 8  },
  { key: "useLocation",   header: "Use Location",   width: 18 },
  { key: "storeLocation", header: "Store Location", width: 18 },
  { key: "note",          header: "Note",           width: 30 },
];

const DATE_KEYS = ["grnDate", "challanDate", "partyBillDate"];

// Header aliases → field key (compared after lower-casing and stripping non-alphanumerics)
const GRN_ALIASES = {
  grnRef:               ["grnref", "ref", "refno", "group", "entryno", "srno", "slno"],
  grnDate:              ["grndate", "date", "receiveddate", "receiptdate", "ddmmyyyy"],
  receivedCategory:     ["receivedcategory", "category", "grntype", "type", "ordertype", "receivedtype"],
  itemCategory:         ["itemcategory", "subcategory", "subcategorycode", "itemcategorycode", "materialcategory"],
  costHead:             ["costhead", "head"],
  partyCode:            ["partycode", "vendorcode", "vendor", "ledgercode", "party", "supplier", "suppliercode", "fromproject"],
  erpPoNo:              ["erppono", "pono", "orderno", "erporderno", "purchaseorderno", "erppo"],
  poRef:                ["poref", "orderref", "purchaseorderref"],
  challanNo:            ["challanno", "challan", "dcno", "deliverychallanno"],
  challanDate:          ["challandate", "dcdate", "deliverychallandate"],
  partyBillNo:          ["partybillno", "billno", "invoiceno", "partyinvoiceno"],
  partyBillDate:        ["partybilldate", "billdate", "invoicedate"],
  vehicleNo:            ["vehicleno", "delivervehicleno", "vehicle", "truckno"],
  deliveredConcern:     ["deliveredconcern", "deliveredby", "transporter"],
  physicallyVerifiedBy: ["physicallyverifiedby", "verifiedby", "checkedby"],
  billingAddress:       ["billingaddress", "billto"],
  shippingAddress:      ["shippingaddress", "shipto", "deliveryaddress"],
};

const ITEM_ALIASES = {
  grnRef:        ["grnref", "ref", "refno", "group", "entryno"],
  itemCode:      ["itemcode", "code", "assetcode", "itemno", "materialcode"],
  qty:           ["qty", "quantity", "receivedqty", "currentreceivedqty", "receivedquantity"],
  rate:          ["rate", "unitrate", "price", "unitprice"],
  gstPercent:    ["gst", "gstpercent", "gstrate", "tax", "taxpercent", "gstpct"],
  useLocation:   ["uselocation", "location", "usedat", "worklocation"],
  storeLocation: ["storelocation", "store", "storedat", "godown"],
  note:          ["note", "notes", "remarks", "remark", "description"],
};

const EXAMPLE_PREFIX = "EXAMPLE";

const norm = (s) => String(s ?? "").toLowerCase().replace(/\*/g, "").replace(/\(.*?\)/g, "").replace(/[^a-z0-9]/g, "");

const pad = (n) => String(n).padStart(2, "0");

// Excel serial date → DD-MM-YYYY (keeps the time when the cell has one)
const serialToDate = (XLSX, v) => {
  const p = XLSX.SSF.parse_date_code(v);
  if (!p || !p.y) return String(v);
  const d = `${pad(p.d)}-${pad(p.m)}-${p.y}`;
  return p.H || p.M ? `${d} ${pad(p.H)}:${pad(p.M)}` : d;
};

// ── TEMPLATE ──────────────────────────────────────────────────────────────────

const INSTRUCTIONS = [
  ["GRN BULK UPLOAD — HOW TO FILL"],
  [""],
  ["1. 'GRN' sheet: ONE ROW = ONE GRN. Give each GRN its own GRN Ref (1, 2, 3… or any text)."],
  ["2. 'Items' sheet: ONE ROW = ONE RECEIVED LINE. Put the GRN Ref of the GRN it belongs to."],
  ["3. Every GRN needs at least one item, and every item's GRN Ref must be on the GRN sheet."],
  ["4. PO already in ERP? Put its number in 'ERP PO No'. The GRN is linked to it (PO must be Approved, qty must fit its balance)."],
  ["5. No PO in ERP? Leave 'ERP PO No' blank. The system backfills an Indent and a PO for you (Rate is then required)."],
  ["   GRNs with the same 'PO Ref' share ONE backfilled Indent + PO. Blank PO Ref = one Indent + PO per GRN."],
  ["6. Everything is saved as DRAFT. Approve the Indent, then the PO, then submit the GRN — in that order."],
  ["7. Rows whose GRN Ref starts with 'EXAMPLE' are ignored — delete or overwrite them."],
  ["8. Keep this as an Excel file (.xlsx). A CSV file cannot hold two sheets."],
  [""],
  ["GRN SHEET", "REQUIRED", "WHAT TO ENTER"],
  ["GRN Ref",              "Yes", "Links the GRN to its items. Not saved — the system gives the real GRN number."],
  ["GRN Date",             "Yes", "DD-MM-YYYY (e.g. 05-11-2026). Not in the future, not before the PO date."],
  ["Received Category",    "Yes", "Purchases  |  Customer Supply  |  Site Transfer"],
  ["Item Category",        "Yes", "Category code or name (see 'Item Categories' sheet). All items of the GRN must be in it."],
  ["Cost Head",            "No",  "Project Work (normal items)  |  Fixed Asset (asset codes only). Customer Supply: Project Work only. Blank = taken from the PO, or worked out from the items."],
  ["Party Code",           "Depends", "Purchases: vendor ledger code (see 'Vendors'). Site Transfer: project the goods came from (see 'Projects'). Customer Supply: leave blank."],
  ["ERP PO No",            "No",  "Existing Approved PO in this project (see 'Approved POs'). Leave blank to backfill."],
  ["PO Ref",               "No",  "Only when backfilling: GRNs with the same PO Ref share one PO. They must have the same category, party and cost head."],
  ["Challan No / Date",    "No",  "Challan Date may carry a time: 04-11-2026 10:30."],
  ["Party Bill No / Date", "No",  "A challan or bill no already on another GRN shows as a warning."],
  ["Vehicle No, Delivered Concern, Physically Verified By", "No", ""],
  ["Billing / Shipping Address", "No", "Blank = taken from the PO / project."],
  [""],
  ["ITEMS SHEET", "REQUIRED", "WHAT TO ENTER"],
  ["GRN Ref",        "Yes", "GRN Ref of the GRN on the GRN sheet."],
  ["Item Code",      "Yes", "Item or asset code from the master."],
  ["Qty",            "Yes", "Received qty, greater than 0."],
  ["Rate",           "Backfill", "Required when the PO is backfilled. With an ERP PO No the PO's rate is used."],
  ["GST %",          "No",  "0 to 100. Blank = 0. Used for the backfilled PO."],
  ["Use Location / Note",   "No",  ""],
  ["Store Location",         "Yes", "Store / godown where the material is received. Must match a store location in the project."],
  [""],
  ["AFTER UPLOAD"],
  ["• You will see every GRN with its items: the ones that are ready, and the ones that need correction (with the exact reason). Fix them on screen."],
  ["• Max 1000 GRNs and 5000 item rows per file. Attachments can be added later by opening the GRN / PO."],
];

export async function downloadGrnTemplate({ ref = {}, projectCode = "" }) {
  const XLSX = await import("xlsx");
  const v1 = ref.vendors?.[0]?.code || "CR00001";
  const cat = ref.itemCategories?.[0]?.code || "MAT_001";
  const po = ref.approvedOrders?.[0]?.orderNo || "44001";
  const prj = ref.projects?.[0]?.code || "PRJ02";

  const grns = [
    [`${EXAMPLE_PREFIX}-1`, "05-11-2026", "Purchases",       cat, "Project Work", v1,  "",  "P1", "CH-101", "04-11-2026 10:30", "INV-55", "04-11-2026", "WB01AB1234", "", "Store keeper", "", ""],
    [`${EXAMPLE_PREFIX}-2`, "06-11-2026", "Purchases",       cat, "Project Work", v1,  "",  "P1", "CH-102", "06-11-2026",       "INV-58", "06-11-2026", "", "", "", "", ""],
    [`${EXAMPLE_PREFIX}-3`, "07-11-2026", "Purchases",       cat, "Project Work", v1,  po,  "",   "CH-110", "",                 "",       "",           "", "", "", "", ""],
    [`${EXAMPLE_PREFIX}-4`, "08-11-2026", "Site Transfer",   cat, "",         prj, "",  "",   "",       "",                 "",       "",           "", "", "", "", ""],
    [`${EXAMPLE_PREFIX}-5`, "09-11-2026", "Customer Supply", cat, "",         "",  "",  "",   "",       "",                 "",       "",           "", "", "", "", ""],
  ];
  const items = [
    [`${EXAMPLE_PREFIX}-1`, "ITEM001", 100, 385,  18, "Block A", "Main store", ""],
    [`${EXAMPLE_PREFIX}-1`, "ITEM002", 4,   1450, 5,  "Block A", "Main store", ""],
    [`${EXAMPLE_PREFIX}-2`, "ITEM001", 60,  385,  18, "Block B", "Main store", ""],
    [`${EXAMPLE_PREFIX}-3`, "ITEM001", 25,  "",   "", "",        "Main store", "Rate taken from the PO"],
    [`${EXAMPLE_PREFIX}-4`, "ITEM003", 10,  0,    0,  "",        "Yard",       ""],
    [`${EXAMPLE_PREFIX}-5`, "ITEM004", 3,   0,    0,  "",        "Yard",       ""],
  ];

  const wb = XLSX.utils.book_new();

  const wsG = XLSX.utils.aoa_to_sheet([GRN_COLUMNS.map((c) => c.header), ...grns]);
  wsG["!cols"] = GRN_COLUMNS.map((c) => ({ wch: c.width }));
  // keep example dates as text so Excel doesn't reformat DD-MM-YYYY
  const dateCols = GRN_COLUMNS.map((c, i) => (DATE_KEYS.includes(c.key) ? i : -1)).filter((i) => i >= 0);
  for (let r = 1; r <= grns.length; r++) {
    dateCols.forEach((c) => {
      const addr = XLSX.utils.encode_cell({ r, c });
      if (wsG[addr]) { wsG[addr].t = "s"; wsG[addr].z = "@"; }
    });
  }
  XLSX.utils.book_append_sheet(wb, wsG, "GRN");

  const wsI = XLSX.utils.aoa_to_sheet([ITEM_COLUMNS.map((c) => c.header), ...items]);
  wsI["!cols"] = ITEM_COLUMNS.map((c) => ({ wch: c.width }));
  XLSX.utils.book_append_sheet(wb, wsI, "Items");

  const wsH = XLSX.utils.aoa_to_sheet(INSTRUCTIONS);
  wsH["!cols"] = [{ wch: 26 }, { wch: 10 }, { wch: 120 }];
  XLSX.utils.book_append_sheet(wb, wsH, "Instructions");

  const lookup = (name, head, rows, widths) => {
    const ws = XLSX.utils.aoa_to_sheet([head, ...rows]);
    ws["!cols"] = widths.map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, name);
  };
  lookup("Item Categories", ["Code", "Name"], (ref.itemCategories || []).map((c) => [c.code, c.name]), [18, 40]);
  lookup("Vendors", ["Vendor Code", "Vendor Name", "GSTIN"], (ref.vendors || []).map((v) => [v.code, v.name, v.gstin || ""]), [16, 45, 18]);
  lookup("Projects", ["Project Code", "Name"], (ref.projects || []).map((p) => [p.code, p.name || ""]), [16, 45]);
  lookup("Approved POs", ["ERP PO No", "PO Date", "Received Category", "Item Category", "Party"],
    (ref.approvedOrders || []).map((o) => [o.orderNo, o.orderDate || "", o.receivedCategory || "", o.itemCategory || "", o.partyName || ""]),
    [12, 12, 22, 16, 40]);

  await writeStyledFile(XLSX, wb, `GRN_Upload_Template${projectCode ? "_" + projectCode : ""}.xlsx`);
}

// ── ERROR REPORT (GRNs that need correction → Excel, same two sheets) ─────────

export async function downloadErrorReport(grns, orphanItems = []) {
  const XLSX = await import("xlsx");
  const gA = [[...GRN_COLUMNS.map((c) => c.header), "Errors"]];
  const iA = [[...ITEM_COLUMNS.map((c) => c.header), "Errors"]];
  grns.forEach((g) => {
    gA.push([...GRN_COLUMNS.map((c) => g[c.key] ?? ""), (g.errors || []).join(" | ")]);
    (g.items || []).forEach((i) => {
      iA.push([...ITEM_COLUMNS.map((c) => (c.key === "grnRef" ? g.grnRef : i[c.key]) ?? ""), (i.errors || []).join(" | ")]);
    });
  });
  orphanItems.forEach((i) => iA.push([...ITEM_COLUMNS.map((c) => i[c.key] ?? ""), (i.errors || []).join(" | ")]));

  const wb = XLSX.utils.book_new();
  const wsG = XLSX.utils.aoa_to_sheet(gA);
  wsG["!cols"] = [...GRN_COLUMNS.map((c) => ({ wch: c.width })), { wch: 70 }];
  XLSX.utils.book_append_sheet(wb, wsG, "GRN");
  const wsI = XLSX.utils.aoa_to_sheet(iA);
  wsI["!cols"] = [...ITEM_COLUMNS.map((c) => ({ wch: c.width })), { wch: 70 }];
  XLSX.utils.book_append_sheet(wb, wsI, "Items");
  await writeStyledFile(XLSX, wb, "GRN_Upload_Corrections.xlsx");
}

// ── PARSE ─────────────────────────────────────────────────────────────────────

const headerMapper = (aliases) => (h) => {
  const n = norm(h);
  if (!n) return null;
  for (const [key, list] of Object.entries(aliases)) if (list.includes(n)) return key;
  return null;
};

// reads one sheet → rows of { rowNo, ...columns }
function readSheet(XLSX, ws, columns, aliases, required, sheetLabel) {
  const mapHeader = headerMapper(aliases);
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: "", blankrows: false });

  let headerIdx = -1, colMap = {};
  for (let i = 0; i < Math.min(10, aoa.length); i++) {
    const map = {};
    (aoa[i] || []).forEach((h, ci) => {
      const k = mapHeader(h);
      if (k && map[k] === undefined) map[k] = ci;
    });
    if (Object.keys(map).length >= Math.min(3, required.length)) { headerIdx = i; colMap = map; break; }
  }
  if (headerIdx < 0) {
    throw new Error(`Could not find the header row on the '${sheetLabel}' sheet. Please use the template — first row must be: ` +
      columns.map((c) => c.header).join(", "));
  }
  const missing = required.filter((k) => colMap[k] === undefined);
  if (missing.length) {
    const labels = missing.map((k) => columns.find((c) => c.key === k)?.header || k);
    throw new Error(`'${sheetLabel}' sheet is missing column(s): ${labels.join(", ")}. Please use the template.`);
  }

  const rows = [];
  let skipped = 0;
  for (let i = headerIdx + 1; i < aoa.length; i++) {
    const line = aoa[i] || [];
    const r = { rowNo: i + 1 };
    columns.forEach(({ key }) => {
      let v = colMap[key] === undefined ? "" : line[colMap[key]];
      if (DATE_KEYS.includes(key) && typeof v === "number") v = serialToDate(XLSX, v);
      r[key] = v === null || v === undefined ? "" : typeof v === "number" ? String(v) : String(v).trim();
    });
    if (columns.every(({ key }) => r[key] === "")) continue;
    if (String(r.grnRef).toUpperCase().startsWith(EXAMPLE_PREFIX)) { skipped++; continue; }
    rows.push(r);
  }
  return { rows, skipped };
}

/**
 * Returns { grns, items, skippedExamples } or throws Error with a friendly message.
 */
export async function parseGrnFile(file) {
  const XLSX = await import("xlsx");
  const name = (file?.name || "").toLowerCase();
  if (name.endsWith(".csv")) {
    throw new Error("Please upload the Excel template (.xlsx). GRNs need two sheets (GRN and Items), which a CSV file cannot hold.");
  }
  if (!/\.(xlsx|xls|xlsm)$/.test(name)) throw new Error("Please upload an Excel file (.xlsx / .xls)");
  if (file.size > 10 * 1024 * 1024) throw new Error("File is larger than 10 MB");

  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const find = (...names) => wb.SheetNames.find((n) => names.includes(norm(n)));
  const gName = find("grn", "grns", "goodsreceivednote", "goodsreceivednotes", "header", "headers");
  const iName = find("items", "item", "itemlines", "grnitems", "lines");
  if (!gName || !iName) {
    throw new Error("The file must have a 'GRN' sheet and an 'Items' sheet. Please download and use the template.");
  }

  const g = readSheet(XLSX, wb.Sheets[gName], GRN_COLUMNS, GRN_ALIASES, ["grnRef", "grnDate", "receivedCategory", "itemCategory"], gName);
  const i = readSheet(XLSX, wb.Sheets[iName], ITEM_COLUMNS, ITEM_ALIASES, ["grnRef", "itemCode", "qty", "storeLocation"], iName);

  if (!g.rows.length) {
    throw new Error(g.skipped
      ? "Only the EXAMPLE GRNs were found. Add your own rows (or rename the GRN Ref) and upload again."
      : "No GRNs found on the GRN sheet.");
  }
  return { grns: g.rows, items: i.rows, skippedExamples: g.skipped + i.skipped };
}
