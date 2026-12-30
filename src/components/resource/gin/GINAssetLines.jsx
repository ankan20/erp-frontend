"use client";

// Asset Code lines of an Inter-Project Loan GIN. Quantity comes from the Asset
// Register (own free stock of this project), not the stock ledger:
//   by-quantity codes → a batch (or "oldest first") + qty
//   tagged-unit codes → tick the tags to send (qty = number of tags)
// The server checks everything again at save and, under lock, at approval.

import QtyInput from "@/components/common/QtyInput";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import SearchableSelect from "@/components/common/SearchableSelect";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { AM, AM_PATHS, TRACKING_LABEL, TrackingInfo, inputCls, qty, tdCls, thCls } from "@/lib/assetMgmt";

export const blankAssetLine = () => ({
  key: Math.random().toString(36).slice(2),
  isAsset: true, assetCode: "", assetName: "", trackingMode: "", assetBatchId: "", unitIds: [], units: [],
  issueQty: "",
});

/** Problems of one line ("" = fine), given what the register says is free. */
export const assetLineProblem = (l, avail) => {
  if (!l.assetCode) return "";
  const individual = (avail?.trackingMode || l.trackingMode) === "INDIVIDUAL";
  if (individual) return l.unitIds?.length ? "" : "tick the units to send";
  const q = Number(l.issueQty) || 0;
  if (q <= 0) return "quantity";
  if (avail) {
    const free = l.assetBatchId
      ? avail.batches.find((b) => String(b.batchId) === String(l.assetBatchId))?.free ?? 0
      : avail.totalFree;
    if (q > free) return `only ${qty(free)} free`;
  }
  return "";
};

