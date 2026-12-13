"use client";

// Tag Units — tagged-unit Asset Codes arrive as untagged units (from a GRN or
// an opening registration). Pick a batch, paste serial numbers (one per line,
// optional ", make, model"), and each unit gets the next tag (PREFIX-0001…).

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { getPageActions } from "@/components/common/PageActionButtons";
import { getPageAccess } from "@/helper/getPageAccess";
import { apiRequest } from "@/lib/apiClient";
import { AM, AM_PATHS, Btn, inputCls, parseSerialPaste, sourceHref, tdCls, thCls, useProjectCode } from "@/lib/assetMgmt";

function TagUnits() {
  const router = useRouter();
  const params = useSearchParams();
  const access = getPageAccess({ pageCode: "am_tag_units", pageType: "LIST" });
  const canTag = access.canEdit || access.canAdd;
  const projectCode = useProjectCode();
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [batchId, setBatchId] = useState(params.get("batchId") || "");
  const [paste, setPaste] = useState("");
  const [location, setLocation] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState([]);

  const load = () => {
    if (!projectCode) return;
    setLoading(true);
    apiRequest({ url: `${AM.BATCHES}?projectCode=${projectCode}` })
      .then((r) => {
        const rows = (r.data || []).filter((b) => b.trackingMode === "INDIVIDUAL" && b.untagged > 0);
        const only = params.get("assetCode");
        setBatches(only ? rows.filter((b) => b.assetCode === only) : rows);
      })
      .catch((e) => toast.error(e.message || "Failed to load batches"))
      .finally(() => setLoading(false));
  };
  useEffect(() => { if (access.allowed) load(); }, [projectCode]); // eslint-disable-line react-hooks/exhaustive-deps

  const batch = useMemo(() => batches.find((b) => String(b.id) === String(batchId)), [batches, batchId]);
  const items = useMemo(() => parseSerialPaste(paste), [paste]);
  const dupes = useMemo(() => {
    const seen = new Set(), d = new Set();
    items.forEach(({ serialNo }) => {
      const k = serialNo.toLowerCase();
      if (k && seen.has(k)) d.add(serialNo);
      seen.add(k);
    });
    return [...d];
  }, [items]);

  if (!access.allowed) return <PageNotAvailable />;

  const submit = async (withoutSerials = 0) => {
    if (!batch) return toast.error("Pick a batch");
    const units = withoutSerials
      ? Array.from({ length: withoutSerials }, () => ({ location }))
      : items.map((i) => ({ ...i, location }));
    if (!units.length) return toast.error("Paste at least one serial number");
    if (units.length > batch.untagged) return toast.error(`Only ${batch.untagged} untagged unit(s) in ${batch.batchNo}`);
    if (dupes.length && !withoutSerials) return toast.error(`Repeated serial: ${dupes.slice(0, 3).join(", ")}`);
    setBusy(true);
    try {
      const r = await apiRequest({ url: AM.TAG_UNITS(batch.id), method: "POST", data: { units } });
      toast.success(r.message || "Tagged");
      setDone((d) => [...(r.data || []).map((u) => ({ ...u, batchNo: batch.batchNo, assetName: batch.assetName })), ...d]);
      setPaste("");
      load();
    } catch (e) {
      toast.error(e.message || "Tagging failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <HeaderWrapper header={<PageHeader actions={getPageActions({ router })} />}>
      <div className="grid gap-3 p-3 lg:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-2">
          <div className="text-[12px] font-semibold uppercase text-gray-500">Batches with untagged units · {projectCode}</div>
          {loading ? (
            <div className="flex h-[200px] items-center justify-center"><EdoxMark size={28} /></div>
          ) : (
            <div className="max-h-[65vh] overflow-auto rounded border border-gray-200 bg-white">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className={thCls}>Batch</th><th className={thCls}>Asset</th><th className={thCls}>From</th>
                    <th className={thCls}>Received</th><th className={`${thCls} text-right`}>Untagged</th>
                  </tr>
                </thead>
                <tbody>
                  {batches.map((b) => {
                    const href = sourceHref(b);
                    return (
                      <tr key={b.id} onClick={() => setBatchId(String(b.id))}
                        className={`cursor-pointer ${String(b.id) === String(batchId) ? "bg-blue-100" : "hover:bg-blue-50"}`}>
                        <td className={`${tdCls} whitespace-nowrap font-semibold`}>{b.batchNo}</td>
                        <td className={tdCls}>
                          <div>{b.assetDisplayCode} · {b.assetName}</div>
                          {b.serialRequired && <div className="text-[11px] text-amber-700">serial required</div>}
                        </td>
                        <td className={`${tdCls} whitespace-nowrap`} onClick={(e) => e.stopPropagation()}>
                          {b.sourceLabel} {href ? <Link className="text-blue-700 hover:underline" href={href}>{b.sourceNo}</Link> : b.sourceNo}
                        </td>
                        <td className={`${tdCls} whitespace-nowrap`}>{b.receiptDate}</td>
                        <td className={`${tdCls} text-right font-semibold tabular-nums`}>{b.untagged}</td>
                      </tr>
                    );
                  })}
                  {!batches.length && (
                    <tr><td colSpan={5} className="p-6 text-center text-[13px] text-gray-500">Every unit in this project is tagged.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="space-y-2 rounded border border-gray-200 bg-white p-3">
          {!batch ? (
            <div className="p-6 text-center text-[13px] text-gray-500">Pick a batch on the left.</div>
          ) : (
            <>
              <div>
                <div className="text-[11px] font-semibold uppercase text-gray-500">Tagging</div>
                <div className="text-[14px] font-semibold">{batch.batchNo} · {batch.assetName}</div>
                <div className="text-[12px] text-gray-500">{batch.untagged} untagged unit(s)</div>
              </div>
              <label className="block text-[11px] font-semibold uppercase text-gray-500">
                Serial numbers — one unit per line (optional: serial, make, model)
              </label>
              <textarea
                className={`${inputCls} h-[220px] py-1 font-mono text-[12px]`}
                value={paste}
                disabled={!canTag || busy}
                placeholder={"SN-48213\nSN-48214, Dell, Latitude 5440\n…"}
                onChange={(e) => setPaste(e.target.value)}
              />
              <div className="flex items-center justify-between text-[12px]">
                <span className={items.length > batch.untagged ? "font-semibold text-red-600" : "text-gray-600"}>
                  {items.length} line(s) · {batch.untagged} untagged
                </span>
                {dupes.length > 0 && <span className="text-red-600">Repeated: {dupes.slice(0, 3).join(", ")}</span>}
              </div>
              <label className="block text-[11px] font-semibold uppercase text-gray-500">Location (optional, all units)</label>
              <input className={inputCls} value={location} disabled={!canTag || busy} maxLength={200}
                onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Site store" />
              {canTag && (
                <div className="flex flex-wrap justify-end gap-2 pt-1">
                  {!batch.serialRequired && (
                    <Btn kind="ghost" disabled={busy} onClick={() => submit(batch.untagged)}>
                      Tag all {batch.untagged} without serials
                    </Btn>
                  )}
                  <Btn disabled={busy || !items.length} onClick={() => submit(0)}>Tag {items.length || ""} unit(s)</Btn>
                </div>
              )}
              {!canTag && <div className="text-[12px] text-gray-500">You can view, but tagging needs Tag Units edit permission.</div>}
            </>
          )}

          {done.length > 0 && (
            <div className="space-y-1 border-t pt-2">
              <div className="text-[11px] font-semibold uppercase text-gray-500">Tagged just now</div>
              <div className="max-h-[200px] overflow-auto text-[12px]">
                {done.map((u) => (
                  <div key={u.id} className="flex justify-between border-b border-gray-100 py-0.5">
                    <Link className="font-semibold text-blue-700 hover:underline" href={`${AM_PATHS.UNIT}/${u.id}`}>{u.unitTag}</Link>
                    <span className="text-gray-600">{u.serialNo || "—"}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </HeaderWrapper>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<div className="flex h-[300px] items-center justify-center"><EdoxMark size={32} /></div>}>
      <TagUnits />
    </Suspense>
  );
}
