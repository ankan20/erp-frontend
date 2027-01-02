"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/apiClient";

/** GET a report. While the next one loads the last stays on screen; one seen before on this page comes back at once. */
export default function useReport(url) {
  const [got, setGot] = useState(null);          // { url, data, failed }
  const [tries, setTries] = useState(0);
  const seen = useRef(new Map());
  useEffect(() => {
    if (!url) return undefined;
    let live = true;
    const ready = seen.current.get(url);
    Promise.resolve(ready || apiRequest({ url, method: "GET" }).then((r) => r.data))
      .then((data) => { seen.current.set(url, data); if (live) setGot({ url, data }); })
      .catch((err) => { if (live) { setGot({ url, data: null, failed: true }); toast.error(err?.message || "Failed to load the report"); } });
    return () => { live = false; };
  }, [url, tries]);
  return { data: got?.data || null, loading: !!url && got?.url !== url, failed: !!got?.failed && got.url === url, retry: () => { setGot(null); setTries((n) => n + 1); } };
}
