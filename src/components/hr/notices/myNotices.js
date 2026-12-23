"use client";

import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";

const N = API_ENDPOINTS.HR.NOTICES;
const CHANGED = "erp:notices-changed";
const RECHECK_MS = 5 * 60 * 1000;

/** Circulars / notices for the logged-in user. Quiet on failure: it must never get in the way of a page. */
export function useMyNotices({ unread = false, kind } = {}) {
  const [rows, setRows] = useState(null);

  const load = useCallback(() => apiRequest({ url: N.MINE, params: { ...(unread ? { unread: 1 } : {}), ...(kind ? { kind } : {}) } })
    .then((r) => setRows(r?.data || []))
    .catch(() => setRows((old) => old || [])), [unread, kind]);

  useEffect(() => {
    let last = Date.now();
    load();
    const onFocus = () => {
      if (Date.now() - last < RECHECK_MS) return;
      last = Date.now();
      load();
    };
    window.addEventListener("focus", onFocus);
    window.addEventListener(CHANGED, load);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener(CHANGED, load);
    };
  }, [load]);

  return rows;
}

export async function markNoticeRead(id) {
  try {
    await apiRequest({ url: `${N.BASE}/${id}/read`, method: "POST" });
  } catch { /* it simply shows again next time */ }
  window.dispatchEvent(new Event(CHANGED));
}
