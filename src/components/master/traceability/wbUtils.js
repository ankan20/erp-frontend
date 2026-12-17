import {
  ClipboardList,
  ShoppingCart,
  Wrench,
  PackageCheck,
  ClipboardCheck,
  PackageMinus,
  Truck,
  FileInput,
  Receipt,
  Archive,
  Landmark,
  Wallet,
  FileText,
  FileSpreadsheet,
  HandCoins,
  ArrowLeftRight,
  Coins,
  FileClock,
  BadgeCheck,
  Search,
  Route,
  Container,
  Users,
  Tractor,
  Factory,
  HandHelping,
  FileMinus,
  FilePlus,
  SendHorizontal,
  Scale,
  BookOpenCheck,
  PiggyBank,
  FilePen,
  FileWarning,
} from "lucide-react";

export {
  fmtAmt,
  fmtDate,
  fmtQty,
  fmtPercent,
  formatWorkflowStatus,
  statusClass,
  isRejected,
} from "@/components/resource/indent/item-trace/traceUtils";

// Existing detail pages. Types without one (legacy billing) get no link.
export function docRoute(docType, docId, extra = {}) {
  if (!docId) return null;
  switch (docType) {
    case "INDENT":
      return `/resource-management/procurement/indent/${docId}`;
    case "ORDER":
      return `/resource-management/procurement/order/material-order/${docId}`;
    case "PW_ORDER":
      return `/resource-management/procurement/order/service-order/${docId}`;
    case "GRN":
      return `/resource-management/material/grn/${docId}`;
    case "SRN":
      return `/resource-management/services/srn/${docId}`;
    case "GIN":
      return `/resource-management/material/gin/${docId}`;
    case "DC":
      return `/logistics/delivery-challan/${docId}`;
    case "BRR":
      return `/resource-management/sub-contractor-billing/bill-receive-register/${docId}`;
    case "BRB":
      return `/resource-management/sub-contractor-billing/e-reconcile-bill/${docId}?billingType=${
        String(extra.billingType || "GRN").toLowerCase() === "srn" ? "srn" : "grn"
      }`;
    case "PURCHASE_BILL":
      return `/finance-management/account/purchases/bill/${docId}`;
    case "BILL_PAYMENT":
      return `/finance-management/account/payment/${docId}?type=bill`;
    case "OG_SALE_ORDER":
      return `/project-management/contacts/sale-order/${docId}`;
    case "CLAIM_BILL":
      return `/project-management/customer-billing/sale-bill-claim/${docId}`;
    case "UNCERTIFIED_STATEMENT":
      return `/project-management/customer-billing/uncertified-statement/${docId}`;
    case "BUDGET":
      return `/project-management/contacts/budget/${docId}`;
    case "TRANSIT_REQUEST":
      return `/logistics/transit-request/${docId}`;
    case "LOGISTICS_BILL":
      return `/logistics/bill-register/${docId}`;
    case "DLR":
      return `/resource-management/services/manpower/dlr/${docId}`;
    case "LOG_BOOK":
      return `/resource-management/services/plant-machinery/log-sheet/log-book/${docId}`;
    case "BATCHING":
      return `/resource-management/services/plant-machinery/batching-plant/${docId}`;
    case "ASSET_LOAN":
      return `/asset-management/loans/${docId}`;
    case "DEBIT_NOTE":
      return `/finance-management/account/debit-note/${docId}`;
    case "CREDIT_NOTE":
      return `/finance-management/account/credit-note/${docId}`;
    case "PAYMENT_REQUEST":
      return `/resource-management/sub-contractor-billing/payment-request/${docId}`;
    case "JOURNAL_ENTRY":
      return `/finance-management/account/journal/${docId}`;
    case "JOURNAL_VOUCHER":
      return `/finance-management/account/journal/vouchering/${docId}`;
    // Enquiry, Bank Payout, Advance Adjustment and Sale Order Amendment have no
    // page of their own — the inspector shows them in place.
    case "CERTIFIED_BILL":
      return `/project-management/customer-billing/sale-bill-certified/${docId}`;
    case "SALE_BILL":
      return `/finance-management/account/sale/${docId}`;
    case "SALE_RECEIPT":
      return `/finance-management/account/receipt/${docId}`;
    case "SALE_RECEIPT_BILLING":
      return `/finance-management/account/receipt-billing/${docId}`;
    case "CONTRA_ENTRY":
      return `/finance-management/account/contra/${docId}`;
    case "PETTY_CASH_VOUCHER":
      return `/finance-management/account/petty-cash/expenses-docket/${docId}`;
    default:
      return null;
  }
}

