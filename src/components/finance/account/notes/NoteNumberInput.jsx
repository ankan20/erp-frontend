"use client";

import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";

const digits = (v) => String(v || "").replace(/[^0-9]/g, "").slice(0, 6);

/**
 * Number of a debit / credit note: the fixed part (CN/SIRO/) and the number the user types.
 * While typing the server says whether the project already has that number.
 * `refresh` changes after a failed save, to ask again.
 */
export default function NoteNumberInput({ kind, projectCode, excludeId, value, onChange, hasError, refresh }) {
  const [info, setInfo] = useState(null);

  useEffect(() => {
    if (!projectCode) return undefined;
    let live = true;
    const wait = setTimeout(() => {
      const q = new URLSearchParams({ type: kind, projectCode, ...(value ? { number: value } : {}), ...(excludeId ? { excludeId } : {}) });
      apiRequest({ url: `${API_ENDPOINTS.FINANCE.INVOICES.NOTE_NUMBER}?${q}`, method: "GET" })
        .then((r) => { if (live) setInfo({ ...r.data, asked: value }); })
        .catch(() => { /* the save checks the number again */ });
    }, value ? 300 : 0);
    return () => { live = false; clearTimeout(wait); };
  }, [kind, projectCode, excludeId, value, refresh]);

  const error = (value && info?.asked === value && info.error) || "";
  const prefix = info?.prefix || `${kind === "purchase" ? "DB" : "CN"}/${projectCode}/`;
  return (
    <div className="flex-1 min-w-0">
      <div className={`flex items-stretch overflow-hidden rounded-sm border bg-white text-[13px] ${error || hasError ? "border-red-500" : "border-gray-300 focus-within:border-[#3b6ea5]"}`}>
        <span className="min-w-0 truncate border-r border-gray-200 bg-gray-100 px-2 py-[5px] text-gray-600" title={prefix}>{prefix}</span>
        <input value={value || ""} onChange={(e) => onChange(digits(e.target.value))} inputMode="numeric" autoComplete="off"
          onBlur={() => { if (value && value.length < 2) onChange(value.padStart(2, "0")); }}
          aria-label="Note number" aria-invalid={!!(error || hasError)} placeholder={info?.next || "01"}
          className="w-[90px] min-w-[70px] flex-1 bg-transparent px-2 py-[5px] outline-none" />
      </div>
      {error ? <p role="alert" className="mt-0.5 text-[11px] leading-snug text-red-600">{error}</p>
        : !value && info?.next ? (
          <button type="button" onClick={() => onChange(info.next)} className="mt-0.5 text-[11px] text-[#3b6ea5] hover:underline">Use next number {info.next}</button>
        ) : null}
    </div>
  );
}
