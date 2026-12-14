// Purchase flow guides: Indent → Purchase Order → GRN → Bill Receive Register
// → e-Reconcile Bill → Purchase Bill. (Payment Request is in payments.js.)
// Written from the code (Dec 2026): erp-frontend components/resource/*,
// components/finance/account/purchases, erp_backend modules/resources/*,
// modules/billing/*, modules/finance/purchase_bill. See _schema.js.

import { workflowStatuses, workflowFaq } from "./_workflow";

const PURCHASE_FLOW = [
  "Indent",
  "Purchase Order",
  "GRN",
  "Bill Receive Register",
  "e-Reconcile Bill",
  "Purchase Bill",
  "Payment Request",
];
const flowAt = (step) => ({ steps: PURCHASE_FLOW, current: PURCHASE_FLOW.indexOf(step) });

// ─────────────────────────────────────────────────────────────────────────────
const INDENT = {
  id: "purchase.indent",
  module: "Procurement",
  title: "Indent",
  routes: ["/resource-management/procurement/indent/*"],
  overview:
    "An Indent is the site's request for material, services or expenses. It is the first step of buying: once approved, Purchase can raise a Purchase Order against it.\n\nThe list shows every indent of the selected project with its approval status and its Order Status (how much has already been ordered).",
  flow: flowAt("Indent"),
  steps: [
    { title: "Select the project", body: "Pick the project at the top of the screen first. The indent, its items and its approval path all belong to that project." },
    { title: "Create a new indent", body: "On the Indent list press Alt+N (or click Create). The Indent No is given automatically when you save." },
    { title: "Fill the header", body: "Choose the Category first (Material, Service, Expenses or Composite): it decides which items you can pick. Then fill Priority, Required Within, Indent Placed By, Site Reg Serial No and Sale Order No. Remarks and the indent slip attachment are optional." },
    { title: "Add the items", body: "Press Alt+I to add a row. Pick the item, type the Qty and choose where it will be used (Use To). Unit fills in by itself. In a row, Ctrl+Q shows earlier indents, purchase rates and stock for that item, so you do not order what is already on site." },
    { title: "Save as draft", body: "Press Ctrl+S. The indent is saved as Draft: you can still change it or delete it." },
    { title: "Submit for approval", body: "Press Ctrl+Enter (Submit). It goes to the first approver of the project's Indent approval path and is locked while it waits." },
    { title: "After approval", body: "The approved indent appears in the Purchase Order screen (With Indent) for the same project and category. Its Order Status moves from Pending to Ongoing to Completed as quantities are ordered." },
  ],
  fields: [
    { name: "Category *", body: "Material, Service, Expenses or Composite. Only items of this category can be added. A Purchase Order picks indents of the same category." },
    { name: "Indent No / Indent Date", body: "Number is automatic. Date is the day the requirement was raised." },
    { name: "Priority *", body: "High or Medium. Tells Purchase how urgent it is." },
    { name: "Required Within *", body: "The date by which the site needs the items." },
    { name: "Indent Placed By *", body: "The person at site who asked for the items." },
    { name: "Site Reg Serial No *", body: "The serial number from the site's indent register, so the paper and the ERP entry can be matched." },
    { name: "Sale Order No *", body: "The client sale order this requirement is for." },
    { name: "Attached Indent Slip", body: "Optional scan or photo of the signed indent slip." },
    { name: "Item rows", body: "Item Code / Name: only active items of the chosen category.\nQty *: must be more than 0.\nUse To *: the location where the item will be used.\nNote: anything Purchase should know (brand, size…)." },
  ],
  statuses: [
    ...workflowStatuses("indent"),
    { name: "Order Status (list column)", body: "Pending: nothing ordered yet.\nOngoing: part of the quantity is on a Purchase Order.\nCompleted: every item is fully ordered." },
  ],
  faq: [
    { q: "Why can't I find my item in the list?", a: "Items are filtered by the Category you chose, and only Active items show. Check the category, or ask the master-data team to add or activate the item." },
    { q: "Why doesn't my indent show up when Purchase makes an order?", a: "A Purchase Order can only use indents that are Approved, of the same project and of the same category. Check the status on the Indent list." },
    { q: "Can I change the quantity after the indent is approved?", a: "Not directly. Raise a Reback request on the indent; once accepted it comes back to you to edit and submit again." },
    { q: "Why can't I delete my indent?", a: "Only an indent that is still editable (Draft) can be deleted. A submitted or approved indent needs a delete request." },
    ...workflowFaq("indent"),
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
const MATERIAL_ORDER = {
  id: "purchase.material-order",
  module: "Procurement",
  title: "Purchase Order (Material Order)",
  routes: ["/resource-management/procurement/order/material-order/*"],
  overview:
    "A Purchase Order (Material Order) confirms with the party what will be supplied, at what rate and on what terms. It is raised against approved Indents (or without an indent) and, once approved, the site can receive the goods on a GRN.\n\nThe same screen also handles material that comes from the client (Customer Supply Order) or from another of our sites (Site Transfer Order).",
  flow: flowAt("Purchase Order"),
  steps: [
    { title: "Choose the Order Category", body: "Purchases Order: bought from a vendor (Party Name needed).\nCustomer Supply Order: material given by the client, no vendor.\nSite Transfer Order: material moved from another of our sites (Transfer Site needed)." },
    { title: "Sub Category and Cost Head", body: "Sub Category is the indent category (Material, Service…). Cost Head is Project Work or Fixed Asset; a Customer Supply Order is always Project Work. Fixed Asset items go to the Asset register when received." },
    { title: "With Indent or Without Indent", body: "With Indent (normal): click Select and tick lines from approved indents of this project and sub category. Without Indent: add item rows yourself." },
    { title: "Enter quantities and rates", body: "For each line enter Order Qty, Rate and GST %. The Order Qty cannot be more than what is left on the indent line. The summary tab shows Basic, GST (CGST + SGST or IGST) and Total." },
    { title: "Party details and quotation", body: "Fill Order Date, Order Validity, Billing and Shipping Address, Quotation No and Quotation Date, and attach the party's quotation (PDF, under 5 MB)." },
    { title: "Terms", body: "Add at least one term (payment, delivery, warranty…). Ready-made terms can be picked and edited." },
    { title: "Save and submit", body: "Ctrl+S saves a Draft. Ctrl+Enter submits it to the Order approval path. Submit is blocked if any linked indent is not yet approved." },
  ],
  fields: [
    { name: "Order Category *", body: "Purchases Order / Customer Supply Order / Site Transfer Order. Decides whether a Party or a Transfer Site is required." },
    { name: "Party Name *", body: "Vendor, for a Purchases Order only. Party Address and GSTN fill in from the vendor master." },
    { name: "Transfer Site *", body: "The site the material comes from, for a Site Transfer Order only." },
    { name: "Sub Category *", body: "Material, Service, Expenses or Composite — same as the indent category. Only indents of this category can be picked." },
    { name: "Cost Head *", body: "Project Work (consumed on the job) or Fixed Asset (kept as company asset)." },
    { name: "Order Date * / Order Validity *", body: "When the order is placed and until when it is valid." },
    { name: "Billing / Shipping Address *", body: "Where the bill should be addressed and where the goods must be delivered." },
    { name: "Quotation No * / Quotation Date *", body: "The party's quotation this order is based on." },
    { name: "Attached Party Quotation", body: "PDF only, below 5 MB." },
    { name: "Item rows", body: "Indent No / Indent Qty / Used Qty: what the indent asked for and how much is already ordered.\nOrder Qty *: more than 0 and not more than the indent balance.\nRate *: more than 0.\nGST %: 0 or more.\nLocation / Note: where it will be used and any instruction." },
    { name: "Terms *", body: "At least one term is required." },
  ],
  statuses: workflowStatuses("order"),
  faq: [
    { q: "The indent I need is not in the Select list.", a: "Only Approved indents of the same project and the same sub category show, and only lines with quantity still left to order. Check the indent's status and category." },
    { q: "\"Only X available for item …\" — what does it mean?", a: "Other orders (not rejected or cancelled) already use part of that indent line. You can order at most the remaining X. If more is needed, raise a new indent." },
    { q: "\"Indent … is not approved — approve the indent before submitting this PO\"", a: "This order uses an indent that is still Draft or pending (for example one created by GRN bulk upload). Get the indent approved first, then submit the order." },
    { q: "When can the site receive goods on this order?", a: "Only after the order is Approved. Approved orders appear in the GRN screen for that project." },
    { q: "Can I order for a vendor that is not in the list?", a: "The vendor must exist in the vendor master first. Ask the master-data team to add it." },
    ...workflowFaq("order"),
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
const GRN = {
  id: "purchase.grn",
  module: "Materials",
  title: "Goods Received Note (GRN)",
  routes: ["/resource-management/material/grn/*"],
  overview:
    "A GRN records what actually arrived at site against an approved order: how much, when, from which vehicle and into which store. When the GRN is approved, the stock goes into the store, the accounts are posted, and Fixed Asset items are added to the asset register.\n\nGRN is also the base for billing: the party's bill is later matched against GRN quantities (e-Reconcile Bill).",
  flow: flowAt("GRN"),
  steps: [
    { title: "Pick the order", body: "Choose the Received Category and the Party, then the Order No. Only Approved orders of this project appear." },
    { title: "Fill the delivery details", body: "Enter Challan No and Date, Party Bill No and Date (if the bill came with the goods), Deliver Vehicle No, Delivered Concern, Unloading Date & Time and who physically verified the goods." },
    { title: "Enter what was received", body: "For each line the screen shows Order Qty, already received Qty and Balance. Type the quantity received now in \"Receiving now\". It must be more than 0 and not more than the balance." },
    { title: "Choose the store", body: "Pick the Store Location for every line — the stock goes there. Use Location shows where the item will be used." },
    { title: "Attach and save", body: "Attach the challan or photos (Attached Doc), then Ctrl+S to save a Draft." },
    { title: "Submit", body: "Ctrl+Enter sends it to the GRN approval path. On final approval the stock and accounting entries are made." },
  ],
  fields: [
    { name: "Received Category", body: "The order category: Purchases Order, Customer Supply Order or Site Transfer Order." },
    { name: "Order No *", body: "An Approved order of this project. Order Date, Party, addresses, Cost Head and Item Category fill in from it." },
    { name: "Party Bill No / Party Bill Date", body: "The vendor's bill details if the bill came with the goods." },
    { name: "Challan No / Challan Date", body: "From the delivery challan." },
    { name: "Deliver Vehicle No / Delivered Concern", body: "Vehicle number and the transporter or person who delivered." },
    { name: "Unloading Date & Time", body: "When the goods were actually unloaded at site." },
    { name: "Physically Verified By", body: "The person who counted and checked the goods." },
    { name: "Item rows", body: "Order Qty: ordered on the PO.\nPre-received: already received on other GRNs (rejected or cancelled GRNs are not counted).\nBalance: still to come.\nReceiving now *: this delivery, more than 0 and not more than Balance.\nStore Location *: the store the stock goes into." },
  ],
  statuses: [
    ...workflowStatuses("GRN"),
    { name: "What happens on approval", body: "• Stock is added to the chosen store location.\n• The receipt is posted in accounts (GRN accrual, cleared later by the Purchase Bill).\n• Fixed Asset items are registered in Asset Management.\nIf a posting fails, approval stops with the reason, so nothing is half done." },
  ],
  faq: [
    { q: "My order is not in the Order No list.", a: "Only Approved orders of the selected project show. If the order is still pending, ask its approver. Also check the Received Category and Party you picked." },
    { q: "\"Only X qty remaining for item …\"", a: "Earlier GRNs on this order already received part of the quantity. You can receive at most the balance X. If the party sent more than ordered, the extra needs a new or revised order before it can be received." },
    { q: "\"Store Location is required for item …\"", a: "Every line needs a store. Pick it in the Store Location column." },
    { q: "Can I receive part of an order?", a: "Yes. Receive what arrived now; the rest stays as balance for the next GRN." },
    { q: "Can I enter many GRNs at once?", a: "Yes: GRN list › Bulk Upload. It reads an Excel file and can also create the matching Indent and PO as Drafts. Those must be approved in order (Indent, then PO) before the GRN can be submitted." },
    { q: "Why can't I delete the GRN?", a: "Only a Draft GRN can be deleted. A submitted or approved GRN needs a delete request; once it has stock or billing on it, those must be dealt with first." },
    ...workflowFaq("GRN"),
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
const BRR = {
  id: "purchase.bill-receive-register",
  module: "Sub Contractor Billing",
  title: "Bill Receive Register (BRR)",
  routes: ["/resource-management/sub-contractor-billing/bill-receive-register/*"],
  overview:
    "The Bill Receive Register records every bill a party sends us, the day it arrives, before it is checked. Each BRR is linked to one order. After the BRR, the bill is matched line by line with what we received (e-Reconcile Bill), then booked in accounts (Purchase Bill) and paid (Payment Request).\n\nIt works for material orders (matched with GRNs) and for work, hire and job-contract orders (matched with SRNs).",
  flow: flowAt("Bill Receive Register"),
  steps: [
    { title: "Pick the party and order", body: "Choose the Party Name, then the Order Category and the Order No. Only approved orders of this party in this project are listed." },
    { title: "Copy the bill details", body: "Enter the Party Bill No and Party Date exactly as on the bill, then Basic Amount and GST Amount. Total Amount is worked out." },
    { title: "How it reached us", body: "Fill Received Through and Received Reference (for example courier and docket number), Submission Date and Submitted By. Add the e-Bill No and Date if the bill has one." },
    { title: "Attach the bill", body: "Attach the scanned bill (Attached Doc) so approvers and Accounts can see it." },
    { title: "Save and submit", body: "Ctrl+S saves a Draft; Ctrl+Enter submits it to the BRR approval path." },
  ],
  fields: [
    { name: "Party Name *", body: "The vendor or sub-contractor who sent the bill. Address and GSTN fill in from the vendor master." },
    { name: "Order Category *", body: "Purchases, Customer Supply, Site Transfer (matched with GRN) or Work, Hire, Job Contract order (matched with SRN)." },
    { name: "Order No *", body: "The approved order this bill is for." },
    { name: "Party Bill No * / Party Date *", body: "As printed on the party's bill." },
    { name: "Basic Amount * / GST Amount *", body: "Amounts as on the bill (0 allowed). Total = Basic + GST." },
    { name: "Received Through / Received Reference", body: "How the bill reached us and its reference (docket no., email date…)." },
    { name: "Submission Date / Submitted By", body: "When and by whom the bill was handed in." },
    { name: "e-Bill No / e-Bill Date", body: "E-invoice details if the party issued one." },
  ],
  statuses: workflowStatuses("BRR"),
  faq: [
    { q: "The order is not in the Order No list.", a: "Only approved orders of the selected party and project are listed. Check the party, the Order Category and the order's status." },
    { q: "The party sent one bill for two orders.", a: "A BRR is linked to one order. Enter one BRR per order and split the amounts as per the bill." },
    { q: "What do I do after the BRR?", a: "Once the BRR is Approved, open it and use e-Reconcile to match the bill with received quantities. Then Accounts book it as a Purchase Bill, and payment is requested against the approved BRR." },
    { q: "Why can't I delete the BRR?", a: "Only a Draft BRR can be deleted directly. For a submitted or approved BRR raise a delete request; it is blocked while an e-Reconcile Bill, Purchase Bill or Payment Request still uses the BRR." },
    ...workflowFaq("BRR"),
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
const BRB = {
  id: "purchase.e-reconcile-bill",
  module: "Sub Contractor Billing",
  title: "e-Reconcile Bill",
  routes: ["/resource-management/sub-contractor-billing/e-reconcile-bill/*"],
  overview:
    "e-Reconcile Bill matches a party's bill (BRR) with what we actually received: GRN lines for material orders, SRN lines for work orders. You choose which received lines, and how much of each, the bill covers. This makes sure we never pay for more than we received.",
  flow: flowAt("e-Reconcile Bill"),
  steps: [
    { title: "Open it from the BRR", body: "Open the party's BRR (list or record) and use e-Reconcile. It is available only when the BRR is Approved and has no active e-Reconcile Bill yet: one BRR has one e-Reconcile Bill (a rejected or cancelled one does not count). Party, order and bill details fill in from the BRR." },
    { title: "Open Select GRN Items", body: "The pop-up lists the received lines of that order with Rcvd Qty, Prev. Billed and Remaining." },
    { title: "Tick the lines on the bill", body: "Ticking a line fills the full Remaining quantity. If the bill covers only part of it, click the pencil and lower the Bill Qty (up to 4 decimals)." },
    { title: "Check the totals", body: "The BASIC and GST sections show the amounts by CC Code. Compare the Total with the party's bill." },
    { title: "Save and submit", body: "Ctrl+S saves a Draft; Ctrl+Enter submits. The approval path is \"Billing by GRN\" (or \"Billing by SRN\" for work orders)." },
  ],
  fields: [
    { name: "BRR No", body: "The party bill being reconciled." },
    { name: "BRB No / BRB Date", body: "This reconciliation's own number and date." },
    { name: "Rcvd Qty", body: "Quantity received on that GRN line." },
    { name: "Prev. Billed", body: "Quantity already put on other bills (Rejected, Cancelled and deleted bills do not count)." },
    { name: "Remaining", body: "What can still be billed on that line." },
    { name: "Bill Qty", body: "How much this bill covers. Up to Remaining, at most 4 decimals." },
  ],
  statuses: workflowStatuses("bill"),
  faq: [
    { q: "The party billed only part of a GRN line. What do I do?", a: "Tick the line, then lower Bill Qty with the pencil. The rest stays as Remaining for the party's next bill (a new BRR on the same order)." },
    { q: "The e-Reconcile option is not available on my BRR.", a: "The BRR must be Approved, and it must not already have an active e-Reconcile Bill. Open the existing one if there is one." },
    { q: "A line I expect is missing from Select GRN Items.", a: "Only GRN lines of the BRR's order with quantity still unbilled are shown. Check the GRN is approved and that the line is not fully billed already." },
    { q: "\"A billing record … already exists for this BRR\"", a: "Each BRR can have only one e-Reconcile Bill. Open the existing one (its number is in the message) instead of creating another. A new one is allowed only if the old one was rejected or cancelled." },
    { q: "\"GRN item … is added more than once\"", a: "The same GRN line is on this bill twice. Keep it once with the total quantity." },
    { q: "\"allows at most 4 decimals\"", a: "Bill Qty can have at most 4 digits after the point. Round it." },
    { q: "If this bill is rejected, is the quantity lost?", a: "No. Rejected, cancelled and deleted bills free their quantity for other bills. A bill that is only sent back (Reback) keeps holding it." },
    { q: "Can I pick SRN lines partly too?", a: "Not yet: SRN lines are billed in full." },
    ...workflowFaq("bill"),
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
const PURCHASE_BILL = {
  id: "purchase.purchase-bill",
  module: "Accounts › Purchases",
  title: "Purchase Bill (Bill Processing)",
  routes: ["/finance-management/account/purchases/*"],
  overview:
    "Accounts book the party's bill here. A Purchase Bill is linked to an approved BRR; its BASIC lines are built automatically, grouped by CC Code, from the approved e-Reconcile Bills of that BRR. When approved it posts to the ledger: the vendor's payable, input GST, and the cost (for material, it clears the amount accrued at GRN).",
  flow: flowAt("Purchase Bill"),
  steps: [
    { title: "Choose the Mode", body: "Purchase Invoice for a tax invoice. Proforma Invoice for a request for advance (see Status tab for how it is posted)." },
    { title: "Pick the party", body: "Choose the Party Name. Its orders in this project are listed." },
    { title: "Select the BRR", body: "Click Select BRR and pick the party's bill. The BASIC lines fill in by CC Code from the approved e-Reconcile Bills under that BRR." },
    { title: "Check the bill", body: "Enter Vendor Bill No, Vendor Bill Date and Processing Date, and compare the totals with the party's bill. Add Remarks if needed." },
    { title: "Save and submit", body: "Ctrl+S saves a Draft; Ctrl+Enter submits to the Purchase Bill approval path. The ledger is posted on final approval." },
  ],
  fields: [
    { name: "Mode *", body: "Purchase Invoice or Proforma Invoice." },
    { name: "Party Name *", body: "The vendor whose bill this is." },
    { name: "BRR", body: "The registered bill. Only BRRs with approved e-Reconcile Bills give BASIC lines." },
    { name: "Vendor Bill No / Vendor Bill Date", body: "As printed on the party's bill." },
    { name: "Processing Date", body: "The date Accounts book the bill." },
    { name: "BASIC lines", body: "Amount per CC Code from the reconciled bills, with HSN/SAC. At least one BASIC line is required." },
    { name: "Advance adjusted on this bill", body: "Shows any vendor advance already set off against this bill (Advance Adjustment)." },
  ],
  statuses: [
    ...workflowStatuses("purchase bill"),
    { name: "What is posted on approval", body: "• Purchase Invoice: vendor payable (credit), input GST, and the cost by CC Code. For material, it clears the GRN accrual and books any rate difference to the CCs.\n• Site Transfer and Customer Supply orders do not create a vendor payable.\n• Proforma Invoice: nothing is posted — it is not a tax invoice. Money paid against it is a vendor advance." },
  ],
  faq: [
    { q: "The BASIC section is empty after I pick the BRR.", a: "Lines come only from approved e-Reconcile Bills under that BRR. Get the e-Reconcile Bill approved first." },
    { q: "\"At least one BASIC item required\"", a: "The bill has no BASIC lines. Select a BRR that has approved e-Reconcile Bills." },
    { q: "Purchase Invoice or Proforma Invoice?", a: "Use Purchase Invoice for the party's tax invoice. Use Proforma only for a request for advance: it does not post to the ledger or give GST credit." },
    { q: "We paid the vendor an advance earlier. How is it set off?", a: "Use Advance Adjustment (there is an \"Adjust Advance\" notice on the bill). The adjusted amount reduces what is still payable on this bill." },
    { q: "The bill is approved but the amount is wrong.", a: "Raise a Reback request on the bill. When it is accepted, the bill's ledger posting is taken back and the bill returns to its creator to correct and submit again." },
    ...workflowFaq("purchase bill"),
  ],
};

export const PURCHASE_GUIDES = [INDENT, MATERIAL_ORDER, GRN, BRR, BRB, PURCHASE_BILL];