export const DOC_ICON = {
  INDENT: ClipboardList,
  ORDER: ShoppingCart,
  PW_ORDER: Wrench,
  GRN: PackageCheck,
  SRN: ClipboardCheck,
  GIN: PackageMinus,
  DC: Truck,
  BRR: FileInput,
  BRB: Receipt,
  BVS: Archive,
  BSS: Archive,
  PURCHASE_BILL: Landmark,
  BILL_PAYMENT: Wallet,
  // Sales lifecycle
  OG_SALE_ORDER: FileSpreadsheet,
  CLAIM_BILL: FileClock,
  CERTIFIED_BILL: BadgeCheck,
  SALE_BILL: FileText,
  SALE_RECEIPT: HandCoins,
  SALE_RECEIPT_BILLING: Receipt,
  // Standalone financial documents
  CONTRA_ENTRY: ArrowLeftRight,
  PETTY_CASH_VOUCHER: Coins,
  // Added to the trace later
  ENQUIRY: Search,
  TRANSIT_REQUEST: Route,
  LOGISTICS_BILL: Container,
  DLR: Users,
  LOG_BOOK: Tractor,
  BATCHING: Factory,
  ASSET_LOAN: HandHelping,
  DEBIT_NOTE: FileMinus,
  CREDIT_NOTE: FilePlus,
  PAYMENT_REQUEST: SendHorizontal,
  ADVANCE_ADJUSTMENT: Scale,
  BANK_PAYOUT: PiggyBank,
  JOURNAL_ENTRY: BookOpenCheck,
  JOURNAL_VOUCHER: BookOpenCheck,
  BUDGET: FileSpreadsheet,
  SALE_ORDER_AMENDMENT: FilePen,
  UNCERTIFIED_STATEMENT: FileWarning,
};

/** Plain names for the empty-state chain map (the API gives labels once a flow loads). */
export const DOC_LABEL = {
  INDENT: "Indent", ENQUIRY: "Enquiry", ORDER: "Material Order", PW_ORDER: "Service Order",
  GRN: "GRN", SRN: "SRN", DLR: "Daily Labour Report", LOG_BOOK: "Log Book", BATCHING: "Batching Despatch",
  GIN: "GIN", DC: "Delivery Challan", TRANSIT_REQUEST: "Transit Request", ASSET_LOAN: "Asset Loan",
  BRR: "Bill Receive Register", BRB: "BRB Billing", LOGISTICS_BILL: "Logistics Bill",
  PURCHASE_BILL: "Purchase Bill", DEBIT_NOTE: "Debit Note",
  PAYMENT_REQUEST: "Payment Request", BILL_PAYMENT: "Bill Payment", ADVANCE_ADJUSTMENT: "Advance Adjustment",
  BANK_PAYOUT: "Bank Payout",
  OG_SALE_ORDER: "Sale Order", SALE_ORDER_AMENDMENT: "Order Amendment", BUDGET: "Budget",
  CLAIM_BILL: "Claim Bill", CERTIFIED_BILL: "Certified Bill", UNCERTIFIED_STATEMENT: "Uncertified Statement",
  SALE_BILL: "Sales Invoice", CREDIT_NOTE: "Credit Note", SALE_RECEIPT: "Sale Receipt",
  SALE_RECEIPT_BILLING: "Receipt Billing", JOURNAL_ENTRY: "Journal Entry", JOURNAL_VOUCHER: "Journal Voucher",
  CONTRA_ENTRY: "Contra", PETTY_CASH_VOUCHER: "Petty Cash Voucher",
};

