// Downloads of the invoice report: exactly the rows on the screen, with every payment behind them.
import { downloadReport } from "@/lib/excel/erpExcel";
import { exportPDF } from "@/components/finance/report/accounting/exportAccounting";
import { formatAmount } from "@/helper/numberFormatter";
import { KINDS, day, describe, orderNos, periodName, sourceName } from "./words";

const money = (head, key, more = {}) => ({ head, key, type: "money", width: 16, sum: true, ...more });
const count = (n, K) => `${n} ${K.invoice.toLowerCase()}${n === 1 ? "" : "s"}`;
/** [[period or null, its rows]] in the order of the screen */
const split = (d, by) => (by ? d.periods.map((p) => [p, d.rows.filter((r) => r.period === p.from)]) : [[null, d.rows]]);

export async function invoicesExcel({ kind, data, by, lines, project }) {
  const K = KINDS[kind], buy = kind === "purchase";
  const ids = [
    { head: `${K.invoice} No`, key: "invoiceNo", type: "code", width: 18 }, { head: `${K.invoice} Date`, key: "invoiceDate", type: "date", width: 13 },
    { head: "Order No", get: (r) => (r.orders ? orderNos(r) : ""), type: "code", width: 18 },
    { head: "Order Date", get: (r) => r.orders?.[0]?.orderDate, type: "date", width: 13 },
    ...(buy ? [{ head: "System Bill No", key: "erpNo", type: "code", width: 14 }, { head: "BRR No", key: "sourceNo", type: "code", width: 13 }]
      : [{ head: "Sale Order (ERP)", key: "erpOrderNo", type: "code", width: 15 }, { head: "Certified Bill No", key: "sourceNo", type: "code", width: 17 }]),
    { head: K.party, key: "partyName", width: 34 },
  ];
  const columns = [...ids,
    money("Invoice Amount", "total"), money(K.paid, "paid"), money("Adjusted", "adjusted"), money("Waiting Approval", "waiting"), money("Remaining", "remaining"),
    { head: "Status", get: (r) => K.status[r.status] || "", type: "code", width: 16 }, { head: "Days", key: "days", type: "int", width: 8 }];
  const groups = split(data, by);
  const rows = groups.flatMap(([p, own]) => (p ? [
    { kind: "group", label: `${periodName(p, by)}, ${count(p.count, K)}` }, ...own,
    { ...p, kind: "total", over: own.length, partyName: "Total", invoiceDate: null },
  ] : own));
  rows.push({ ...data.summary, kind: "total", partyName: "Grand total", ...(by ? {} : { over: data.rows.length }) });
  const settled = data.rows.flatMap((r) => r.entries.map((e) => ({ ...r, e, d: describe(e, kind) })));
  await downloadReport({
    file: K.file, title: K.title, sheet: "Invoices", lines: [`Project: ${project}`, ...lines], columns, rows, freezeCols: 1, landscape: true,
    sheets: [{
      name: buy ? "Payments" : "Receipts", rows: settled,
      columns: [...ids,
        { head: "Document", get: (r) => r.d.name, width: 18 }, { head: "Document No", get: (r) => r.e.docNo, type: "code", width: 18 },
        { head: "Date", get: (r) => r.e.date, type: "date", width: 13 }, { head: K.money, get: (r) => r.d.from, width: 26 },
        { head: "UTR / Voucher No", get: (r) => r.e.utr, type: "code", width: 22 }, { head: "Bank Statement", get: (r) => (r.e.inBank ? r.e.bankDate : r.d.bank), type: "date", width: 17 },
        { head: "Details", get: (r) => r.d.more, width: 34 }, { head: "Amount", get: (r) => r.e.amount, type: "money", width: 16 },
        { head: "Approval", get: (r) => (r.e.status || "").replace(/_/g, " "), type: "code", width: 14 }],
    }],
  });
}

const two = (a, b) => [a, b].filter(Boolean).join("\n");

