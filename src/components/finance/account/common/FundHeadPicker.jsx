"use client";

/**
 * Fund Head picker — the field + pop-up used on Receipt (money IN) and
 * Payment (money OUT) forms.
 *
 * The pop-up shows the head tree of the chosen Bank / Cash account plus shared
 * heads, each with its own available money and the total of its sub-heads.
 *   • Receipt: any active head can be chosen.
 *   • Payment: a head can only be chosen when its OWN available money covers
 *     the amount; otherwise "Take loan" raises a Fund Head Transfer (LOAN) from
 *     another head, or from another project when this one has no money; it goes
 *     through L1/L2 approval (of the lending project) and is repaid
 *     automatically from the next receipts.
 * All balances are this project's own (heads are common, money is per project).
 * Heads are created, shared, ordered and deleted only on Finance › Fund Heads —
 * not from here (receipt / payment users just pick one).
 *
 * Props: bankCashId, amount, value (head id), valueLabel, onChange(id, path),
 *        direction "in" | "out", disabled, projectCode, error
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ChevronDown, ChevronRight, Loader2, Plus, Wallet, X, HandCoins, Trash2 } from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { formatAmount } from "@/helper/numberFormatter";
import { getLocalStorage } from "@/lib/localStorage";
import { getCookie } from "@/lib/cookies";
import { colourOf } from "@/components/finance/account/fund-head/FundHeadParts";

const EP = API_ENDPOINTS.FINANCE.FUND_HEAD;
const rs = (n) => `₹${formatAmount ? formatAmount(Number(n || 0)) : Number(n || 0).toFixed(2)}`;

function flatten(nodes, out = []) {
  nodes.forEach((n) => { out.push(n); flatten(n.children || [], out); });
  return out;
}

// who may put money into a head (opening amount): Fund Heads editors and admins — same rule as the server
export function canPutFundMoney() {
  const perms = getLocalStorage("permissions") || {};
  const role = getCookie("role");
  return !!perms["fund_head.EDIT"] || role === "admin" || role === "super_admin";
}

function NewHeadRow({ parent, bankCashId, projectCode, onCreated, onCancel }) {
  const [name, setName] = useState("");
  const [shared, setShared] = useState(false);
  const [opening, setOpening] = useState("");
  const [saving, setSaving] = useState(false);
  const allowMoney = canPutFundMoney();

  const save = async () => {
    if (!name.trim()) return toast.error("Enter a head name");
    setSaving(true);
    try {
      const res = await apiRequest({
        url: EP.CREATE, method: "POST",
        data: { projectCode, headName: name.trim(), parentId: parent?.id || null,
                bankCashId: parent ? null : bankCashId, isShared: parent ? undefined : shared,
                openingBalance: allowMoney && Number(opening) > 0 ? Number(opening) : undefined },
      });
      toast.success(`Head '${res.data?.path || name}' created`);
      onCreated(res.data);
    } catch (e) {
      toast.error(e?.message || "Could not create head");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex items-center gap-2 py-1 pl-6">
      <input autoFocus value={name} onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); save(); } if (e.key === "Escape") onCancel(); }}
        placeholder={parent ? `Sub-head under ${parent.headName}` : "New head name"}
        className="h-[28px] flex-1 rounded-sm border border-gray-300 px-2 text-[13px] outline-none focus:border-[#3b6ea5]" />
      {!parent && (
        <label className="flex items-center gap-1 text-[12px] text-gray-600 whitespace-nowrap">
          <input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} className="accent-[#3b6ea5]" />
          Shared (all banks)
        </label>
      )}
      {allowMoney && (
        <input value={opening} onChange={(e) => setOpening(e.target.value)} inputMode="decimal"
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); save(); } }}
          placeholder="Opening ₹ (optional)" title="Initial amount — saved as a manual adjustment"
          className="h-[28px] w-[130px] rounded-sm border border-gray-300 px-2 text-right text-[12px] outline-none focus:border-[#3b6ea5]" />
      )}
      <button type="button" onClick={save} disabled={saving}
        className="h-[28px] rounded-sm bg-[#3b6ea5] px-3 text-[12px] text-white disabled:opacity-60">
        {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : "Add"}
      </button>
      <button type="button" onClick={onCancel} className="text-gray-400 hover:text-gray-600"><X className="h-4 w-4" /></button>
    </div>
  );
}

function LoanForm({ borrower, need, projectCode, onDone, onCancel }) {
  // who can lend: this project's other heads first, then other projects (their approvers decide)
  const [lenders, setLenders] = useState(null);
  const [fromKey, setFromKey] = useState("");
  const short = Math.max(0, Number(need || 0) - Number(borrower.own.available || 0));
  const [amount, setAmount] = useState(short ? short.toFixed(2) : "");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const keyOf = (l) => `${l.projectCode}|${l.headId}`;
  const from = (lenders || []).find((l) => keyOf(l) === fromKey);

  useEffect(() => {
    let live = true;
    const qs = new URLSearchParams({ projectCode, headId: String(borrower.id) });
    apiRequest({ url: `${EP.LENDERS}?${qs}`, method: "GET" })
      .then((r) => {
        if (!live) return;
        const list = r.data || [];
        setLenders(list);
        const best = list.find((l) => l.available >= short) || list[0];   // own project comes first in the list
        if (best) setFromKey(keyOf(best));
      })
      .catch((e) => { if (live) { setLenders([]); toast.error(e?.message || "Could not load who can lend"); } });
    return () => { live = false; };
  }, [projectCode, borrower.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const send = async () => {
    if (!from) return toast.error("Choose the head to borrow from");
    if (!(Number(amount) > 0)) return toast.error("Enter the loan amount");
    if (!reason.trim()) return toast.error("Enter a reason");
    setSaving(true);
    try {
      const res = await apiRequest({
        url: EP.TRANSFER.CREATE, method: "POST",
        data: { projectCode, otherProjectCode: from.projectCode, transferType: "LOAN", fromHeadId: from.headId, toHeadId: borrower.id,
                amount: Number(amount), reason: reason.trim() },
      });
      const sub = await apiRequest({ url: `${EP.TRANSFER.SUBMIT}${res.data.id}`, method: "POST" });
      toast.success(sub.data?.workflowStatus === "Approved"
        ? `Loan ${res.data.transferNo} approved — money moved`
        : `Loan ${res.data.transferNo} sent for approval${from.isOwnProject ? "" : ` to project ${from.projectCode}`}`);
      onDone();
    } catch (e) {
      toast.error(e?.message || "Could not raise the loan");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="ml-6 my-1 rounded-sm border border-amber-300 bg-amber-50 p-2 text-[12px] space-y-1.5">
      <div className="font-medium text-amber-800">
        Take loan into “{borrower.headName}” {short > 0 && <>— short by {rs(short)}</>}
      </div>
      {lenders === null ? <Loader2 className="h-4 w-4 animate-spin text-amber-600" /> : lenders.length === 0 ? (
        <div className="text-amber-700">No other head or project has money available in this account.</div>
      ) : (
        <>
          <div className="flex gap-2">
            <select value={fromKey} onChange={(e) => setFromKey(e.target.value)} aria-label="Borrow from"
              className="h-[28px] flex-1 rounded-sm border border-gray-300 bg-white px-1 text-[12px]">
              {[["This project", true], ["Other projects", false]].map(([label, own]) => {
                const list = lenders.filter((l) => l.isOwnProject === own);
                return list.length > 0 && (
                  <optgroup key={label} label={label}>
                    {list.map((l) => (
                      <option key={keyOf(l)} value={keyOf(l)}>
                        {own ? "" : `${l.projectCode} · `}{l.path} — {rs(l.available)} available
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
            <input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount" inputMode="decimal"
              className="h-[28px] w-[110px] rounded-sm border border-gray-300 px-2 text-right" />
          </div>
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for the loan"
            className="h-[28px] w-full rounded-sm border border-gray-300 px-2" />
          <p className="text-amber-700">
            {from && !from.isOwnProject && <>Project {from.projectCode} must approve this loan. </>}
            It is repaid automatically from this project&apos;s next receipts, before anything else.
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onCancel} className="px-2 text-gray-600">Cancel</button>
            <button type="button" onClick={send} disabled={saving}
              className="h-[26px] rounded-sm bg-amber-600 px-3 text-white disabled:opacity-60">
              {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : "Raise loan for approval"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

const pctOf = (amount, total) => (total > 0 && Number(amount) > 0 ? String(Math.round((Number(amount) / total) * 10000) / 100) : "");

/** Share of the total in %, kept in step with the ₹ amount next to it. */
function PercentInput({ amount, total, onAmount }) {
  const [draft, setDraft] = useState(null);     // text while typing, else derived from the amount
  return (
    <span className="flex items-center gap-0.5">
      <input value={draft ?? pctOf(amount, total)} inputMode="decimal" aria-label="Percent" placeholder="0"
        onChange={(e) => {
          const v = e.target.value.replace(/[^0-9.]/g, "");
          setDraft(v);
          onAmount(Math.round(total * (Number(v) || 0)) / 100);
        }}
        onBlur={() => setDraft(null)}
        className="h-[28px] w-[62px] rounded-md border border-gray-300 bg-white px-1.5 text-right tabular-nums" />%
    </span>
  );
}

