"use client";

/**
 * Percentage split — how this project's receipts of one bank / cash account are
 * divided into fund heads. Saved per project + account; a new receipt is filled
 * from it and can still be changed there. Open loans are repaid before this.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Loader2, Percent } from "lucide-react";

import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { rs } from "./FundHeadParts";

const EP = API_ENDPOINTS.FINANCE.FUND_HEAD;
const num = (v) => Number(v) || 0;
const round = (n, d = 4) => Math.round(n * 10 ** d) / 10 ** d;

export default function FundPercentages({ bankId, projectCode, heads, colourFor, canEdit }) {
  const [saved, setSaved] = useState([]);     // rows as stored
  const [values, setValues] = useState({});   // { headId: "60" }
  const [sample, setSample] = useState("100000");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!bankId || !projectCode) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({ projectCode, bankCashId: String(bankId) });
      const res = await apiRequest({ url: `${EP.PERCENTAGES}?${qs}`, method: "GET" });
      const rows = res.data?.rows || [];
      setSaved(rows);
      setValues(Object.fromEntries(rows.map((r) => [r.headId, String(r.percent)])));
    } catch (e) {
      toast.error(e?.message || "Could not load the percentages");
    } finally {
      setLoading(false);
    }
  }, [bankId, projectCode]);
  useEffect(() => { load(); }, [load]);

  const active = useMemo(() => heads.filter((h) => h.status === "Active"), [heads]);
  // saved for a head that is no longer usable here: show it, so it can be cleared
  const lost = saved.filter((r) => !active.some((h) => h.id === r.headId));
  const total = round(Object.values(values).reduce((t, v) => t + num(v), 0));
  const left = round(100 - total);
  const empty = total === 0;
  const valid = empty || left === 0;
  const set = (id, v) => setValues((cur) => ({ ...cur, [id]: v.replace(/[^0-9.]/g, "") }));

  const save = async () => {
    setSaving(true);
    try {
      const order = [...active.map((h) => h.id), ...lost.map((r) => r.headId)];
      const rows = order.filter((id) => num(values[id]) > 0).map((id) => ({ headId: id, percent: num(values[id]) }));
      await apiRequest({ url: EP.PERCENTAGES, method: "PUT", data: { projectCode, bankCashId: Number(bankId), rows } });
      toast.success(rows.length ? "Percentages saved — new receipts will use them" : "Percentage split removed");
      load();
    } catch (e) {
      toast.error(e?.message || "Could not save the percentages");
    } finally {
      setSaving(false);
    }
  };

  if (!bankId) return <p className="py-6 text-center text-[13px] text-gray-500">Select a bank / cash account.</p>;
  return (
    <div className="space-y-2 text-[12px]">
      <div className="flex flex-wrap items-center gap-2">
        <Percent className="h-4 w-4 text-indigo-600" />
        <b className="text-[13px]">Project {projectCode}: how each receipt is divided</b>
        <span className="text-gray-500">Loans are repaid first; the rest is divided by these percentages. Users can still change it on a receipt.</span>
        <label className="ml-auto flex items-center gap-1 text-gray-600">Try with ₹
          <input value={sample} inputMode="decimal" onChange={(e) => setSample(e.target.value.replace(/[^0-9.]/g, ""))}
            className="h-[28px] w-[120px] rounded-md border px-2 text-right tabular-nums" />
        </label>
      </div>
      <div className="overflow-auto rounded-lg border">
        <table className="w-full">
          <thead className="bg-indigo-50 text-left text-gray-600">
            <tr><th className="px-2 py-1.5">Head</th><th className="w-[130px] px-2 text-right">Percent</th><th className="w-[150px] px-2 text-right">Amount</th></tr>
          </thead>
          <tbody>
            {loading ? <tr><td colSpan={3} className="py-6 text-center"><Loader2 className="mx-auto h-4 w-4 animate-spin" /></td></tr>
              : !active.length && !lost.length ? <tr><td colSpan={3} className="py-6 text-center text-gray-500">No heads for this account yet.</td></tr>
              : [...active.map((h) => ({ id: h.id, path: h.path })), ...lost.map((r) => ({ id: r.headId, path: r.path, lost: true }))].map((h) => (
                <tr key={h.id} className="border-t">
                  <td className="px-2 py-1">
                    <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full" style={{ background: colourFor(h.id) || "#9ca3af" }} />
                    {h.path}{h.lost && <span className="ml-1 text-red-600">not usable now — clear it</span>}
                  </td>
                  <td className="px-2 text-right">
                    {/* border on the wrapper: the app's table styles strip it from inputs */}
                    <span className={`inline-flex h-[28px] w-[90px] items-center rounded-md border border-gray-300 px-2 focus-within:border-indigo-500 ${canEdit ? "bg-white" : "bg-gray-50"}`}>
                      <input value={values[h.id] ?? ""} disabled={!canEdit} onChange={(e) => set(h.id, e.target.value)} inputMode="decimal"
                        aria-label={`Percent for ${h.path}`} placeholder="0"
                        className="min-w-0 flex-1 bg-transparent text-right tabular-nums outline-none" />
                      <span className="pl-1 text-gray-500">%</span>
                    </span>
                  </td>
                  <td className="px-2 text-right tabular-nums text-gray-700">{num(values[h.id]) > 0 ? rs(num(sample) * num(values[h.id]) / 100) : ""}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2 py-0.5 tabular-nums ${empty ? "bg-gray-100 text-gray-600" : left === 0 ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}>
          {empty ? "No percentages set" : left === 0 ? "✓ 100%" : left > 0 ? `${total}% — ${left}% left` : `${total}% — ${-left}% too much`}
        </span>
        {canEdit && (
          <button type="button" onClick={save} disabled={!valid || saving || (empty && !saved.length)}
            className="ml-auto h-[30px] rounded-md bg-gradient-to-r from-indigo-500 to-blue-500 px-4 font-medium text-white disabled:opacity-40">
            {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : empty && saved.length ? "Remove percentages" : "Save percentages"}
          </button>
        )}
      </div>
    </div>
  );
}
