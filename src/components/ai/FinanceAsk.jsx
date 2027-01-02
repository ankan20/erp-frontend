"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Loader2, Send } from "lucide-react";
import { API_ENDPOINTS } from "@/config/api.config";
import { apiRequest } from "@/lib/apiClient";
import { docRoute, fmtAmt, fmtDate, formatWorkflowStatus } from "@/components/master/traceability/wbUtils";

const EXAMPLES = [
  ["Ask", ["Total sales this month", "Top 10 vendors by purchase this financial year", "Diesel expense month wise"]],
  ["Reconcile", ["Reconcile vendors with the ledger", "Does our bank match with the ERP?", "Are the books correct?"]],
  ["Understand", ["Why did purchase change last month?", "Which project is in loss?", "Vendor invoices unpaid for more than 60 days",
    "Are any purchase bills entered twice?"]],
];

function documentHref(row) {
  if (row.href) return row.href;
  if (row.docType === "JOURNAL") return `/finance-management/account/journal/${row.docId}`;
  return docRoute(row.docType, row.docId, row);
}

function monthName(ym) {
  const [y, m] = String(ym).split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-IN", { month: "short", year: "numeric" });
}

function Cell({ type, column, row }) {
  const value = row[column];
  if (type === "amount") return fmtAmt(value);
  if (type === "date") return fmtDate(value);
  if (type === "month") return monthName(value);
  if (column === "status") return formatWorkflowStatus(value);
  const href = type === "link" ? documentHref(row) : null;
  if (href) return <Link href={href} className="text-blue-700 hover:underline">{value}</Link>;
  return value ?? "—";
}

const money = (v) => `${v < 0 ? "-" : ""}₹${fmtAmt(Math.abs(v))}`;