export default function GINAssetLines({ lines, onChange, disabled, projectCode, availMap, setAvailMap }) {
  const [assets, setAssets] = useState([]);

  useEffect(() => {
    if (disabled) return;
    apiRequest({ url: API_ENDPOINTS.MASTER.GET_ALL_ASSET })
      .then((r) =>
        setAssets(
          (r.data || [])
            .filter((a) => (a.status || "Active") === "Active")
            .map((a) => ({ ...a, label: `${a.assetDisplayCode || a.assetCode} · ${a.assetName}` })),
        ),
      )
      .catch(() => toast.error("Failed to load Asset Codes"));
  }, [disabled]);

  const fetchAvail = async (code) => {
    if (!code || !projectCode) return;
    try {
      const r = await apiRequest({ url: `${AM.AVAILABLE}?projectCode=${projectCode}&assetCode=${encodeURIComponent(code)}` });
      setAvailMap((m) => ({ ...m, [code]: r.data }));
    } catch (e) {
      toast.error(e.message || "Could not read the Asset Register");
    }
  };

  // free quantity for codes already on the form (edit of a draft)
  useEffect(() => {
    if (disabled) return;
    [...new Set(lines.map((l) => l.assetCode).filter(Boolean))]
      .filter((c) => !availMap[c])
      .forEach(fetchAvail);
  }, [disabled, lines.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const byCode = useMemo(() => Object.fromEntries(assets.map((a) => [a.assetCode, a])), [assets]);
  const set = (i, patch) => onChange(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const pickCode = (i, code) => {
    const a = byCode[code];
    set(i, { assetCode: code || "", assetName: a?.assetName || "", trackingMode: a?.trackingMode || "BATCH",
      assetBatchId: "", unitIds: [], units: [], issueQty: "" });
    if (code && !availMap[code]) fetchAvail(code);
  };

  const toggleUnit = (i, u) => {
    const l = lines[i];
    const has = l.unitIds.includes(u.id);
    const unitIds = has ? l.unitIds.filter((x) => x !== u.id) : [...l.unitIds, u.id];
    const units = has ? l.units.filter((x) => x.id !== u.id) : [...l.units, u];
    set(i, { unitIds, units, issueQty: unitIds.length });
  };

  const takenElsewhere = (i) => new Set(lines.flatMap((l, j) => (j === i ? [] : l.unitIds || [])));

  return (
    <div className="space-y-2">
      <div className="rounded border border-blue-100 bg-blue-50 px-3 py-2 text-[12px] text-blue-900">
        Lending Asset Codes from <b>{projectCode}</b>. Only this project&apos;s own free assets can be lent. On final
        approval they go <b>in transit</b> to the borrowing project, which confirms receipt under{" "}
        <Link className="font-semibold underline" href={AM_PATHS.RECEIPTS}>Asset Receipts</Link>.
      </div>
      <div className="overflow-auto rounded border border-gray-200 bg-white">
        <table className="erp-skin w-full border-collapse">
          <thead>
            <tr>
              <th className={`${thCls} w-[36px]`}>#</th>
              <th className={`${thCls} min-w-[260px]`}>Asset Code</th>
              <th className={`${thCls} min-w-[220px]`}>Batch</th>
              <th className={`${thCls} min-w-[240px]`}>Units (tags)</th>
              <th className={`${thCls} w-[90px] text-right`}>Free</th>
              <th className={`${thCls} w-[110px] text-right`}>Lend Qty</th>
              {!disabled && <th className={`${thCls} w-[40px]`} />}
            </tr>
          </thead>
          <tbody>
            {lines.length === 0 && (
              <tr><td colSpan={7} className={`${tdCls} py-4 text-center text-gray-500`}>No asset lines yet.</td></tr>
            )}
            {lines.map((l, i) => {
              const avail = availMap[l.assetCode];
              const individual = (avail?.trackingMode || l.trackingMode) === "INDIVIDUAL";
              const batches = avail?.batches || [];
              const chosen = batches.find((b) => String(b.batchId) === String(l.assetBatchId));
              const free = chosen ? chosen.free : avail?.totalFree;
              const taken = takenElsewhere(i);
              const tagOptions = (chosen ? [chosen] : batches).flatMap((b) =>
                b.units.map((u) => ({ ...u, batchNo: b.batchNo })),
              ).filter((u) => !taken.has(u.id));
              const problem = assetLineProblem(l, avail);
              return (
                <tr key={l.key || i} className="align-top">
                  <td className={`${tdCls} text-gray-500`}>{i + 1}</td>
                  <td className={tdCls}>
                    {disabled ? (
                      <div>
                        <div className="font-semibold">{l.assetCode}</div>
                        <div className="text-[12px] text-gray-600">{l.assetName}</div>
                      </div>
                    ) : (
                      <SearchableSelect
                        options={assets} value={l.assetCode} onChange={(v) => pickCode(i, v)}
                        placeholder="Select Asset Code…" labelKey="label" valueKey="assetCode"
                        searchKeys={["assetDisplayCode", "assetCode", "assetName"]}
                      />
                    )}
                    {l.assetCode && (
                      <div className="mt-0.5 text-[11px] text-gray-500">{TRACKING_LABEL[individual ? "INDIVIDUAL" : "BATCH"]}</div>
                    )}
                    {!disabled && problem && <div className="mt-0.5 text-[11px] text-red-600">{problem}</div>}
                  </td>
                  <td className={tdCls}>
                    {disabled ? (
                      l.assetBatchId
                        ? <Link className="text-blue-700 hover:underline" href={`${AM_PATHS.BATCH}/${l.assetBatchId}`}>{l.assetBatchNo || `#${l.assetBatchId}`}</Link>
                        : l.batches?.length
                          ? <TrackingInfo item={{ ...l, units: [] }} />
                          : <span className="text-[12px] text-gray-500">{individual ? "by units" : "oldest first"}</span>
                    ) : (
                      <select className={inputCls} value={l.assetBatchId} disabled={!l.assetCode}
                        aria-label="Batch"
                        onChange={(e) => set(i, { assetBatchId: e.target.value, unitIds: [], units: [],
                          issueQty: individual ? "" : l.issueQty })}>
                        <option value="">{individual ? "Any batch" : "Any batch (oldest first)"}</option>
                        {batches.map((b) => (
                          <option key={b.batchId} value={b.batchId}>
                            {b.batchNo}{b.supplierBatchNo ? ` · Lot ${b.supplierBatchNo}` : ""} · {qty(b.free)} free
                            {b.unitCost != null ? ` @ ${qty(b.unitCost)}` : ""} · {b.receiptDate}
                          </option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td className={tdCls}>
                    {!individual ? (
                      <span className="text-[12px] text-gray-400">—</span>
                    ) : disabled ? (
                      <div className="flex flex-wrap gap-1">
                        {(l.units || []).map((u) => (
                          <Link key={u.id} href={`${AM_PATHS.UNIT}/${u.id}`}
                            className="rounded bg-gray-100 px-1.5 py-0.5 text-[12px] text-blue-700 hover:underline">{u.unitTag}{u.serialNo ? ` · ${u.serialNo}` : ""}</Link>
                        ))}
                      </div>
                    ) : (
                      <div className="max-h-[120px] space-y-0.5 overflow-auto">
                        {(l.units || []).filter((u) => !tagOptions.some((o) => o.id === u.id)).map((u) => (
                          <label key={u.id} className="flex items-center gap-1.5 whitespace-nowrap text-[12px]">
                            <input type="checkbox" className="shrink-0" style={{ width: 14, height: 14, minWidth: 14 }} checked onChange={() => toggleUnit(i, u)} />
                            {u.unitTag}
                          </label>
                        ))}
                        {tagOptions.map((u) => (
                          <label key={u.id} className="flex items-center gap-1.5 whitespace-nowrap text-[12px]">
                            <input type="checkbox" className="shrink-0" style={{ width: 14, height: 14, minWidth: 14 }} checked={l.unitIds.includes(u.id)} onChange={() => toggleUnit(i, u)} />
                            {u.unitTag}{u.serialNo ? <span className="text-gray-500"> · {u.serialNo}</span> : null}
                          </label>
                        ))}
                        {avail && tagOptions.length === 0 && !(l.units || []).length && (
                          <div className="text-[12px] text-gray-500">No free tagged units.</div>
                        )}
                        {batches.some((b) => b.untagged > 0) && (
                          <div className="text-[11px] text-amber-700">
                            Untagged units can&apos;t be lent — <Link className="underline" href={AM_PATHS.TAG}>tag them</Link> first.
                          </div>
                        )}
                      </div>
                    )}
                  </td>
                  <td className={`${tdCls} text-right`}>{free === undefined ? "—" : qty(free)}</td>
                  <td className={tdCls}>
                    <QtyInput min="0" className={`${inputCls} text-right`}
                      disabled={disabled || individual || !l.assetCode} value={l.issueQty}
                      onChange={(e) => set(i, { issueQty: e.target.value })} aria-label="Lend quantity" />
                  </td>
                  {!disabled && (
                    <td className={tdCls}>
                      <button type="button" className="text-red-600 hover:text-red-800" aria-label="Remove line"
                        onClick={() => onChange(lines.filter((_, j) => j !== i))}>✕</button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!disabled && (
        <button type="button" onClick={() => onChange([...lines, blankAssetLine()])}
          className="h-[30px] rounded border border-gray-300 bg-white px-3 text-[13px] font-semibold text-gray-700 hover:bg-gray-50">
          + Add asset
        </button>
      )}
    </div>
  );
}