// amount colour: green when there is money, grey at zero, red when overdrawn
const amtCls = (v) => (Number(v) < 0 ? "text-red-600 font-semibold" : Number(v) > 0 ? "text-emerald-700 font-semibold" : "text-gray-400");

function HeadNode({ node, depth, direction, amount, selectedId, expanded, toggle, onPick,
                    addingUnder, setAddingUnder, loanFor, setLoanFor, ctx, colour }) {
  const open = expanded.has(node.id);
  const hasKids = node.children?.length > 0;
  const isOut = direction === "out";
  const usable = node.status === "Active" && (!isOut || ctx.splitMode || node.canUse !== false);
  const isSel = ctx.splitMode ? ctx.inSplit(node.id) : selectedId === node.id;
  const root = depth === 0;

  return (
    <div>
      <div className={`group my-0.5 flex items-center gap-1 rounded-md py-1 pr-2 text-[13px] transition ${isSel && !ctx.splitMode ? "ring-2 ring-offset-1" : ""}`}
           style={{
             paddingLeft: depth * 18 + 4,
             background: isSel ? `${colour}2e` : root ? `${colour}14` : undefined,
             "--tw-ring-color": colour,
           }}
           onMouseEnter={(e) => { if (!isSel) e.currentTarget.style.background = `${colour}24`; }}
           onMouseLeave={(e) => { if (!isSel) e.currentTarget.style.background = root ? `${colour}14` : ""; }}>
        <button type="button" onClick={() => toggle(node.id)} className="w-4" style={{ color: colour }}>
          {hasKids ? (open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />) : null}
        </button>
        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: colour, opacity: root ? 1 : 0.55 }} />
        <button type="button" disabled={!usable} onClick={() => onPick(node)}
          className={`flex-1 text-left truncate ${usable ? "" : "text-gray-400 cursor-not-allowed"} ${root ? "font-semibold" : ""}`}
          style={usable ? { color: root ? colour : "#1f2937" } : undefined}
          title={usable ? "Choose this head" : "Not enough money in this head"}>
          {node.headName}
          {node.isShared && root && <span className="ml-1 rounded bg-purple-100 px-1 text-[10px] font-normal text-purple-700">shared</span>}
          {isSel && <span className="ml-1.5 rounded px-1 text-[10px] font-normal text-white" style={{ background: colour }}>{ctx.splitMode ? "in split" : "selected"}</span>}
        </button>
        <span className={`w-[110px] text-right tabular-nums ${amtCls(node.own.available)}`}
              title={`Balance ${rs(node.own.balance)} · Reserved ${rs(node.own.reserved)}`}>
          {rs(node.own.available)}
        </span>
        <span className="w-[110px] text-right tabular-nums" title="Including sub-heads">
          {hasKids ? (
            <span className={`rounded-full px-1.5 py-0.5 text-[12px] ${Number(node.total.available) > 0 ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-400"}`}>
              {rs(node.total.available)}
            </span>
          ) : ""}
        </span>
        <span className="flex w-[84px] justify-end gap-1 opacity-70 group-hover:opacity-100">
          {isOut && !ctx.splitMode && !usable && node.status === "Active" && (
            <button type="button" onClick={() => setLoanFor(node.id)} title="Take loan from another head"
              className="text-amber-600 hover:text-amber-700"><HandCoins className="h-3.5 w-3.5" /></button>
          )}
          {ctx.allowManage && (
            <button type="button" onClick={() => { setAddingUnder(node.id); if (!open) toggle(node.id); }}
              title="Add sub-head" className="text-[#3b6ea5] hover:text-[#2c5580]"><Plus className="h-3.5 w-3.5" /></button>
          )}
          {ctx.allowManage && !hasKids && node.own.balance === 0 && node.own.reserved === 0 && (
            <button type="button" title="Delete head (only if never used)" className="text-red-400 hover:text-red-600"
              onClick={() => ctx.confirm({
                title: `Delete head '${node.path}'?`,
                description: "Only heads that were never used can be deleted.",
                confirmLabel: "Delete", variant: "destructive",
                onConfirm: async () => {
                  try {
                    await apiRequest({ url: `${EP.DELETE}${node.id}?projectCode=${encodeURIComponent(ctx.projectCode || "")}`, method: "DELETE" });
                    toast.success("Head deleted");
                    if (selectedId === node.id) ctx.clear();
                    ctx.reload();
                  } catch (e) { toast.error(e?.message || "Could not delete head"); }
                },
              })}><Trash2 className="h-3.5 w-3.5" /></button>
          )}
        </span>
      </div>
      {loanFor === node.id && (
        <div style={{ paddingLeft: depth * 18 }}>
          <LoanForm borrower={node} need={amount} projectCode={ctx.projectCode}
            onDone={() => { setLoanFor(null); ctx.reload(); }} onCancel={() => setLoanFor(null)} />
        </div>
      )}
      {open && (
        <>
          {node.children.map((c) => (
            <HeadNode key={c.id} node={c} depth={depth + 1} direction={direction} amount={amount}
              selectedId={selectedId} expanded={expanded} toggle={toggle} onPick={onPick}
              addingUnder={addingUnder} setAddingUnder={setAddingUnder} loanFor={loanFor} setLoanFor={setLoanFor} ctx={ctx} colour={colour} />
          ))}
          {addingUnder === node.id && (
            <div style={{ paddingLeft: depth * 18 }}>
              <NewHeadRow parent={node} projectCode={ctx.projectCode}
                onCreated={(h) => { setAddingUnder(null); ctx.reload(h?.id); }} onCancel={() => setAddingUnder(null)} />
            </div>
          )}
        </>
      )}
    </div>
  );
}

