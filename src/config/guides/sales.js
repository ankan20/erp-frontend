// Sales guides. Written from the code (Dec 2026): erp-frontend
// components/finance/account/sale (SaleBillForm, CertifiedBillPickerModal,
// BillwiseBreakdownTable), erp_backend modules/finance/sale_bill and
// accounting/posting_rules. See _schema.js.

import { workflowStatuses, workflowFaq } from "./_workflow";

const SALES_FLOW = ["Sale Order", "Sale Bill (Claim / Certified)", "Sales Invoice", "Sale Receipt"];

const SALES_INVOICE = {
  id: "sales.sales-invoice",
  module: "Accounts › Sales",
  title: "Sales Invoice",
  routes: ["/finance-management/account/sale/*"],
  overview:
    "A Sales Invoice is the tax invoice we raise on the client. It is built from Certified Bills — the client-certified amounts of an approved Sale Order. One invoice can cover several certified bills of the same Sale Order, and a certified bill can be invoiced in parts over several invoices.\n\nWhen approved it posts to the ledger: the client's receivable, the revenue by CC, and output GST. Money received is then entered in Sale Receipt.",
  flow: { steps: SALES_FLOW, current: 2 },
  steps: [
    { title: "Select the project and Mode", body: "Pick the project at the top. Choose Mode: Sale Invoice (tax invoice) or Proforma Invoice (request for payment, see Status tab)." },
    { title: "Pick the Certified Bills", body: "Click Select Certified Bills. Only approved Sale Orders with approved certified bills are shown. You can tick several certified bills, but all from one Sale Order; switching to another Sale Order asks before clearing your selection. Each bill shows its status: Unbilled, Partially billed or Fully billed." },
    { title: "Set the amounts per bill", body: "For each certified bill the breakdown shows a Revenue row (basic amount and the revenue CC) and GST rows. Lower the revenue amount if you are invoicing only part of the bill; it cannot be more than the bill's Remaining." },
    { title: "Choose the GST type", body: "Tick IGST (other state) or CGST + SGST (same state). One type applies to the whole invoice." },
    { title: "Fill the invoice details", body: "Invoice Number and Invoice Date, Reference No. and Date, Bill To and Ship To Address, Customer Order No, Payment Terms and Declaration as needed." },
    { title: "Save and submit", body: "Ctrl+S saves a Draft; Ctrl+Enter submits to the Sale Bill approval path. The ledger is posted on final approval." },
  ],
  fields: [
    { name: "Mode *", body: "Sale Invoice or Proforma Invoice." },
    { name: "Invoice Number / Invoice Date *", body: "The number and date printed on the invoice." },
    { name: "Reference No. / Reference Date", body: "Client reference (work order, letter…)." },
    { name: "Bill To / Ship To Address", body: "Billing and site addresses printed on the invoice." },
    { name: "Certified Bills", body: "Picked in the pop-up: Sale Order, Cert Bill, Bill Amount, Already Billed, Remaining and Status." },
    { name: "Revenue row", body: "Basic amount for that certified bill and the CC it is booked to. Up to the bill's Remaining." },
    { name: "GST rows", body: "IGST, or CGST + SGST (half each). IGST and CGST/SGST cannot be mixed in one invoice." },
    { name: "Remaining (per certified bill)", body: "Certified amount minus what other invoices (not rejected) already billed on it." },
  ],
  statuses: [
    ...workflowStatuses("invoice"),
    { name: "What is posted on approval", body: "• Sale Invoice: client receivable (debit), revenue by CC, and output GST.\n• Proforma Invoice: nothing is posted — it is not a tax invoice. Money received against it is a customer advance until the tax invoice is raised." },
  ],
  faq: [
    { q: "My Sale Order is not in the Select Certified Bills list.", a: "Only Approved Sale Orders that have at least one Approved certified bill are shown, for the selected project. Check the Sale Order and the certified bill statuses." },
    { q: "Can I invoice only part of a certified bill?", a: "Yes. Lower the revenue amount for that bill. The rest stays as Remaining and the bill shows Partially billed until it is fully invoiced." },
    { q: "\"… exceeds remaining balance\"", a: "Other invoices already billed part of that certified bill. Enter at most the Remaining shown in the picker." },
    { q: "Can one invoice cover two Sale Orders?", a: "No. All certified bills on one invoice must be from the same Sale Order. Raise one invoice per Sale Order." },
    { q: "\"At least one BASIC item or GST selection required\"", a: "Nothing is ticked in the breakdown. Select at least the Revenue row (or a GST row) for a certified bill." },
    { q: "Sale Invoice or Proforma Invoice?", a: "Sale Invoice is the tax invoice and posts revenue and GST. Proforma is only a request for payment and posts nothing." },
    { q: "If the invoice is rejected, is the certified amount free again?", a: "Yes. Rejected invoices do not count in Already Billed, so the amount can be invoiced again." },
    ...workflowFaq("invoice"),
  ],
};

export const SALES_GUIDES = [SALES_INVOICE];
