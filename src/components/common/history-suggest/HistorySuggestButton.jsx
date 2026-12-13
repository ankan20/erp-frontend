"use client";

// Small clock icon placed next to an item / line field. Opens the history
// sheet for that row. Ctrl+Q presses the icon of the row the cursor is in
// (shortcut "suggest" in config/shortcuts.config.js).
//
//   <HistorySuggestButton
//     context="item_purchase"
//     params={{ itemCode, projectCode, vendorId, excludeId: orderId }}
//     current={rate} currentLabel="This order's rate"
//   />
//
// Nothing is fetched until the sheet is opened; results are cached per
// request for the session so re-opening is instant.

import { useCallback, useEffect, useRef, useState } from "react";
import { History } from "lucide-react";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import HistorySuggestSheet from "./HistorySuggestSheet";

const cache = new Map();
const CACHE_MS = 2 * 60 * 1000;

function clean(params) {
  const out = {};
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") out[k] = String(v);
  });
  return out;
}

export default function HistorySuggestButton({
  context,
  params,
  required = ["itemCode"],
  current,
  currentLabel,
  title = "History & suggestions (Ctrl+Q)",
  className = "",
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false); // stays mounted after first open so the close animation / focus return run
  const [scope, setScope] = useState("all");
  const [vendorOnly, setVendorOnly] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const reqId = useRef(0);
  const returnFocus = useRef(null); // the field the user was in — focus goes back there on close

  const base = clean(params);
  const ready = required.every((k) => base[k]);

  const load = useCallback(
    async (force = false) => {
      const query = clean({ ...params, scope, vendorOnly: vendorOnly ? 1 : undefined });
      const key = `${context}?${new URLSearchParams(query).toString()}`;
      const hit = cache.get(key);
      if (!force && hit && Date.now() - hit.at < CACHE_MS) {
        setData(hit.data);
        setError(null);
        return;
      }
      const id = ++reqId.current;
      setLoading(true);
      setError(null);
      try {
        const res = await apiRequest({ url: `${API_ENDPOINTS.SUGGESTIONS}/${context}`, params: query });
        if (id !== reqId.current) return;
        const payload = res?.data ?? res;
        cache.set(key, { at: Date.now(), data: payload });
        setData(payload);
      } catch (e) {
        if (id !== reqId.current) return;
        setError(e?.message || "Could not load history.");
      } finally {
        if (id === reqId.current) setLoading(false);
      }
    },
    // params is an object literal at the call site — compare by value
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [context, JSON.stringify(params), scope, vendorOnly],
  );

  useEffect(() => {
    if (open && ready) load();
  }, [open, ready, load]);

  return (
    <>
      <button
        type="button"
        data-shortcut="suggest"
        title={ready ? title : "Select the item first to see its history"}
        aria-label="Show history and suggestions"
        disabled={!ready}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          const active = document.activeElement;
          returnFocus.current = active && active !== document.body ? active : e.currentTarget;
          setMounted(true);
          setOpen(true);
        }}
        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-blue-600 transition hover:bg-blue-50 hover:text-blue-800 disabled:cursor-not-allowed disabled:text-gray-300 disabled:hover:bg-transparent ${className}`}
      >
        <History className="h-3.5 w-3.5" />
      </button>
      {mounted && (
        <HistorySuggestSheet
          open={open}
          onOpenChange={setOpen}
          data={data}
          loading={loading}
          error={error}
          onRetry={() => load(true)}
          current={current}
          currentLabel={currentLabel}
          scope={scope}
          onScope={setScope}
          vendorOnly={vendorOnly}
          onVendorOnly={setVendorOnly}
          canScope={!!base.projectCode}
          canVendorOnly={!!base.vendorId}
          onCloseAutoFocus={(e) => {
            const el = returnFocus.current;
            if (el && el.isConnected) {
              e.preventDefault();
              el.focus({ preventScroll: true });
            }
          }}
        />
      )}
    </>
  );
}