// switch "change head after submit / approval" — read once per page load
let _changeSettingPromise = null;
export function fetchFundHeadSettings(force = false) {
  if (!_changeSettingPromise || force) {
    _changeSettingPromise = apiRequest({ url: EP.SETTINGS, method: "GET" })
      .then((r) => r.data || {}).catch(() => ({}));
  }
  return _changeSettingPromise;
}

export default function FundHeadPicker({
  bankCashId, amount, value, valueLabel, onChange, direction = "out", disabled, projectCode, error,
  allowManage = false,   // receipt / payment pickers never create or delete heads
  lockedDoc,   // { sourceType: "bill_payment" | "sale_receipt", sourceId } — saved document; lets the head change while locked
  split = [],          // [{ headId, path, amount }] — 2+ rows = the amount is split across heads
  onSplitChange,       // (rows) => void; [] = one head (value)
  defaultSplit = [],   // receipt: the project's percentage split of `amount` (loans already taken off)
}) {
  const isSplit = (split || []).length > 1;
  const [open, setOpen] = useState(false);
  const [changeAllowed, setChangeAllowed] = useState(false);
  const [changing, setChanging] = useState(false);

  useEffect(() => {
    if (!disabled || !lockedDoc?.sourceId) return;
    let live = true;
    fetchFundHeadSettings().then((d) => { if (live) setChangeAllowed(!!d.changeHeadAfterSubmit); });
    return () => { live = false; };
  }, [disabled, lockedDoc?.sourceId]);

  // locked form, saved document, switch on → only the head can still be changed (saved at once)
  const lockedChange = !!disabled && !!lockedDoc?.sourceId && changeAllowed;
  const fieldDisabled = !!disabled && !lockedChange;
  const [loading, setLoading] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [tree, setTree] = useState([]);
  const [totals, setTotals] = useState(null);
  const [expanded, setExpanded] = useState(new Set());
  const [addingUnder, setAddingUnder] = useState(null);   // node id, or "root"
  const [loanFor, setLoanFor] = useState(null);
  const [label, setLabel] = useState(valueLabel || "");
  const [mode, setMode] = useState("one");      // "one" | "split"
  const [rows, setRows] = useState([]);         // draft split rows while the pop-up is open

  useEffect(() => { setLabel(valueLabel || ""); }, [valueLabel]);

  const load = useCallback(async (focusId) => {
    if (!bankCashId) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({ bankCashId: String(bankCashId), includeShared: "true" });
      if (projectCode) qs.set("projectCode", projectCode);      // balances are per project
      if (direction === "out" && Number(amount) > 0) qs.set("amount", String(amount));
      const res = await apiRequest({ url: `${EP.TREE}?${qs.toString()}`, method: "GET" });
      const t = res.data?.tree || [];
      setTree(t);
      setTotals(res.data?.totals || null);
      // open the path to the selected / new head, and roots by default
      const all = flatten(t);
      const want = new Set(expanded.size ? expanded : t.map((n) => n.id));
      const target = all.find((n) => n.id === (focusId || value));
      if (target) {
        let p = all.find((n) => n.id === target.parentId);
        while (p) { want.add(p.id); p = all.find((n) => n.id === p.parentId); }
      }
      setExpanded(want);
      if (value && !label) setLabel(all.find((n) => n.id === value)?.path || "");
    } catch (e) {
      toast.error(e?.message || "Could not load fund heads");
    } finally {
      setLoading(false);
    }
  }, [bankCashId, projectCode, amount, direction, value]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (open) load(); }, [open, load]);

  const openPicker = () => {
    if (isSplit) { setMode("split"); setRows(split.map((r) => ({ ...r }))); }
    else { setMode("one"); setRows(value ? [{ headId: value, path: label, amount: Number(amount) || 0 }] : []); }
    setOpen(true);
  };
  const total = Number(amount) || 0;
  const splitSum = rows.reduce((t, r) => t + (Number(r.amount) || 0), 0);
  const left = Math.round((total - splitSum) * 100) / 100;
  const addRow = (node) => {
    setRows((cur) => (cur.some((r) => r.headId === node.id) ? cur.filter((r) => r.headId !== node.id)
      : [...cur, { headId: node.id, path: node.path, amount: Math.max(0, Math.round((total - cur.reduce((t, r) => t + (Number(r.amount) || 0), 0)) * 100) / 100) }]));
  };
  const nodeOf = (id) => flatten(tree).find((n) => n.id === id);
  // a head's colour = its top-level head's colour in the tree (same as the rows below)
  const headColour = useMemo(() => {
    const m = {};
    tree.forEach((root, i) => flatten([root]).forEach((n) => { m[n.id] = colourOf(i); }));
    return m;
  }, [tree]);
  const rowsValid = rows.length >= 1 && rows.every((r) => Number(r.amount) > 0) && Math.abs(left) < 0.005;

  const applySplit = async () => {
    const clean = rows.map((r) => ({ headId: r.headId, path: r.path, amount: Math.round(Number(r.amount) * 100) / 100 }));
    if (clean.length === 1) { await pick(nodeOf(clean[0].headId) || { id: clean[0].headId, path: clean[0].path }); return; }
    if (lockedChange) {
      setChanging(true);
      try {
        await apiRequest({ url: EP.CHANGE_HEAD, method: "POST", data: {
          projectCode, sourceType: lockedDoc.sourceType, sourceId: lockedDoc.sourceId,
          fundHeadSplit: clean.map(({ headId, amount: a }) => ({ headId, amount: a })) } });
        toast.success(`Split across ${clean.length} fund heads`);
      } catch (e) {
        toast.error(e?.message || "Could not change the fund heads");
        setChanging(false);
        return;
      }
      setChanging(false);
    }
    setLabel("");
    onSplitChange?.(clean);
    onChange?.(clean[0].headId, clean[0].path);
    setOpen(false);
  };

  const flat = useMemo(() => flatten(tree), [tree]);
  const toggle = (id) => setExpanded((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const pick = async (node) => {
    if (lockedChange) {
      if (node.id === value) { setOpen(false); return; }
      setChanging(true);
      try {
        const res = await apiRequest({ url: EP.CHANGE_HEAD, method: "POST", data: {
          projectCode, sourceType: lockedDoc.sourceType, sourceId: lockedDoc.sourceId, fundHeadId: node.id, fundHeadSplit: [] } });
        toast.success(`Fund head changed to '${res.data?.fundHead || node.path}'`);
      } catch (e) {
        toast.error(e?.message || "Could not change the fund head");
        setChanging(false);
        return;
      }
      setChanging(false);
    }
    setLabel(node.path);
    onSplitChange?.([]);
    onChange?.(node.id, node.path);
    setOpen(false);
  };

  const ctx = { flat, projectCode, allowManage, reload: load, confirm: setConfirm,
    clear: () => { setLabel(""); onSplitChange?.([]); onChange?.(null, ""); },
    splitMode: mode === "split", inSplit: (id) => rows.some((r) => r.headId === id) };
  const splitTitle = isSplit ? split.map((r) => `${r.path}: ${rs(r.amount)}`).join("\n") : "";

  return (
    <div className="flex-1">
      <div className="flex items-center gap-1">
        <button type="button" disabled={fieldDisabled || !bankCashId || changing} onClick={openPicker}
          className={`flex h-[30px] flex-1 items-center gap-2 truncate rounded-sm border px-2 text-left text-[13px] ${
            error ? "border-red-500 bg-red-50"
              : lockedChange ? "border-amber-400 bg-amber-50 text-gray-800 hover:border-amber-500"
              : fieldDisabled ? "border-[#7fa37f] bg-[#edf8ed] text-gray-500" : "border-gray-300 bg-white hover:border-[#3b6ea5]"}`}
          title={!bankCashId ? "Choose the bank / cash account first"
            : lockedChange ? "Document is locked — only the fund head can still be changed (saved immediately)"
            : isSplit ? splitTitle : label || "Choose fund head"}>
          <Wallet className="h-3.5 w-3.5 shrink-0 text-[#3b6ea5]" />
          {isSplit ? (
            <span className="flex min-w-0 items-center gap-1 truncate">
              <span className="shrink-0 rounded bg-indigo-100 px-1.5 text-[11px] font-semibold text-indigo-700">Split · {split.length} heads</span>
              {split.map((r, i) => (
                <span key={r.headId} className="inline-flex shrink-0 items-center gap-1 text-[12px]">
                  <span className="h-2 w-2 rounded-full" style={{ background: headColour[r.headId] || colourOf(i) }} />
                  {String(r.path || "").split(" › ").pop()} <span className="tabular-nums text-gray-500">{rs(r.amount)}</span>
                </span>
              ))}
            </span>
          ) : (
            <span className="truncate">{label || (bankCashId ? "Choose fund head…" : "Choose bank / cash first")}</span>
          )}
        </button>
        {changing && <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-600" />}
        {(value || isSplit) && !disabled && (
          <button type="button" onClick={() => { setLabel(""); onSplitChange?.([]); onChange?.(null, ""); }}
            className="text-gray-400 hover:text-gray-600" title="Clear"><X className="h-4 w-4" /></button>
        )}
      </div>
      {lockedChange && <p className="mt-0.5 text-[10px] text-amber-700">Only the fund head can still be changed — saved immediately.</p>}
      {error && <p className="mt-0.5 text-[11px] text-red-500">{error}</p>}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[92vh] w-[95vw] max-w-[720px] flex-col overflow-hidden sm:max-w-[720px]">
          <DialogHeader>
            <DialogTitle className="text-[15px]">
              {direction === "in" ? "Put this receipt into a fund head" : "Pay from a fund head"}
            </DialogTitle>
          </DialogHeader>

          <div className="flex items-center justify-between gap-2 rounded-lg bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 px-3 py-2 text-[12.5px] text-white shadow">
            <span className="flex items-center gap-2">
              <Wallet className="h-4 w-4" />
              Available to project {projectCode} in this account&apos;s heads: <b className="text-[14px]">{rs(totals?.available)}</b>
              {totals?.reserved > 0 && <span className="rounded bg-amber-300/90 px-1.5 text-[11px] text-amber-950">reserved {rs(totals.reserved)}</span>}
            </span>
            {Number(amount) > 0 && <span className="rounded bg-white/20 px-2 py-0.5">{direction === "in" ? "To divide" : "This payment"}: <b>{rs(amount)}</b></span>}
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg bg-gray-100 p-0.5 text-[12px]">
              {[["one", "One head"], ["split", "Split across heads"]].map(([k, l]) => (
                <button key={k} type="button" onClick={() => { setMode(k); if (k === "split" && rows.length === 1) setRows([{ ...rows[0], amount: total }]); }}
                  className={`rounded-md px-3 py-1 ${mode === k ? "bg-white font-semibold text-indigo-700 shadow-sm" : "text-gray-600"}`}>{l}</button>
              ))}
            </div>
            {mode === "split" && <span className="text-[11.5px] text-gray-500">Click heads below to add them, then set each part in % or ₹.</span>}
            {defaultSplit.length > 0 && !lockedChange && (
              <button type="button" onClick={() => { setMode("split"); setRows(defaultSplit.map((r) => ({ ...r }))); }}
                className="ml-auto text-[11.5px] text-indigo-600 hover:underline">Use project percentages</button>
            )}
          </div>

          {mode === "split" && (
            total <= 0 ? (
              <p className="rounded-md bg-amber-50 px-2 py-1.5 text-[12px] text-amber-800">Enter the {direction === "in" ? "receipt" : "payment"} amount first, then split it.</p>
            ) : (
              <div className="rounded-lg border border-indigo-100 bg-indigo-50/40 p-2">
                {rows.length === 0 && <p className="py-2 text-center text-[12px] text-gray-500">No heads in the split yet — click a head below.</p>}
                <div className="max-h-[190px] overflow-y-auto pr-1">
                {rows.map((r, i) => {
                  const n = nodeOf(r.headId);
                  const over = direction === "out" && n && Number(r.amount) > Number(n.own.available);
                  return (
                    <div key={r.headId} className="flex items-center gap-2 py-0.5 text-[12.5px]">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: headColour[r.headId] || colourOf(i) }} />
                      <span className="flex-1 truncate font-medium text-gray-800" title={r.path}>{r.path}</span>
                      {direction === "out" && n && <span className="text-[11px] text-gray-500">avail {rs(n.own.available)}</span>}
                      <PercentInput amount={r.amount} total={total}
                        onAmount={(a) => setRows((cur) => cur.map((x) => (x.headId === r.headId ? { ...x, amount: a } : x)))} />
                      <input value={r.amount} inputMode="decimal"
                        onChange={(e) => { const v = e.target.value.replace(/[^0-9.]/g, ""); setRows((cur) => cur.map((x) => (x.headId === r.headId ? { ...x, amount: v } : x))); }}
                        className={`h-[28px] w-[130px] rounded-md border px-2 text-right tabular-nums ${over ? "border-red-400 bg-red-50 text-red-700" : "border-gray-300 bg-white"}`} />
                      <button type="button" title="Remove" onClick={() => setRows((cur) => cur.filter((x) => x.headId !== r.headId))}
                        className="text-gray-400 hover:text-red-600"><X className="h-4 w-4" /></button>
                    </div>
                  );
                })}
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 border-t border-indigo-100 pt-1.5 text-[12px]">
                  <span>Split <b className="tabular-nums">{rs(splitSum)}</b> of <b className="tabular-nums">{rs(total)}</b></span>
                  <span className={`rounded-full px-2 py-0.5 tabular-nums ${Math.abs(left) < 0.005 ? "bg-emerald-100 text-emerald-700" : left > 0 ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-700"}`}>
                    {Math.abs(left) < 0.005 ? "✓ adds up" : left > 0 ? `${rs(left)} left` : `${rs(-left)} too much`}
                  </span>
                  {rows.length > 0 && left > 0.005 && (
                    <button type="button" className="text-[11.5px] text-indigo-600 hover:underline"
                      onClick={() => setRows((cur) => cur.map((x, i) => (i === cur.length - 1 ? { ...x, amount: Math.round((Number(x.amount || 0) + left) * 100) / 100 } : x)))}>
                      put the rest on the last head
                    </button>
                  )}
                  {rows.some((r) => !(Number(r.amount) > 0)) && (
                    <span className="text-[11.5px] text-amber-700">Remove the heads at 0 (✕) or give them an amount</span>
                  )}
                  <button type="button" disabled={!rowsValid || changing} onClick={applySplit}
                    className="ml-auto h-[28px] rounded-md bg-gradient-to-r from-indigo-500 to-blue-500 px-4 font-medium text-white disabled:opacity-40">
                    {changing ? <Loader2 className="h-3 w-3 animate-spin" /> : rows.length > 1 ? `Apply split (${rows.length} heads)` : "Apply"}
                  </button>
                </div>
              </div>
            )
          )}

          <div className="flex items-center gap-1 rounded-md bg-indigo-50 py-1 pr-2 text-[11px] font-semibold uppercase tracking-wide text-indigo-700">
            <span className="flex-1 pl-8">Head</span>
            <span className="w-[110px] text-right">Available</span>
            <span className="w-[110px] text-right">With sub-heads</span>
            <span className="w-[84px]" />
          </div>

          <div className="max-h-[300px] min-h-[140px] flex-1 overflow-y-auto pr-1">
            {loading ? (
              <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin" /></div>
            ) : (
              <>
                {tree.length === 0 && addingUnder !== "root" && (
                  <div className="py-6 text-center text-[13px] text-gray-500">
                    No heads for this account.{!allowManage && <div className="text-[11.5px] mt-1">Create or share heads on Finance › Fund Heads.</div>}
                  </div>
                )}
                {tree.map((n, i) => (
                  <HeadNode key={n.id} node={n} depth={0} direction={direction} amount={amount}
                    selectedId={value} expanded={expanded} toggle={toggle} onPick={mode === "split" ? addRow : pick} colour={colourOf(i)}
                    addingUnder={addingUnder} setAddingUnder={setAddingUnder} loanFor={loanFor} setLoanFor={setLoanFor} ctx={ctx} />
                ))}
                {allowManage && (addingUnder === "root" ? (
                  <NewHeadRow parent={null} bankCashId={bankCashId} projectCode={projectCode}
                    onCreated={(h) => { setAddingUnder(null); load(h?.id); }} onCancel={() => setAddingUnder(null)} />
                ) : (
                  <button type="button" onClick={() => setAddingUnder("root")}
                    className="mt-1 flex items-center gap-1 pl-5 text-[12px] text-[#3b6ea5] hover:underline">
                    <Plus className="h-3.5 w-3.5" /> New head
                  </button>
                ))}
              </>
            )}
          </div>

          {direction === "out" && mode === "one" && (
            <p className="text-[11px] text-gray-500">
              Greyed heads don&apos;t have enough money for this payment. Use <HandCoins className="inline h-3 w-3 text-amber-600" /> to
              take a loan from another head or another project — it moves after approval.
            </p>
          )}
        </DialogContent>
      </Dialog>
      <ConfirmDialog state={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
}
