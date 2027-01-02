"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/apiClient";

const NONE = [];

/** GET a list. url "" loads nothing; the rows always belong to the url asked last. */
export default function useList(url, failed = "Failed to load") {
  const [got, setGot] = useState(null);          // { url, rows }
  useEffect(() => {
    if (!url) return undefined;
    let live = true;
    apiRequest({ url, method: "GET" })
      .then((r) => { if (live) setGot({ url, rows: Array.isArray(r.data) ? r.data : NONE }); })
      .catch((err) => {
        if (!live) return;
        setGot({ url, rows: NONE });
        toast.error(err?.message || failed);
      });
    return () => { live = false; };
  }, [url, failed]);
  const ready = !url || got?.url === url;
  return { rows: url && ready ? got.rows : NONE, loading: !ready };
}
