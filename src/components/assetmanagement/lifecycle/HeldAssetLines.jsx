"use client";

// Asset lines picked from what this project physically HOLDS in one bucket
// (Asset Register positions, not the stock ledger) — used by Custody issue
// (Available, own + borrowed) and Disposal (Available / Damaged, own only).
//   by-quantity codes → batch (or "oldest first") + qty
//   tagged-unit codes → tick the tags (qty = number of tags)
// The server checks again on save and, under lock, when quantity moves.

import QtyInput from "@/components/common/QtyInput";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import SearchableSelect from "@/components/common/SearchableSelect";
import { apiRequest } from "@/lib/apiClient";
import { AM, BUCKET_LABEL, TRACKING_LABEL, inputCls, qty, tdCls, thCls } from "@/lib/assetMgmt";

export const blankHeldLine = (bucket = "AVAILABLE") => ({
  key: Math.random().toString(36).slice(2), assetCode: "", trackingMode: "", batchId: "", unitIds: [],
  qty: "", fromBucket: bucket, remarks: "",
});

const heldKey = (code, bucket) => `${code}|${bucket}`;

/** "" when fine, else what is wrong with the line. */
export const heldLineProblem = (l, held) => {
  if (!l.assetCode) return "pick the Asset Code";
  const h = held[heldKey(l.assetCode, l.fromBucket)];
  if ((h?.trackingMode || l.trackingMode) === "INDIVIDUAL") return l.unitIds.length ? "" : "tick the units";
  const q = Number(l.qty) || 0;
  if (q <= 0) return "quantity";
  if (h) {
    const free = l.batchId ? h.batches.find((b) => String(b.batchId) === String(l.batchId))?.free ?? 0 : h.totalFree;
    if (q > free) return `only ${qty(free)} here`;
  }
  return "";
};

export const heldLinePayload = (l) => ({
  assetCode: l.assetCode, batchId: l.batchId ? Number(l.batchId) : undefined, fromBucket: l.fromBucket,
  ...(l.unitIds.length ? { unitIds: l.unitIds } : { qty: Number(l.qty) }), remarks: l.remarks || undefined,
});