/**
 * The business chains the workbench follows, stage by stage (the order is the
 * order work happens in). Each stage lists the document types found there —
 * the same stage keys the backend uses (traceability/registry.py STAGES).
 */
export const CHAINS = [
  {
    key: "procurement",
    name: "Procurement",
    blurb: "From a site's request to the vendor being paid.",
    stages: [
      { key: "REQUISITION", name: "Requisition", docs: ["INDENT", "ENQUIRY"] },
      { key: "ORDERING", name: "Ordering", docs: ["ORDER", "PW_ORDER"] },
      { key: "RECEIPT", name: "Receipt", docs: ["GRN", "SRN", "DLR", "LOG_BOOK", "BATCHING"] },
      { key: "INVENTORY", name: "Issue & transfer", docs: ["GIN", "DC", "TRANSIT_REQUEST", "ASSET_LOAN"] },
      { key: "BILLING", name: "Supplier billing", docs: ["BRR", "BRB", "LOGISTICS_BILL"] },
      { key: "ACCOUNTS", name: "Accounts", docs: ["PURCHASE_BILL", "DEBIT_NOTE"] },
      { key: "PAYMENT", name: "Payment", docs: ["PAYMENT_REQUEST", "BILL_PAYMENT", "ADVANCE_ADJUSTMENT", "BANK_PAYOUT"] },
    ],
  },
  {
    key: "sales",
    name: "Sales",
    blurb: "From the client's order to the money received.",
    stages: [
      { key: "SALES_ORDER", name: "Sale order", docs: ["OG_SALE_ORDER", "SALE_ORDER_AMENDMENT", "BUDGET"] },
      { key: "SALES_CLAIM", name: "Claim", docs: ["CLAIM_BILL"] },
      { key: "SALES_CERTIFIED", name: "Certified", docs: ["CERTIFIED_BILL", "UNCERTIFIED_STATEMENT"] },
      { key: "SALES_INVOICE", name: "Invoice", docs: ["SALE_BILL", "CREDIT_NOTE"] },
      { key: "SALES_RECEIPT", name: "Receipt", docs: ["SALE_RECEIPT", "SALE_RECEIPT_BILLING"] },
    ],
  },
  {
    key: "finance",
    name: "Finance",
    blurb: "Entries that stand alone or adjust a bill.",
    stages: [
      { key: "FINANCE", name: "Finance", docs: ["JOURNAL_ENTRY", "JOURNAL_VOUCHER", "CONTRA_ENTRY", "PETTY_CASH_VOUCHER"] },
    ],
  },
];

/** Chain a stage belongs to (for the rail in the summary). */
export const chainOfStage = (stage) => CHAINS.find((c) => c.stages.some((s) => s.key === stage)) || null;