function Table({ columns, rows, totalRows, hasTotal }) {
  if (!rows?.length) return null;
  const right = (type) => (type === "amount" || type === "number" ? "text-right tabular-nums" : "text-left");
  const width = (type) => (type === "long" ? "min-w-[220px] whitespace-normal" : "max-w-[170px] truncate");
  return (
    <>
      <div className="overflow-x-auto rounded-md border border-gray-200">
        <table className="w-full whitespace-nowrap text-[12px]">
          <thead className="bg-gray-100 text-gray-700">
            <tr>{columns.map(([key, label, type]) => <th key={key} className={`px-2 py-1.5 font-medium ${right(type)}`}>{label}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} className="border-t border-gray-100 align-top">
                {columns.map(([key, , type]) => (
                  <td key={key} title={type === "text" ? row[key] ?? "" : undefined} className={`px-2 py-1.5 ${right(type)} ${width(type)}`}>
                    <Cell type={type} column={key} row={row} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {totalRows > rows.length && (
        <p className="text-[11.5px] text-gray-500">Showing {rows.length} of {totalRows}.{hasTotal && " The figures above are for all of them."}</p>
      )}
    </>
  );
}

function Answer({ answer }) {
  if (answer.message) return <p className="text-[12.5px] text-gray-700">{answer.message}</p>;
  const { title, filters, notes, summary, cards = [], findings = [], columns, rows, totalRows, more = [] } = answer;
  return (
    <div className="space-y-2">
      <div className="rounded-md border border-[#b9cbdc] bg-[#f0f6ff] px-3 py-2">
        <p className="text-[12px] font-semibold text-[#144664]">{title}</p>
        {summary && (
          <>
            <p className="text-[18px] font-semibold tabular-nums text-gray-900">{money(summary.amount)}</p>
            <p className="text-[11.5px] text-gray-600">
              {summary.count} {summary.count === 1 ? "record" : "records"}
              {summary.gst !== undefined && <> · Basic {fmtAmt(summary.basic)} · GST {fmtAmt(summary.gst)}</>}
            </p>
          </>
        )}
        {cards.length > 0 && (
          <dl className="mt-1 flex flex-wrap gap-x-5 gap-y-1.5">
            {cards.map(([label, value]) => (
              <div key={label}>
                <dt className="text-[11.5px] text-gray-600">{label}</dt>
                <dd className={`text-[15px] font-semibold tabular-nums ${value < 0 ? "text-red-700" : "text-gray-900"}`}>{money(value)}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      {findings.length > 0 && (
        <ul className="list-disc space-y-0.5 pl-4 text-[12.5px] text-gray-800">
          {findings.map((f) => <li key={f}>{f}</li>)}
        </ul>
      )}

      {/* how the question was understood: lets the user see a wrong reading at once */}
      <div className="flex flex-wrap gap-1">
        {filters.map(([label, value]) => (
          <span key={label} className="rounded border border-gray-300 bg-white px-1.5 py-0.5 text-[11px] text-gray-700">
            {label}: <b className="font-medium">{value}</b>
          </span>
        ))}
      </div>
      {notes.map((n) => <p key={n} className="text-[11.5px] text-amber-700">{n}</p>)}

      <Table columns={columns} rows={rows} totalRows={totalRows} hasTotal />
      {more.map((t) => (
        <section key={t.title} className="space-y-2 pt-2">
          <h3 className="text-[12.5px] font-semibold text-[#144664]">{t.title}</h3>
          <Table {...t} />
        </section>
      ))}
    </div>
  );
}

/** Ask a finance question in plain words; the answer comes from the ERP database (POST /ai/finance/ask). */
export default function FinanceAsk({ autoFocus = false }) {
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState("");
  const [answer, setAnswer] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const input = useRef(null);

  useEffect(() => {
    if (autoFocus) input.current?.focus();
  }, [autoFocus]);

  const ask = async (text) => {
    const q = text.trim();
    if (!q || loading) return;
    setQuestion(q);
    setAsked(q);
    setAnswer(null);
    setError("");
    setLoading(true);
    try {
      const r = await apiRequest({ url: API_ENDPOINTS.AI.FINANCE_ASK, method: "POST", data: { question: q } });
      if (r?.data) setAnswer(r.data);
    } catch (err) {
      setError(err?.message || "Could not get an answer");
    } finally {
      setLoading(false);
    }
  };

  // not a <form>: the box is also shown on pages that are one themselves
  return (
    <div className="space-y-3" data-enter="native" data-no-capitalize>
      <div className="flex items-center gap-2">
        <input
          ref={input}
          value={question}
          maxLength={300}
          aria-label="Your finance question"
          placeholder="e.g. ABC Traders purchase bills last month"
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
            e.preventDefault();
            e.stopPropagation();
            ask(question);
          }}
          className="h-9 min-w-0 flex-1 rounded-md border border-gray-300 bg-white px-3 text-[13px] outline-none focus:border-[#6d9dc5] focus:ring-2 focus:ring-[#6d9dc5]/30"
        />
        <button type="button" aria-label="Ask" disabled={loading || !question.trim()} onClick={() => ask(question)}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#144664] text-white hover:bg-[#0f3850] disabled:opacity-40">
          {loading ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
        </button>
      </div>

      <div aria-live="polite" className="space-y-2">
        {asked && <p className="text-[11.5px] text-gray-500">You asked: {asked}</p>}
        {loading && <p className="text-[12.5px] text-gray-600">Checking the records…</p>}
        {error && <p className="text-[12.5px] text-red-600">{error}</p>}
        {answer && <Answer answer={answer} />}
      </div>

      {!asked && (
        <div className="space-y-3">
          {EXAMPLES.map(([group, questions]) => (
            <div key={group} className="space-y-1">
              <p className="text-[11.5px] font-medium text-gray-500">{group}</p>
              {questions.map((x) => (
                <button key={x} type="button" onClick={() => ask(x)}
                  className="block w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-left text-[12.5px] text-gray-700 hover:border-[#6d9dc5] hover:bg-[#f0f6ff]">
                  {x}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
