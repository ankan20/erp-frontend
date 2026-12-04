"use client";

// Bank payout statuses (ICICI Corporate API) — colours shared by the panel and the list page.
export const PAYOUT_STYLE = {
  SENDING:                "bg-blue-100 text-blue-700",
  PENDING:                "bg-blue-100 text-blue-700",
  AWAITING_BANK_APPROVAL: "bg-amber-100 text-amber-700",
  UNKNOWN:                "bg-amber-100 text-amber-700",
  NOT_FOUND:              "bg-orange-100 text-orange-700",
  SENT:                   "bg-sky-100 text-sky-700",
  CREDITED:               "bg-green-100 text-green-700",
  FAILED:                 "bg-red-100 text-red-600",
  RETURNED:               "bg-red-100 text-red-600",
  UNCERTAIN:              "bg-orange-100 text-orange-700",
};

export const PAYOUT_STATUSES = Object.keys(PAYOUT_STYLE);

export function PayoutBadge({ status, label }) {
  if (!status) return <span className="text-gray-400">-</span>;
  return (
    <span className={`inline-block text-[11px] px-2 py-0.5 rounded-full font-medium whitespace-nowrap ${PAYOUT_STYLE[status] || "bg-gray-100 text-gray-600"}`}>
      {label || status.replace(/_/g, " ").toLowerCase()}
    </span>
  );
}

export const fmtTs = (ts) => {
  if (!ts) return "—";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
};
