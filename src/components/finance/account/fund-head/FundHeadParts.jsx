"use client";

/**
 * Fund Heads — visual blocks and dialogs used by FundHeadsPage.
 *
 *   SummaryCards    colourful KPI tiles (balance / reserved / available / heads / loans)
 *   AllocationDonut where the account's money sits, one slice per top-level head
 *   HeadBars        every head: available vs reserved bar, biggest first
 *   NewHeadDialog   name + Bank / Cash account (or Shared) + optional parent + opening balance
 *   AdjustDialog    manual balance: add / reduce / set available to an exact figure
 *   Adjustments     list of manual adjustments with Delete (= reverse, kept for audit)
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Loader2, Trash2, TrendingUp, Wallet, Lock, Layers, HandCoins, Scale } from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import SearchableSelect from "@/components/common/SearchableSelect";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { formatAmount } from "@/helper/numberFormatter";
import { getfmtDisplaydate } from "@/helper/getfmtDisplayDate";

const EP = API_ENDPOINTS.FINANCE.FUND_HEAD;
export const rs = (n) => `₹${formatAmount(Number(n || 0))}`;

// one colour per top-level head (children use the same hue)
export const PALETTE = ["#6366f1", "#10b981", "#f59e0b", "#ec4899", "#06b6d4", "#8b5cf6", "#ef4444", "#84cc16", "#f97316", "#14b8a6"];
export const colourOf = (rootIndex) => PALETTE[rootIndex % PALETTE.length];

// ── KPI tiles ────────────────────────────────────────────────────────────────

const TILE = {
  indigo:  "from-indigo-500 to-blue-500",
  amber:   "from-amber-400 to-orange-500",
  emerald: "from-emerald-500 to-teal-500",
  violet:  "from-violet-500 to-fuchsia-500",
  rose:    "from-rose-500 to-pink-500",
};

function Tile({ icon: Icon, label, value, sub, tone, meter }) {
  return (
    <div className={`relative overflow-hidden rounded-xl bg-gradient-to-br ${TILE[tone]} p-3 text-white shadow-sm`}>
      <Icon className="absolute -right-2 -top-2 h-16 w-16 opacity-15" />
      <p className="text-[11px] font-semibold uppercase tracking-wide opacity-90">{label}</p>
      <p className="mt-0.5 text-[20px] font-bold leading-7 tabular-nums">{value}</p>
      {meter != null && (
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/30">
          <div className="h-full rounded-full bg-white" style={{ width: `${Math.max(0, Math.min(100, meter))}%` }} />
        </div>
      )}
      {sub && <p className="mt-0.5 truncate text-[11px] opacity-90">{sub}</p>}
    </div>
  );
}

export function SummaryCards({ totals, headCount, loansOutstanding }) {
  const bal = Number(totals?.balance || 0);
  const res = Number(totals?.reserved || 0);
  const avl = Number(totals?.available || 0);
  const pctFree = bal > 0 ? (avl / bal) * 100 : 0;
  return (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
      <Tile icon={Wallet} tone="indigo" label="Balance in heads" value={rs(bal)} sub="money put into heads" />
      <Tile icon={Lock} tone="amber" label="Reserved" value={rs(res)} sub="held by pending payments / loans" meter={bal > 0 ? (res / bal) * 100 : 0} />
      <Tile icon={TrendingUp} tone="emerald" label="Available" value={rs(avl)} sub={`${pctFree.toFixed(0)}% of balance free`} meter={pctFree} />
      <Tile icon={Layers} tone="violet" label="Heads" value={headCount} sub="incl. sub-heads & shared" />
      <Tile icon={HandCoins} tone="rose" label="Loans outstanding" value={rs(loansOutstanding)} sub="this project still owes" />
    </div>
  );
}

// ── donut: money per top-level head ─────────────────────────────────────────

export function AllocationDonut({ tree }) {
  const slices = tree.map((n, i) => ({ id: n.id, label: n.headName, value: Math.max(0, Number(n.total.balance || 0)),
    available: Number(n.total.available || 0), color: colourOf(i) })).filter((s) => s.value > 0);
  const total = slices.reduce((s, x) => s + x.value, 0);
  const [hover, setHover] = useState(null);
  const R = 52, C = 2 * Math.PI * R;
  const arcs = slices.reduce((acc, s) => {
    const start = acc.length ? acc[acc.length - 1].start + acc[acc.length - 1].len : 0;
    return [...acc, { ...s, start, len: total ? (s.value / total) * C : 0 }];
  }, []);
  const shown = hover != null ? slices.find((s) => s.id === hover) : null;

  if (!total) return <p className="py-8 text-center text-[12px] text-gray-500">No money in any head yet.</p>;
  return (
    <div className="flex flex-wrap items-center gap-4">
      <svg viewBox="0 0 140 140" className="h-[150px] w-[150px] shrink-0 -rotate-90">
        <circle cx="70" cy="70" r={R} fill="none" stroke="#eef2f7" strokeWidth="20" />
        {arcs.map((s) => (
          <circle key={s.id} cx="70" cy="70" r={R} fill="none" stroke={s.color} strokeWidth={hover === s.id ? 24 : 20}
            strokeDasharray={`${s.len} ${C - s.len}`} strokeDashoffset={-s.start} className="cursor-pointer transition-all"
            onMouseEnter={() => setHover(s.id)} onMouseLeave={() => setHover(null)}>
            <title>{`${s.label}: ${rs(s.value)} (${((s.value / total) * 100).toFixed(1)}%)`}</title>
          </circle>
        ))}
        <g className="rotate-90" style={{ transformOrigin: "70px 70px" }}>
          <text x="70" y="66" textAnchor="middle" className="fill-gray-500 text-[9px]">{shown ? shown.label.slice(0, 16) : "Total"}</text>
          <text x="70" y="82" textAnchor="middle" className="fill-gray-800 text-[11px] font-bold">{rs(shown ? shown.value : total)}</text>
        </g>
      </svg>
      <ul className="min-w-[180px] flex-1 space-y-1 text-[12px]">
        {slices.map((s) => (
          <li key={s.id} onMouseEnter={() => setHover(s.id)} onMouseLeave={() => setHover(null)}
            className={`flex items-center gap-2 rounded-md px-2 py-1 ${hover === s.id ? "bg-gray-50" : ""}`}>
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: s.color }} />
            <span className="truncate font-medium text-gray-700">{s.label}</span>
            <span className="ml-auto tabular-nums text-gray-500">{((s.value / total) * 100).toFixed(0)}%</span>
            <b className="w-[100px] text-right tabular-nums text-gray-800">{rs(s.value)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── bars: available vs reserved per head ────────────────────────────────────

export function HeadBars({ flat, rootColour, onSelect, limit = 8 }) {
  const rows = flat.filter((h) => Number(h.own.balance) > 0 || Number(h.own.reserved) > 0)
    .sort((a, b) => Number(b.own.balance) - Number(a.own.balance)).slice(0, limit);
  const max = Math.max(1, ...rows.map((r) => Number(r.own.balance)));
  if (!rows.length) return <p className="py-8 text-center text-[12px] text-gray-500">Nothing to chart yet.</p>;
  return (
    <div className="space-y-1.5">
      <div className="flex gap-3 text-[11px] text-gray-500">
        <span className="flex items-center gap-1"><span className="h-2 w-3 rounded-sm bg-emerald-500" />Available</span>
        <span className="flex items-center gap-1"><span className="h-2 w-3 rounded-sm bg-amber-400" />Reserved</span>
      </div>
      {rows.map((h) => {
        const bal = Number(h.own.balance), res = Number(h.own.reserved), avl = Math.max(0, Number(h.own.available));
        return (
          <button key={h.id} type="button" onClick={() => onSelect?.(h)} className="block w-full rounded-md px-1 py-0.5 text-left hover:bg-gray-50">
            <div className="flex items-baseline justify-between gap-2 text-[11px]">
              <span className="flex min-w-0 items-center gap-1 truncate font-medium text-gray-700">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: rootColour(h) }} />{h.path}
              </span>
              <span className="shrink-0 tabular-nums text-gray-500">{rs(avl)} / {rs(bal)}</span>
            </div>
            <div className="mt-0.5 flex h-2.5 overflow-hidden rounded-full bg-gray-100" style={{ width: `${Math.max(8, (bal / max) * 100)}%` }}>
              <div className="h-full bg-emerald-500" style={{ width: `${bal ? (avl / bal) * 100 : 0}%` }} />
              <div className="h-full bg-amber-400" style={{ width: `${bal ? (res / bal) * 100 : 0}%` }} />
            </div>
          </button>
        );
      })}
    </div>
  );
}

// ── new head ─────────────────────────────────────────────────────────────────

export function NewHeadDialog({ open, onClose, accounts, defaultBankId, parent, projectCode, canPutMoney, onSaved }) {
  const [name, setName] = useState("");
  const [account, setAccount] = useState(defaultBankId ? String(defaultBankId) : "");
  const [opening, setOpening] = useState("");
  const [shareIds, setShareIds] = useState([]);
  const [saving, setSaving] = useState(false);
  const options = useMemo(() => [{ id: "SHARED", label: "◆ Shared — usable from every bank / cash account" }, ...accounts], [accounts]);
  const others = accounts.filter((a) => String(a.id) !== String(account));

  const save = async () => {
    if (!name.trim()) return toast.error("Enter a head name");
    if (!parent && !account) return toast.error("Choose the bank / cash account");
    setSaving(true);
    try {
      const shared = account === "SHARED";
      const res = await apiRequest({ url: EP.CREATE, method: "POST", data: {
        projectCode, headName: name.trim(), parentId: parent?.id || null,
        bankCashId: parent || shared ? null : Number(account), isShared: parent ? undefined : shared,
        sharedWith: !parent && !shared && shareIds.length ? shareIds.filter((x) => String(x) !== String(account)) : undefined,
        openingBalance: Number(opening) > 0 ? Number(opening) : undefined } });
      toast.success(`Head '${res.data?.path}' created${Number(opening) > 0 ? ` with ${rs(opening)}` : ""}`);
      onSaved(res.data);
    } catch (e) {
      toast.error(e?.message || "Could not create head");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[95vw] max-w-[480px] sm:max-w-[480px]">
        <DialogHeader><DialogTitle className="text-[15px]">{parent ? `New sub-head under '${parent.path}'` : "New fund head"}</DialogTitle></DialogHeader>
        <div className="space-y-2 text-[12px]">
          <label className="block"><span className="text-gray-600">Head name</span>
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()}
              className="mt-0.5 h-[32px] w-full rounded-md border px-2 text-[13px]" placeholder="e.g. Direct Expense" />
          </label>
          {parent ? (
            <p className="rounded-md bg-indigo-50 px-2 py-1.5 text-indigo-700">
              Account: <b>{parent.isShared ? "Shared (all accounts)" : parent.bankCash || "same as parent"}</b> — sub-heads follow their parent.
            </p>
          ) : (
            <div><span className="text-gray-600">Bank / Cash account</span>
              <div className="mt-0.5">
                <SearchableSelect options={options} value={account} onChange={(v) => setAccount(v ? String(v) : "")}
                  labelKey="label" valueKey="id" placeholder="Choose bank / cash or Shared" searchKeys={["label"]} />
              </div>
              {account && account !== "SHARED" && others.length > 0 && (
                <div className="mt-2">
                  <span className="text-gray-600">Also share with (optional)</span>
                  <div className="mt-0.5 max-h-[150px] space-y-0.5 overflow-y-auto rounded-md border p-1.5">
                    {others.map((a) => (
                      <label key={a.id} className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 hover:bg-gray-50">
                        <input type="checkbox" className="accent-indigo-600" checked={shareIds.includes(Number(a.id))}
                          onChange={() => setShareIds((cur) => (cur.includes(Number(a.id)) ? cur.filter((x) => x !== Number(a.id)) : [...cur, Number(a.id)]))} />
                        <span className={`rounded px-1 text-[10px] ${a.type === "CASH" ? "bg-amber-100 text-amber-800" : "bg-sky-100 text-sky-800"}`}>{a.type === "CASH" ? "Cash" : "Bank"}</span>
                        <span className="truncate">{a.label.replace(/^(Cash|Bank) · /, "")}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          {canPutMoney && (
            <label className="block"><span className="text-gray-600">Opening balance (optional)</span>
              <input value={opening} onChange={(e) => setOpening(e.target.value)} inputMode="decimal" placeholder="0.00"
                className="mt-0.5 h-[32px] w-[180px] rounded-md border px-2 text-right text-[13px]" />
              <span className="ml-2 text-gray-500">recorded as a manual adjustment</span>
            </label>
          )}
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-[30px] rounded-md border px-3 text-[12px]">Cancel</button>
          <button type="button" onClick={save} disabled={saving}
            className="h-[30px] rounded-md bg-gradient-to-r from-indigo-500 to-blue-500 px-4 text-[12px] font-medium text-white disabled:opacity-60">
            {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : "Create head"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── manual balance adjustment ───────────────────────────────────────────────

export function AdjustDialog({ head, projectCode, onClose, onSaved }) {
  const [mode, setMode] = useState("IN");      // IN | OUT | SET
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const now = Number(head?.own?.available || 0);
  const after = mode === "SET" ? Number(amount || 0) : mode === "IN" ? now + Number(amount || 0) : now - Number(amount || 0);

  const save = async () => {
    if (!(Number(amount) >= 0) || amount === "") return toast.error("Enter an amount");
    if (!reason.trim()) return toast.error("Enter a reason");
    setSaving(true);
    try {
      const data = { projectCode, headId: head.id, reason: reason.trim(),
        ...(mode === "SET" ? { setAvailable: Number(amount) } : { direction: mode, amount: Number(amount) }) };
      const res = await apiRequest({ url: EP.ADJUSTMENT.CREATE, method: "POST", data });
      toast.success(`${res.data.adjustmentNo}: ${res.data.direction === "IN" ? "added" : "reduced"} ${rs(res.data.amount)}`);
      onSaved();
    } catch (e) {
      toast.error(e?.message || "Could not adjust");
    } finally {
      setSaving(false);
    }
  };

  if (!head) return null;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[95vw] max-w-[640px] sm:max-w-[640px]">
        <DialogHeader><DialogTitle className="flex items-center gap-2 text-[15px]"><Scale className="h-4 w-4 text-indigo-500" />Adjust balance — {head.path} <span className="font-normal text-gray-500">· project {projectCode}</span></DialogTitle></DialogHeader>
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-gray-100 p-1 text-[12px]">
          {[["IN", "Add money"], ["OUT", "Reduce"], ["SET", "Set available to"]].map(([k, l]) => (
            <button key={k} type="button" onClick={() => setMode(k)}
              className={`rounded-md py-1.5 font-medium ${mode === k ? (k === "OUT" ? "bg-rose-500 text-white" : k === "IN" ? "bg-emerald-500 text-white" : "bg-indigo-500 text-white") : "text-gray-600"}`}>{l}</button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 text-[12px]">
          <div className="rounded-lg bg-gray-50 p-2"><p className="text-gray-500">Available now</p><b className="text-[15px]">{rs(now)}</b></div>
          <div className={`rounded-lg p-2 ${after < 0 ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>
            <p className="opacity-80">After</p><b className="text-[15px]">{rs(after)}</b></div>
        </div>
        <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" autoFocus
          placeholder={mode === "SET" ? "New available amount" : "Amount"} className="h-[32px] w-full rounded-md border px-2 text-right text-[13px]" />
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} placeholder="Reason (required — shown in the statement)"
          className="w-full rounded-md border p-2 text-[12px]" />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-[30px] rounded-md border px-3 text-[12px]">Cancel</button>
          <button type="button" onClick={save} disabled={saving || after < 0}
            className="h-[30px] rounded-md bg-gradient-to-r from-indigo-500 to-violet-500 px-4 text-[12px] font-medium text-white disabled:opacity-50">
            {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : "Save adjustment"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── adjustments list ─────────────────────────────────────────────────────────

export function Adjustments({ bankId, projectCode, canEdit, refreshKey, onChanged }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showDeleted, setShowDeleted] = useState(false);
  const [deleting, setDeleting] = useState(null);   // adjustment row being deleted
  const [delReason, setDelReason] = useState("");

  const load = useCallback(async () => {
    if (!bankId) return;
    setLoading(true);
    try {
      const res = await apiRequest({ url: `${EP.ADJUSTMENT.LIST}?bankCashId=${bankId}&projectCode=${encodeURIComponent(projectCode)}${showDeleted ? "" : "&status=Active"}`, method: "GET" });
      setRows(res.data || []);
    } catch (e) {
      toast.error(e?.message || "Could not load adjustments");
    } finally {
      setLoading(false);
    }
  }, [bankId, projectCode, showDeleted]);

  useEffect(() => { load(); }, [load, refreshKey]);

  const del = async () => {
    const a = deleting;
    if (!delReason.trim()) return toast.error("Enter a reason");
    try {
      await apiRequest({ url: `${EP.ADJUSTMENT.DELETE}${a.id}?projectCode=${encodeURIComponent(projectCode)}`, method: "DELETE",
        data: { reason: delReason.trim() } });
      toast.success(`${a.adjustmentNo} deleted`);
      setDeleting(null); setDelReason("");
      load(); onChanged();
    } catch (e) { toast.error(e?.message || "Could not delete"); }
  };

  return (
    <div className="space-y-2">
      <label className="flex items-center gap-1 text-[12px]"><input type="checkbox" checked={showDeleted} onChange={(e) => setShowDeleted(e.target.checked)} /> Show deleted</label>
      <div className="overflow-auto rounded-lg border">
        <table className="w-full text-[12px]">
          <thead className="bg-gradient-to-r from-indigo-50 to-violet-50 text-gray-600">
            <tr><th className="px-2 py-1.5 text-left">No</th><th className="px-2 text-left">Date</th><th className="px-2 text-left">Head</th>
              <th className="px-2 text-right">Amount</th><th className="px-2 text-left">Reason</th><th className="px-2 text-left">By</th><th className="px-2" /></tr>
          </thead>
          <tbody>
            {loading ? <tr><td colSpan={7} className="py-6 text-center"><Loader2 className="mx-auto h-4 w-4 animate-spin" /></td></tr>
              : !rows.length ? <tr><td colSpan={7} className="py-6 text-center text-gray-500">No manual adjustments</td></tr>
              : rows.map((a) => (
                <tr key={a.id} className={`border-t ${a.status === "Reversed" ? "text-gray-400 line-through" : ""}`}>
                  <td className="px-2 py-1 font-medium">{a.adjustmentNo}{a.isOpening && <span className="ml-1 rounded bg-indigo-100 px-1 text-[10px] text-indigo-700 no-underline">opening</span>}</td>
                  <td className="px-2">{getfmtDisplaydate(a.adjustmentDate)}</td>
                  <td className="px-2">{a.head}</td>
                  <td className={`px-2 text-right font-semibold tabular-nums ${a.direction === "IN" ? "text-emerald-600" : "text-rose-600"}`}>
                    {a.direction === "IN" ? "+" : "−"}{rs(a.amount)}</td>
                  <td className="max-w-[260px] truncate px-2" title={a.status === "Reversed" ? `Deleted: ${a.reversalReason}` : a.reason}>{a.reason}</td>
                  <td className="px-2">{a.createdBy}</td>
                  <td className="px-2 text-right">
                    {canEdit && a.status === "Active" && (
                      <button type="button" onClick={() => { setDeleting(a); setDelReason(""); }} title="Delete (reverse)" className="text-rose-500 hover:text-rose-700"><Trash2 className="h-3.5 w-3.5" /></button>
                    )}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {deleting && (
        <Dialog open onOpenChange={(o) => !o && setDeleting(null)}>
          <DialogContent className="w-[95vw] max-w-[560px] sm:max-w-[560px]">
            <DialogHeader><DialogTitle className="flex items-center gap-2 text-[15px]"><Trash2 className="h-4 w-4 text-rose-500" />Delete {deleting.adjustmentNo}?</DialogTitle></DialogHeader>
            <p className="text-[13px] text-gray-700">
              <b className={deleting.direction === "IN" ? "text-emerald-600" : "text-rose-600"}>{deleting.direction === "IN" ? "+" : "−"}{rs(deleting.amount)}</b> on <b>{deleting.head}</b>.
              The head&apos;s balance goes back by this amount. The record stays (struck through) for audit.
            </p>
            <textarea autoFocus value={delReason} onChange={(e) => setDelReason(e.target.value)} rows={2} placeholder="Reason for deleting (required)"
              className="w-full rounded-md border p-2 text-[12px]" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleting(null)} className="h-[30px] rounded-md border px-3 text-[12px]">Cancel</button>
              <button type="button" onClick={del} className="h-[30px] rounded-md bg-rose-600 px-4 text-[12px] font-medium text-white">Delete</button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}


// ── admin switch: allow changing the head after submit / approval ──────────

export function ChangeAfterSubmitSwitch({ projectCode, fetchSettings }) {
  const [state, setState] = useState(null);   // { changeHeadAfterSubmit, canChangeSettings }
  const [busy, setBusy] = useState(false);
  useEffect(() => { fetchSettings(true).then(setState); }, [fetchSettings]);
  if (!state?.canChangeSettings) return null;
  const on = !!state.changeHeadAfterSubmit;
  const flip = async () => {
    setBusy(true);
    try {
      const r = await apiRequest({ url: EP.SETTINGS, method: "PUT", data: { projectCode, changeHeadAfterSubmit: !on } });
      setState((x) => ({ ...x, changeHeadAfterSubmit: r.data?.changeHeadAfterSubmit }));
      fetchSettings(true);
      toast.success(r.data?.changeHeadAfterSubmit ? "Head can be changed after submit / approval" : "Head is locked after submit / approval");
    } catch (e) {
      toast.error(e?.message || "Could not change the setting");
    } finally {
      setBusy(false);
    }
  };
  return (
    <button type="button" onClick={flip} disabled={busy} role="switch" aria-checked={on}
      title="Admin switch — lets users change only the fund head on a submitted / approved payment or receipt"
      className="flex items-center gap-2 rounded-lg bg-white/15 px-2 py-1 text-[11px] text-white hover:bg-white/25 disabled:opacity-60">
      <span className={`relative h-4 w-7 rounded-full transition ${on ? "bg-emerald-400" : "bg-white/40"}`}>
        <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-all ${on ? "left-3.5" : "left-0.5"}`} />
      </span>
      Change head after approval: <b>{on ? "ON" : "OFF"}</b>
    </button>
  );
}