export default function HeldAssetLines({ projectCode, lines, onChange, buckets = ["AVAILABLE"], ownOnly = false,
  qtyLabel = "Qty", showRemarks = false, single = false }) {
  const [codes, setCodes] = useState({});   // bucket → [{assetCode, assetName, trackingMode, qty}]
  const [held, setHeld] = useState({});     // code|bucket → detail

  useEffect(() => {
    if (!projectCode) return;
    buckets.forEach((b) =>
      apiRequest({ url: `${AM.HELD}?projectCode=${projectCode}&bucket=${b}${ownOnly ? "&ownOnly=1" : ""}` })
        .then((r) => setCodes((m) => ({
          ...m, [b]: (r.data || []).map((x) => ({ ...x, label: `${x.assetCode} · ${x.assetName || ""} (${qty(x.qty)})` })),
        })))
        .catch((e) => toast.error(e.message || "Could not read the Asset Register")),
    );
  }, [projectCode, ownOnly, buckets.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchHeld = async (code, bucket) => {
    if (!code || held[heldKey(code, bucket)]) return;
    try {
      const r = await apiRequest({
        url: `${AM.HELD}?projectCode=${projectCode}&bucket=${bucket}&assetCode=${encodeURIComponent(code)}${ownOnly ? "&ownOnly=1" : ""}`,
      });
      setHeld((m) => ({ ...m, [heldKey(code, bucket)]: r.data }));
    } catch (e) {
      toast.error(e.message || "Could not read the Asset Register");
    }
  };

  // detail for lines already on the form (editing a draft)
  useEffect(() => {
    if (!projectCode) return;
    lines.filter((l) => l.assetCode).forEach((l) => fetchHeld(l.assetCode, l.fromBucket));
  }, [projectCode, lines.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (i, patch) => onChange(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const pick = (i, code) => {
    const b = lines[i].fromBucket;
    const c = (codes[b] || []).find((x) => x.assetCode === code);
    set(i, { assetCode: code || "", trackingMode: c?.trackingMode || "BATCH", batchId: "", unitIds: [], qty: "" });
    fetchHeld(code, b);
  };
  const setBucket = (i, b) => set(i, { fromBucket: b, assetCode: "", batchId: "", unitIds: [], qty: "" });
  const toggle = (i, id) => {
    const l = lines[i];
    const unitIds = l.unitIds.includes(id) ? l.unitIds.filter((x) => x !== id) : single ? [id] : [...l.unitIds, id];
    set(i, { unitIds, qty: unitIds.length });
  };
  const takenElsewhere = (i) => new Set(lines.flatMap((l, j) => (j === i ? [] : l.unitIds)));

  return (
    <div className="overflow-auto rounded border border-gray-200 bg-white">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className={`${thCls} w-[36px]`}>#</th>
            {buckets.length > 1 && <th className={`${thCls} w-[130px] min-w-[130px]`}>From</th>}
            <th className={`${thCls} min-w-[240px]`}>Asset Code</th>
            <th className={`${thCls} min-w-[180px]`}>Batch</th>
            <th className={`${thCls} min-w-[220px]`}>Units (tags)</th>
            <th className={`${thCls} w-[80px] text-right`}>Here</th>
            <th className={`${thCls} w-[100px] text-right`}>{qtyLabel}</th>
            {showRemarks && <th className={`${thCls} min-w-[160px]`}>Remarks</th>}
            {!single && <th className={`${thCls} w-[36px]`} />}
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => {
            const h = held[heldKey(l.assetCode, l.fromBucket)];
            const individual = (h?.trackingMode || l.trackingMode) === "INDIVIDUAL";
            const batches = h?.batches || [];
            const chosen = batches.find((b) => String(b.batchId) === String(l.batchId));
            const free = chosen ? chosen.free : h?.totalFree;
            const taken = takenElsewhere(i);
            const tags = (chosen ? [chosen] : batches).flatMap((b) => b.units).filter((u) => !taken.has(u.id));
            const problem = l.assetCode ? heldLineProblem(l, held) : "";
            return (
              <tr key={l.key} className="align-top">
                <td className={`${tdCls} text-gray-500`}>{i + 1}</td>
                {buckets.length > 1 && (
                  <td className={tdCls}>
                    <select className={inputCls} value={l.fromBucket} aria-label="From bucket"
                      onChange={(e) => setBucket(i, e.target.value)}>
                      {buckets.map((b) => <option key={b} value={b}>{BUCKET_LABEL[b]}</option>)}
                    </select>
                  </td>
                )}
                <td className={tdCls}>
                  <SearchableSelect options={codes[l.fromBucket] || []} value={l.assetCode} onChange={(v) => pick(i, v)}
                    placeholder="Select Asset Code…" labelKey="label" valueKey="assetCode"
                    searchKeys={["assetCode", "assetName"]} />
                  {l.assetCode && (
                    <div className="mt-0.5 text-[11px] text-gray-500">{TRACKING_LABEL[individual ? "INDIVIDUAL" : "BATCH"]}</div>
                  )}
                  {problem && <div className="mt-0.5 text-[11px] text-red-600">{problem}</div>}
                </td>
                <td className={tdCls}>
                  <select className={inputCls} value={l.batchId} disabled={!l.assetCode} aria-label="Batch"
                    onChange={(e) => set(i, { batchId: e.target.value, unitIds: [] })}>
                    <option value="">{individual ? "Any batch" : "Oldest first"}</option>
                    {batches.map((b) => (
                      <option key={b.batchId} value={b.batchId}>
                        {b.batchNo} · {qty(b.free)}{b.owners.some((o) => o !== projectCode) ? ` · of ${b.owners.join(", ")}` : ""}
                      </option>
                    ))}
                  </select>
                </td>
                <td className={tdCls}>
                  {individual ? (
                    tags.length ? (
                      <div className="flex max-h-[110px] flex-col gap-0.5 overflow-auto">
                        {tags.map((u) => (
                          <label key={u.id} className="flex items-center gap-1.5 whitespace-nowrap text-[12px]">
                            <input type="checkbox" style={{ width: 14, height: 14, minWidth: 14 }}
                              checked={l.unitIds.includes(u.id)} onChange={() => toggle(i, u.id)} />
                            <span className="font-medium">{u.unitTag}</span>
                            <span className="text-gray-500">{u.serialNo}</span>
                            {u.owner !== projectCode && <span className="text-indigo-600">({u.owner})</span>}
                          </label>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[12px] text-gray-500">{l.assetCode ? "No tagged units here" : "—"}</span>
                    )
                  ) : (
                    <span className="text-[12px] text-gray-400">—</span>
                  )}
                </td>
                <td className={`${tdCls} text-right`}>{l.assetCode ? qty(free ?? 0) : ""}</td>
                <td className={tdCls}>
                  <QtyInput min="0" className={`${inputCls} text-right`} aria-label={qtyLabel}
                    disabled={individual} value={individual ? l.unitIds.length || "" : l.qty}
                    onChange={(e) => set(i, { qty: e.target.value })} />
                </td>
                {showRemarks && (
                  <td className={tdCls}>
                    <input className={inputCls} value={l.remarks} maxLength={500} aria-label="Line remarks"
                      onChange={(e) => set(i, { remarks: e.target.value })} />
                  </td>
                )}
                {!single && (
                  <td className={tdCls}>
                    <button type="button" className="text-red-500 hover:text-red-700" aria-label="Remove line"
                      onClick={() => onChange(lines.filter((_, j) => j !== i))}>✕</button>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      {!single && (
        <div className="border-t px-3 py-2">
          <button data-shortcut="add-row" type="button" className="text-[13px] font-semibold text-blue-700 hover:underline"
            onClick={() => onChange([...lines, blankHeldLine(buckets[0])])}>+ Add line</button>
        </div>
      )}
    </div>
  );
}