export async function invoicesPDF({ kind, data, by, lines, project }) {
  const K = KINDS[kind], buy = kind === "purchase";
  const sums = (s) => [s.total, s.paid, s.adjusted, s.waiting, s.remaining].map((v) => formatAmount(v || 0));
  const strong = (content, more = {}) => ({ content, styles: { fontStyle: "bold", fillColor: [238, 243, 249], ...more } });
  const body = split(data, by).flatMap(([p, own]) => [
    ...(p ? [[strong(`${periodName(p, by)}, ${count(p.count, K)}`), strong(""), strong(""), strong(""), ...sums(p).map((v) => strong(v)), strong("")]] : []),
    ...own.flatMap((r) => [
      [two(r.invoiceNo, day(r.invoiceDate)), two(orderNos(r), day(r.orders[0]?.orderDate)), buy ? two(r.erpNo, r.sourceNo) : two(r.erpOrderNo, r.sourceNo), r.partyName || "",
        ...sums(r), two(K.status[r.status], r.days > 0 ? `${r.days} days` : "")],
      ...(r.entries.length ? [[{
        colSpan: 10, styles: { fontSize: 6.5, textColor: [80, 80, 80], cellPadding: { top: 1, right: 2, bottom: 1.5, left: 6 } },
        content: r.entries.map((e) => {
          const d = describe(e, kind);
          return [day(e.date), `${d.name} ${e.docNo || ""}`, d.from, e.utr && `UTR ${e.utr}`, d.bank && (e.inBank ? `bank statement ${d.bank}` : "not in bank statement"), d.more,
            !e.approved && "not approved"].filter(Boolean).join(", ") + `:  ${formatAmount(e.amount)}`;
        }).join("\n"),
      }]] : []),
    ]),
  ]);
  const right = { halign: "right", cellWidth: 25 };
  await exportPDF({
    title: K.title, period: lines.join("     |     "), project, filename: K.file.toLowerCase(),
    head: [[`${K.invoice} No`, "Order No", "ERP No", K.party, "Invoice Amount", K.paid, "Adjusted", "Waiting Approval", "Remaining", "Status"]],
    body, foot: [["", "", "", "Grand total", ...sums(data.summary), ""]],
    columnStyles: { 0: { cellWidth: 28 }, 1: { cellWidth: 28 }, 2: { cellWidth: 26 }, 4: right, 5: right, 6: right, 7: right, 8: right, 9: { cellWidth: 23 } },
    amountColumns: [4, 5, 6, 7, 8],
  });
}

const why = (x) => (!x.onInvoice ? "In accounts, not on an invoice" : !x.booked ? "On an invoice, not in accounts" : "Amount is different");

export async function reconcileExcel({ kind, data, lines, project }) {
  const K = KINDS[kind];
  const party = [{ head: `${K.party} Code`, key: "partyCode", type: "code", width: 15 }, { head: K.party, key: "partyName", width: 38 }];
  await downloadReport({
    file: `${K.file}_Reconcile`, title: `${K.title}: Reconcile`, sheet: "Reconcile", lines: [`Project: ${project}`, ...lines], freezeCols: 2, landscape: true,
    columns: [...party, { head: "Invoices", key: "invoices", type: "int", width: 10 }, money("Remaining", "remaining"), money("Waiting Approval", "waiting"),
      money("Should Be in Accounts", "expected", { width: 18 }), money("Ledger Balance", "ledger"), money("Difference", "difference")],
    rows: [...data.rows, { ...data.total, kind: "total", over: data.rows.length, partyName: "Total" }],
    sheets: [{
      name: "Differences", rows: data.rows.flatMap((r) => r.differences.map((x) => ({ ...r, x }))),
      columns: [...party, { head: "Document", get: (r) => sourceName(r.x.source), width: 20 }, { head: "Document No", get: (r) => r.x.docNo, type: "code", width: 18 },
        { head: "Date", get: (r) => r.x.date, type: "date", width: 13 }, { head: "Reason", get: (r) => why(r.x), width: 32 }, { head: "Amount", get: (r) => r.x.amount, type: "money", width: 16 }],
    }],
  });
}

export async function reconcilePDF({ kind, data, lines, project }) {
  const K = KINDS[kind], n = (v) => formatAmount(v || 0);
  const figures = (r) => [n(r.remaining), n(r.waiting), n(r.expected), n(r.ledger), n(r.difference)];
  await exportPDF({
    title: `${K.title}: Reconcile`, period: lines.join("     |     "), project, filename: `${K.file.toLowerCase()}_reconcile`,
    head: [[K.party, "Invoices", "Remaining", "Waiting Approval", "Should Be in Accounts", "Ledger Balance", "Difference"]],
    body: data.rows.flatMap((r) => [
      [r.partyName || "", String(r.invoices), ...figures(r)],
      ...(r.differences.length ? [[{
        colSpan: 7, styles: { fontSize: 6.5, textColor: [80, 80, 80], cellPadding: { top: 1, right: 2, bottom: 1.5, left: 6 } },
        content: r.differences.map((x) => `${day(x.date)}, ${sourceName(x.source)} ${x.docNo || ""}, ${why(x).toLowerCase()}:  ${n(x.amount)}`).join("\n"),
      }]] : []),
    ]),
    foot: [["Total", "", ...figures(data.total)]],
    columnStyles: Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [i, { halign: "right", cellWidth: i === 1 ? 18 : 34 }])), amountColumns: [2, 3, 4, 5, 6],
  });
}

export { why };