// One colour per lifecycle stage (lanes, chips, icons).
export const STAGE_STYLE = {
  REQUISITION: { dot: "bg-[#144664]", chip: "bg-[#e8f2ff] text-[#144664] border-[#b5c7d8]" },
  ORDERING: { dot: "bg-[#2f6f9f]", chip: "bg-sky-50 text-sky-800 border-sky-200" },
  RECEIPT: { dot: "bg-emerald-600", chip: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  INVENTORY: { dot: "bg-orange-500", chip: "bg-orange-50 text-orange-800 border-orange-200" },
  BILLING: { dot: "bg-indigo-600", chip: "bg-indigo-50 text-indigo-800 border-indigo-200" },
  ACCOUNTS: { dot: "bg-purple-600", chip: "bg-purple-50 text-purple-800 border-purple-200" },
  PAYMENT: { dot: "bg-teal-600", chip: "bg-teal-50 text-teal-800 border-teal-200" },
  // Sales lifecycle
  SALES_ORDER: { dot: "bg-[#b45309]", chip: "bg-amber-50 text-amber-800 border-amber-200" },
  SALES_CLAIM: { dot: "bg-yellow-600", chip: "bg-yellow-50 text-yellow-800 border-yellow-200" },
  SALES_CERTIFIED: { dot: "bg-lime-700", chip: "bg-lime-50 text-lime-800 border-lime-200" },
  SALES_INVOICE: { dot: "bg-rose-600", chip: "bg-rose-50 text-rose-800 border-rose-200" },
  SALES_RECEIPT: { dot: "bg-green-700", chip: "bg-green-50 text-green-800 border-green-200" },
  // Standalone financial documents
  FINANCE: { dot: "bg-slate-600", chip: "bg-slate-100 text-slate-700 border-slate-300" },
};

// How exact a relationship is — shown on every link.
export const LINK_KIND = {
  ITEM: {
    label: "Item link",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
    help: "Exact: the child document's lines point at the parent's lines.",
  },
  HEADER: {
    label: "Document link",
    cls: "bg-sky-50 text-sky-700 border-sky-200",
    help: "Exact at document level: the child document points at the parent document.",
  },
  ORDER_LEVEL: {
    label: "Order level",
    cls: "bg-slate-50 text-slate-600 border-slate-200",
    help: "The bill receive register covers the order as a whole, not particular order lines.",
  },
  VIA_BRR: {
    label: "Via BRR (CC level)",
    cls: "bg-amber-50 text-amber-700 border-amber-200",
    help: "Purchase Bills are prepared from the BRR's approved billing, summed per cost-centre code. No item-level link exists.",
  },
  ASSOC: {
    label: "Through a register",
    cls: "bg-rose-50 text-rose-700 border-rose-200",
    help: "Linked through a register that can tie many documents to many (Invoice ↔ Certified Bills, Logistics Bill ↔ Challans, Uncertified Statement ↔ Order / Bills).",
  },
};

export const MODE_HELP = {
  LINEAGE:
    "Document flow of the selected document only: what it came from and what came out of it, followed line by line.",
  FULL: "Every document connected to this flow, including sibling branches (e.g. other indents on the same order).",
};

/**
 * Turn the flow graph into SAP-style tree rows.
 * A document with several parents is shown fully under its first parent and
 * as a reference row ("also linked here") under the others.
 */
export function buildTreeRows(nodes, edges) {
  const byKey = Object.fromEntries(nodes.map((n) => [n.key, n]));
  const order = Object.fromEntries(nodes.map((n, i) => [n.key, i]));
  const children = {};
  const parents = {};
  for (const e of edges) {
    if (!byKey[e.from] || !byKey[e.to]) continue;
    (children[e.from] ||= []).push(e);
    (parents[e.to] ||= []).push(e);
  }
  for (const k of Object.keys(children)) children[k].sort((a, b) => order[a.to] - order[b.to]);

  const roots = nodes.filter((n) => !parents[n.key]?.length);
  const rows = [];
  const placed = new Set();

  const walk = (key, depth, viaEdge, path) => {
    const node = byKey[key];
    const isRef = placed.has(key);
    rows.push({ id: `${path}/${key}`, node, depth, edge: viaEdge, isRef, hasChildren: !isRef && !!children[key]?.length, path });
    if (isRef) return;
    placed.add(key);
    for (const e of children[key] || []) walk(e.to, depth + 1, e, `${path}/${key}`);
  };
  for (const r of roots) walk(r.key, 0, null, "");
  // anything only reachable through a cycle (should not happen) still gets shown
  for (const n of nodes) if (!placed.has(n.key)) walk(n.key, 0, null, "");
  return { rows, parents, children };
}

/** All keys upstream and downstream of a node (for highlighting a branch). */
export function relatedKeys(key, edges) {
  const up = {};
  const down = {};
  for (const e of edges) {
    (up[e.to] ||= []).push(e.from);
    (down[e.from] ||= []).push(e.to);
  }
  const seen = new Set([key]);
  const go = (k, map) => {
    for (const n of map[k] || []) {
      if (!seen.has(n)) {
        seen.add(n);
        go(n, map);
      }
    }
  };
  go(key, up);
  go(key, down);
  return seen;
}
