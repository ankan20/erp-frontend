// Payment guides. Written from the code (Dec 2026): erp-frontend
// components/resource/payment-request/PaymentRequestForm, erp_backend
// modules/billing/payment_request, modules/finance/advance_adjustment.
// See _schema.js.

import { workflowStatuses, workflowFaq } from "./_workflow";

const PAYMENT_REQUEST = {
  id: "payments.payment-request",
  module: "Sub Contractor Billing",
  title: "Payment Request",
  routes: ["/resource-management/sub-contractor-billing/payment-request/*"],
  overview:
    "A Payment Request asks Accounts to pay a party. It can be raised against:\n• an approved bill (BRR),\n• an approved Journal Entry that credits the vendor, or\n• an Advance, when there is no bill yet.\n\nA bill can be paid through several requests (partial payments), but never more than the bill amount in total. After approval, Accounts make the payment.",
  flow: {
    steps: ["Bill Receive Register", "e-Reconcile Bill", "Purchase Bill", "Payment Request", "Payment"],
    current: 3,
  },
  steps: [
    { title: "Choose Request Against", body: "BRR (Bill Receive Register), Journal Entry, or Advance (no bill yet). This cannot be changed after saving." },
    { title: "Pick the bill, journal or vendor", body: "BRR: pick an Approved BRR of this project. Journal Entry: pick an Approved journal, then the vendor (Cr line). Advance: pick a vendor (a sundry creditor connected with this project)." },
    { title: "Check the balance", body: "The screen shows the bill amount, Already Requested, Payment In Progress and Balance Available. Advances already set off against the bill also count." },
    { title: "Enter the amount", body: "Type the Requested Amount (more than 0, up to the balance). If something must be held back, enter the Deduction Amount and a Deduction Remark. Net Payable = Requested − Deduction." },
    { title: "Payment details", body: "Choose Payment Mode (Bank or Cash), the Required By Date, Remarks, and attach any supporting document." },
    { title: "Save and submit", body: "Ctrl+S saves a Draft; Ctrl+Enter submits it. The balance is checked again on submit and on final approval, so two requests cannot over-pay the same bill." },
  ],
  fields: [
    { name: "Request Against *", body: "BRR, Journal Entry or Advance. Fixed once saved; raise a new request to change it." },
    { name: "Party (BRR) / BRR No", body: "The approved bill being paid, with its Party Bill No and Date, Order No and BRB No." },
    { name: "Journal Voucher No / Vendor (Cr line)", body: "For journal requests: the approved journal and the vendor it credits. One request = one journal + one vendor." },
    { name: "Already Requested", body: "Total of other requests on this bill that are not rejected." },
    { name: "Balance Available", body: "What can still be requested: the bill amount (the approved e-Reconcile total if there is one, else the BRR total) minus Already Requested and advances adjusted on it." },
    { name: "Requested Amount *", body: "More than 0 and not more than Balance Available." },
    { name: "Deduction Amount / Deduction Remarks", body: "Amount held back (retention, penalty…). Cannot be negative or more than the Requested Amount." },
    { name: "Net Payable", body: "Requested Amount − Deduction Amount." },
    { name: "Payment Mode *", body: "Bank or Cash." },
    { name: "Required By Date", body: "When the party should be paid." },
    { name: "Advance fields", body: "For an Advance: Advance Paid, Adjusted To Bills and Outstanding Advance show how much was paid and how much has been set off against bills." },
  ],
  statuses: [
    ...workflowStatuses("payment request"),
    { name: "Approval paths", body: "BRR and Advance requests use the \"Payment Request\" approval path. Journal requests have their own path (\"Payment Request – Journal\") and are visible only to people with that permission." },
  ],
  faq: [
    { q: "\"Requested amount … exceeds … balance\"", a: "Other requests (not rejected) and adjusted advances already cover part of this bill. Request at most the Balance Available shown." },
    { q: "Can I pay one bill in parts?", a: "Yes. Raise several requests on the same BRR; together they cannot be more than the bill amount." },
    { q: "\"BRR … is not Approved\"", a: "Requests can only be raised on an Approved BRR. Get the BRR approved first." },
    { q: "How do I pay a vendor before the bill arrives?", a: "Choose Request Against = Advance. After approval, Accounts pay it (in parts if needed). When the bill comes, set the advance off against it with Advance Adjustment." },
    { q: "\"Advance can be raised only for a sundry creditor\" / \"… is not connected with this project\"", a: "The vendor must be a sundry creditor and linked to this project in the vendor master. Ask the master-data team to fix the vendor." },
    { q: "I can't see the Journal Entry option or journal requests.", a: "Journal payment requests need the separate \"Payment Request – Journal\" permission. Ask your admin." },
    { q: "\"Source … cannot be changed. Raise a new Payment Request.\"", a: "Request Against, the bill/journal and the vendor are fixed after saving. Delete the draft and raise a new one." },
    { q: "\"Advance payments exist against this request — it cannot be deleted\"", a: "Money has already been paid on this advance request, so it must stay on record." },
    ...workflowFaq("payment request"),
  ],
};

export const PAYMENT_GUIDES = [PAYMENT_REQUEST];
