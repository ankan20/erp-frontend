"use client";

// Building blocks for the Employee Management pages, in the same look as the
// rest of the ERP (Indent, Receipt …): blue label boxes beside inputs, green
// section strips, grey table headers, teal / amber / orange buttons.

import { shortcutForLabel } from "@/lib/shortcuts";
import { useEffect } from "react";
import { Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/apiClient";
import { getInputClass } from "@/lib/formStyles";
import { EdoxMark } from "@/components/common/EdoxLoader";

// ─── formatting ──────────────────────────────────────────────────
export const fmtDate = (d) => {
  if (!d) return "-";
  const dt = new Date(String(d).length === 10 ? `${d}T00:00:00` : d);
  if (isNaN(dt.getTime())) return d;
  return dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};
export const fmtDateTime = (d) => {
  if (!d) return "-";
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return d;
  return dt.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};
export const fmtMoney = (v) => {
  if (v === null || v === undefined || v === "") return "-";
  const n = Number(v);
  if (isNaN(n)) return v;
  return `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: n % 1 ? 2 : 0 })}`;
};
export const today = () => {
  const d = new Date();
  const pad = (x) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const daysBetween = (a, b) => {
  if (!a || !b) return null;
  return Math.round((new Date(b) - new Date(a)) / 86400000);
};

// API call that shows the server's message on failure and returns null.
export async function hrCall(opts, { success } = {}) {
  try {
    const r = await apiRequest(opts);
    if (success) toast.success(typeof success === "string" ? success : r?.message || "Saved");
    return r ?? {};
  } catch (err) {
    toast.error(err?.message || "Request failed");
    return null;
  }
}

// ─── layout ──────────────────────────────────────────────────────
export function PageLoader() {
  return (
    <div className="flex justify-center items-center h-[300px]">
      <EdoxMark size={32} />
    </div>
  );
}

export function Section({ title, right, children, className = "", bodyClass = "p-2" }) {
  return (
    <div className={`border border-[#b5b5b5] bg-white ${className}`}>
      <div className="bg-[#e8f0df] px-2 py-1 border-b border-[#b5b5b5] flex items-center gap-2 min-h-[30px]">
        <span className="font-bold text-[14px] uppercase tracking-wide">{title}</span>
        {right && <div className="ml-auto flex items-center gap-2">{right}</div>}
      </div>
      <div className={bodyClass}>{children}</div>
    </div>
  );
}

// Label box + control, like the Indent form.
export const LABEL =
  "w-[150px] shrink-0 px-3 min-h-[30px] flex items-center flex items-center justify-start gap-0.5 text-[#1c3a5e] border-b border-[#c2cdd4] after:content-[':'] after:ml-auto after:pl-1 after:shrink-0 text-[13px] leading-tight";

export function Field({ label, required, children, hint, labelWidth }) {
  return (
    <div>
      <div className="flex items-stretch">
        <div className={LABEL} style={labelWidth ? { width: labelWidth } : undefined}>
          {label}
          {required && <span className="text-red-600 ml-0.5">*</span>}
        </div>
        <div className="flex-1 min-w-0 flex items-center">{children}</div>
      </div>
      {hint && <div className="text-[11px] text-gray-500 pl-[152px] pt-0.5">{hint}</div>}
    </div>
  );
}

const inputCls = (err, disabled, extra = "") =>
  `${getInputClass(!!err, !!disabled)} w-full px-2 outline-none ${extra}`;

export function TextInput({ value, onChange, disabled, error, type = "text", placeholder, ...rest }) {
  return (
    <input
      type={type}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      placeholder={placeholder}
      className={inputCls(error, disabled)}
      {...rest}
    />
  );
}

export function SelectInput({ value, onChange, options, disabled, error, placeholder = "Select" }) {
  return (
    <select
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      className={inputCls(error, disabled, "bg-white")}
    >
      <option value="">{placeholder}</option>
      {options.map((o) => {
        const v = typeof o === "object" ? o.value : o;
        const l = typeof o === "object" ? o.label : o;
        return <option key={v} value={v}>{l}</option>;
      })}
    </select>
  );
}

export function TextArea({ value, onChange, disabled, rows = 2, placeholder }) {
  return (
    <textarea
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      rows={rows}
      placeholder={placeholder}
      className={`w-full text-sm rounded-sm border px-2 py-1 outline-none ${
        disabled ? "border-[#7fa37f] bg-[#edf8ed] text-gray-600" : "border-[#8f8f8f] bg-white"
      }`}
    />
  );
}

// Read-only value in the same box shape as an input.
export function ReadValue({ children }) {
  return (
    <div className="w-full min-h-[30px] px-2 flex items-center text-sm rounded-sm border border-[#7fa37f] bg-[#edf8ed]">
      {children === null || children === undefined || children === "" ? "-" : children}
    </div>
  );
}

// ─── buttons ─────────────────────────────────────────────────────
const BTN = {
  primary: "bg-[#7fc3d4] border-[#4d8ea3] hover:bg-[#6bb3c6]",
  draft: "bg-[#f4d47c] border-[#b38f2a] hover:brightness-95",
  submit: "bg-[#f4b183] border-[#d97a2b] hover:bg-[#eea36e]",
  approve: "bg-[#a9d18e] border-[#6a9a4b] hover:brightness-95",
  danger: "bg-[#f2b8b5] border-[#c0504d] hover:brightness-95",
  plain: "bg-white border-[#8f8f8f] hover:bg-gray-50",
};

export function Btn({ kind = "primary", size = "md", loading, disabled, children, className = "", ...rest }) {
  // Save / Submit / Edit get their keyboard shortcut (and hover tip) from the label
  const sc = rest["data-shortcut"] ?? shortcutForLabel(children);
  const sz = size === "sm" ? "h-6 px-2 text-[12px]" : "h-[30px] px-4 text-[13px] min-w-[90px]";
  return (
    <button
      type="button"
      disabled={disabled || loading}
      className={`${sz} rounded-sm border text-black inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer ${BTN[kind]} ${className}`}
      {...rest}
      data-shortcut={sc}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </button>
  );
}

// ─── tabs (same chip look as the search labels) ──────────────────
export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="step-tabs flex-wrap mb-3" role="tablist">
      {tabs.map((t) => {
        const active = t.value === value;
        return (
          <button
            key={t.value}
            type="button"
            onClick={() => onChange(t.value)}
            role="tab" aria-selected={active} className="step-tab"
          >
            {t.label}
            {t.count !== undefined && t.count !== null && (
              <span className="ml-1.5 text-[11px] text-gray-700">({t.count})</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ─── figures strip: one bordered row of label / value cells ──────
export function FigureStrip({ items }) {
  return (
    <div className="flex flex-wrap border border-[#b5b5b5] bg-white mb-3">
      {items.map((it, i) => (
        <button
          key={it.label}
          type="button"
          onClick={it.onClick}
          disabled={!it.onClick}
          className={`flex-1 min-w-[130px] px-3 py-1.5 text-left ${i ? "border-l border-[#b5b5b5]" : ""} ${
            it.active ? "bg-[#e3f2f7]" : ""
          } ${it.onClick ? "hover:bg-[#f2f8fb] cursor-pointer" : "cursor-default"}`}
        >
          <div className="text-[11px] text-gray-600 uppercase tracking-wide">{it.label}</div>
          <div className={`text-[18px] font-semibold leading-tight ${it.tone || "text-gray-900"}`}>{it.value}</div>
          {it.sub && <div className="text-[11px] text-gray-500">{it.sub}</div>}
        </button>
      ))}
    </div>
  );
}

// ─── status pill (same shape as the DataTable badge) ─────────────
const PILL = {
  draft: "bg-gray-100 text-gray-700",
  issued: "bg-blue-100 text-blue-700",
  submitted: "bg-blue-100 text-blue-700",
  accepted: "bg-green-100 text-green-700",
  approved: "bg-green-100 text-green-700",
  paid: "bg-emerald-100 text-emerald-700",
  completed: "bg-green-100 text-green-700",
  done: "bg-green-100 text-green-700",
  cleared: "bg-green-100 text-green-700",
  active: "bg-emerald-100 text-emerald-700",
  declined: "bg-red-100 text-red-600",
  cancelled: "bg-red-100 text-red-600",
  inactive: "bg-red-100 text-red-600",
  overdue: "bg-red-100 text-red-600",
  "on notice": "bg-amber-100 text-amber-700",
  "in progress": "bg-amber-100 text-amber-700",
  pending: "bg-amber-100 text-amber-700",
  "not started": "bg-gray-100 text-gray-700",
  na: "bg-gray-100 text-gray-500",
  open: "bg-green-100 text-green-700",
  scheduled: "bg-amber-100 text-amber-700",
  "on hold": "bg-amber-100 text-amber-700",
  closed: "bg-gray-100 text-gray-700",
  "with employee": "bg-amber-100 text-amber-700",
  "manager review": "bg-blue-100 text-blue-700",
  "hr review": "bg-blue-100 text-blue-700",
  published: "bg-green-100 text-green-700",
  withdrawn: "bg-red-100 text-red-600",
  "no show": "bg-red-100 text-red-600",
};
export function Pill({ value, label }) {
  if (!value) return <span className="text-gray-400">-</span>;
  const cls = PILL[String(value).toLowerCase()] || "bg-gray-100 text-gray-700";
  return (
    <span className={`inline-block text-[11px] px-2 py-0.5 rounded-full font-medium whitespace-nowrap ${cls}`}>
      {label || value}
    </span>
  );
}

// ─── simple bordered table for inside sections ───────────────────
export function GridTable({ columns, rows, empty = "No records", rowKey = "id", onRowClick, footer }) {
  return (
    <div className="overflow-auto">
      <table className="w-full border-collapse text-sm">
        <thead className="bg-[#d9d9d9]">
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                className={`border border-[#b5b5b5] px-2 py-1 text-[13px] font-semibold ${c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : "text-left"}`}
                style={c.width ? { width: c.width } : undefined}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={columns.length} className="border border-[#b5b5b5] px-2 py-4 text-center text-gray-500 text-[13px]">
                {empty}
              </td>
            </tr>
          )}
          {rows.map((r, i) => (
            <tr
              key={r[rowKey] ?? i}
              onClick={onRowClick ? () => onRowClick(r) : undefined}
              className={`${onRowClick ? "cursor-pointer hover:bg-[#f2f8fb]" : ""} ${r._rowClass || ""}`}
            >
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={`border border-[#b5b5b5] px-2 py-1 align-middle ${c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : ""}`}
                >
                  {c.render ? c.render(r, i) : r[c.key] ?? "-"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {footer}
      </table>
    </div>
  );
}

// ─── dialog (works with the app's Ctrl+Enter / Esc shortcuts) ────
// keepOpen: only the buttons close it, not Esc or a click outside (long forms)
export function HrDialog({ open, title, onClose, children, footer, width = 520, keepOpen = false }) {
  useEffect(() => {
    if (!open || keepOpen) return;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, keepOpen]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] bg-black/30 flex items-center justify-center p-4" onMouseDown={keepOpen ? undefined : onClose}>
      <div
        role="dialog"
        data-state="open"
        aria-modal="true"
        className="bg-white border border-[#6f7f8f] rounded-sm shadow-lg w-full max-h-[90vh] flex flex-col"
        style={{ maxWidth: width }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="bg-[#d6e6f2] border-b border-[#6f7f8f] px-3 py-1.5 flex items-center">
          <span className="font-semibold text-[14px]">{title}</span>
          <button type="button" onClick={onClose} className="ml-auto p-0.5 hover:bg-white/60 rounded-sm" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-3 overflow-auto space-y-2">{children}</div>
        {footer && <div className="border-t border-[#b5b5b5] px-3 py-2 flex justify-end gap-2 bg-[#f7f7f7]">{footer}</div>}
      </div>
    </div>
  );
}

// Note line under a heading: e.g. "Rejected at Screening — reason …"
export function Notice({ tone = "info", children }) {
  const cls = {
    info: "border-[#6d9dc5] bg-[#eef5fb]",
    warn: "border-[#d9a441] bg-[#fdf6e3]",
    error: "border-[#c0504d] bg-[#fbeaea]",
    ok: "border-[#6a9a4b] bg-[#eef6e9]",
  }[tone];
  return <div className={`border-l-4 ${cls} px-3 py-1.5 text-[13px]`}>{children}</div>;
}

// Step line for a document flow: Draft → Issued → Accepted
export function Steps({ steps, current, failed }) {
  const idx = steps.indexOf(current);
  return (
    <div className="flex items-center flex-wrap gap-0 text-[12px]">
      {steps.map((s, i) => {
        const done = idx >= 0 && i < idx;
        const now = i === idx;
        return (
          <div key={s} className="flex items-center">
            <span
              className={`px-2.5 h-6 flex items-center border rounded-sm ${
                now
                  ? failed ? "bg-[#f2b8b5] border-[#c0504d] font-semibold" : "bg-[#7fc3d4] border-[#4d8ea3] font-semibold"
                  : done ? "bg-[#e8f0df] border-[#a9c18e]" : "bg-white border-[#c8c8c8] text-gray-500"
              }`}
            >
              {s}
            </span>
            {i < steps.length - 1 && <span className="w-4 h-px bg-[#8f8f8f]" />}
          </div>
        );
      })}
    </div>
  );
}
