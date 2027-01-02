"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { API_ENDPOINTS } from "@/config/api.config";
import { apiRequest } from "@/lib/apiClient";

const NONE = [];

/**
 * Parties linked to the selected project in the ledger master (Linked Projects), for a select.
 *   type     "debtor" | "creditor"
 *   current  { id, name } of the party on the document: it stays readable when it is not
 *            linked (an old note, or the party of a picked bill)
 */
export default function useProjectParties(type, projectCode, current) {
  const [loaded, setLoaded] = useState(null);          // { key, list }
  const key = projectCode ? `${type}|${projectCode}` : "";

  useEffect(() => {
    if (!key) return undefined;
    let live = true;
    const [t, code] = key.split("|");
    apiRequest({
      url: `${API_ENDPOINTS.RESOURCE.MANPOWER.VENDOR_DROPDOWN}?type=${t}&projectCode=${encodeURIComponent(code)}`,
      method: "GET",
    })
      .then((r) => {
        if (live) setLoaded({ key, list: (r.data || []).map((v) => ({ id: v.id, code: v.ledgerCode || "", name: v.ledgerName || "", gstin: v.gstin || "" })) });
      })
      .catch((err) => {
        if (!live) return;
        setLoaded({ key, list: NONE });
        toast.error(err?.message || "Failed to load the parties of this project");
      });
    return () => { live = false; };
  }, [key]);

  const ready = !key || loaded?.key === key;
  const list = key && ready ? loaded.list : NONE;
  const options = useMemo(
    () => (!current.id || list.some((p) => p.id === current.id) ? list : [...list, { id: current.id, name: current.name || "", gstin: "" }]),
    [list, current.id, current.name],
  );
  return { options, loading: !ready, none: ready && !list.length };
}
