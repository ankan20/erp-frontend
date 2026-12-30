"use client";

/**
 * Fund Head picker — the field + pop-up used on Receipt (money IN) and
 * Payment (money OUT) forms.
 *
 * The pop-up shows the head tree of the chosen Bank / Cash account plus shared
 * heads, each with its own available money.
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
 * The pop-up is one table on the right of the screen: every head with its
 * available money, under "Current" this document's part in % and ₹ (typing one
 * fills the other), and the two together under "Cumulative" (payment: what is
 * left). A saved document is already inside the balances, so the server sends
 * `before` = available without it. The page behind stays readable.
 *
 * Props: bankCashId, bankLabel (shown in the pop-up), amount, value (head id), valueLabel, onChange(id, path),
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

// ids of the heads above a head, so its row can be opened in the table
function parentsOf(all, id) {
  const out = [];
  let p = all.find((n) => n.id === all.find((x) => x.id === id)?.parentId);
  while (p) { out.push(p.id); const up = p.parentId; p = all.find((n) => n.id === up); }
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

function LoanForm({ borrower, need, projectCode, bankCashId, onDone, onCancel }) {
  // who can lend: this project's other heads first, then other projects (their approvers decide)
  const [lenders, setLenders] = useState(null);
  const [fromKey, setFromKey] = useState("");
  const short = Math.max(0, Number(need || 0) - Number(borrower.before ?? borrower.own.available));
  const [amount, setAmount] = useState(short ? short.toFixed(2) : "");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const keyOf = (l) => `${l.projectCode}|${l.headId}`;
  const from = (lenders || []).find((l) => keyOf(l) === fromKey);

  useEffect(() => {
    let live = true;
    const qs = new URLSearchParams({ projectCode, headId: String(borrower.id), bankCashId: String(bankCashId) });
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
  }, [projectCode, borrower.id, bankCashId]); // eslint-disable-line react-hooks/exhaustive-deps

  const send = async () => {
    if (!from) return toast.error("Choose the head to borrow from");
    if (!(Number(amount) > 0)) return toast.error("Enter the loan amount");
    if (!reason.trim()) return toast.error("Enter a reason");
    setSaving(true);
    try {
      const res = await apiRequest({
        url: EP.TRANSFER.CREATE, method: "POST",
        data: { projectCode, otherProjectCode: from.projectCode, transferType: "LOAN", fromHeadId: from.headId, toHeadId: borrower.id, bankCashId: Number(bankCashId),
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
              className="h-[28px] !w-0 min-w-0 flex-1 rounded-sm border border-gray-300 bg-white px-1 text-[12px]">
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
              className="h-[28px] !w-[110px] shrink-0 rounded-sm border border-gray-300 px-2 text-right" />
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

const cellInput = "h-[26px] w-full rounded-sm border bg-white px-1.5 text-right text-[12.5px] tabular-nums outline-none focus:border-[#3b6ea5] disabled:cursor-not-allowed disabled:!border-gray-300 disabled:!bg-[#e6e8eb] disabled:!text-gray-600";

/** Share of the total in %, kept in step with the ₹ amount next to it. */
function PercentInput({ amount, total, onAmount, disabled, label }) {
  const [draft, setDraft] = useState(null);     // text while typing, else derived from the amount
  return (
    <input value={draft ?? pctOf(amount, total)} inputMode="decimal" aria-label={label} disabled={disabled}
      onChange={(e) => {
        const v = e.target.value.replace(/[^0-9.]/g, "");
        setDraft(v);
        onAmount(v === "" ? "" : Math.round(total * (Number(v) || 0)) / 100);
      }}
      onBlur={() => setDraft(null)}
      className={`${cellInput} border-gray-300`} />
  );
}

// amount colour: green when there is money, grey at zero, red when overdrawn
const amtCls = (v) => (Number(v) < 0 ? "text-red-600 font-semibold" : Number(v) > 0 ? "text-emerald-700 font-semibold" : "text-gray-400");

const TD = "border border-[var(--erp-panel-border)] px-2 py-[3px]";
const COLS = 5;

/** Head's money together with this document's part: receipt adds, payment takes away. */
function CumulativeCell({ headId, before, ctx, tint }) {
  const now = ctx.splitMode ? Number(ctx.partOf(headId)?.amount) || 0 : ctx.selectedId === headId ? ctx.total : 0;
  const sum = Math.round((before + (ctx.isOut ? -now : now)) * 100) / 100;
  return <td style={tint} className={`${TD} text-right tabular-nums ${amtCls(sum)}`}>{rs(sum)}</td>;
}

/** The two "Current" cells of a head: % and ₹ in split mode, plain figures otherwise. */
function CurrentCells({ headId, name, path, available, usable, ctx, tint }) {
  const part = ctx.partOf(headId);
  if (!ctx.splitMode) {
    const on = ctx.selectedId === headId && ctx.total > 0;
    return (
      <>
        <td style={tint} className={`${TD} text-right tabular-nums`}>{on ? "100" : ""}</td>
        <td style={tint} className={`${TD} text-right font-semibold tabular-nums`}>{on ? rs(ctx.total) : ""}</td>
      </>
    );
  }
  const off = ctx.readOnly || ctx.total <= 0 || (!usable && !part);
  const over = ctx.isOut && available != null && Number(part?.amount) > Number(available);
  return (
    <>
      <td style={tint} className={`${TD} !px-1`}>
        <PercentInput amount={part?.amount} total={ctx.total} disabled={off} label={`${name} percent`}
          onAmount={(a) => ctx.setPart(headId, path, a, true)} />
      </td>
      <td style={tint} className={`${TD} !px-1`}>
        <input value={part?.amount ?? ""} inputMode="decimal" disabled={off} aria-label={`${name} amount`}
          title={over ? "More than this head has available" : undefined}
          onChange={(e) => ctx.setPart(headId, path, e.target.value.replace(/[^0-9.]/g, ""))}
          className={`${cellInput} ${over ? "border-red-400 !bg-red-50 text-red-700" : "border-gray-300"}`} />
      </td>
    </>
  );
}

function HeadNode({ node, depth, ctx, colour }) {
  const { expanded, toggle, addingUnder, setAddingUnder, loanFor, setLoanFor, splitMode, isOut } = ctx;
  const open = expanded.has(node.id);
  const hasKids = node.children?.length > 0;
  const before = Number(node.before ?? node.own.available);
  const usable = node.status === "Active" && (!isOut || splitMode || node.canUse !== false);
  const isSel = splitMode ? Number(ctx.partOf(node.id)?.amount) > 0 : ctx.selectedId === node.id;
  // soft shade of the head's own colour: stronger when it is in use, lightest on sub-heads.
  // Inline (not !important) so the theme's focus / selected-cell marks still show on top.
  const tint = { backgroundColor: `${colour}${isSel ? "42" : depth === 0 ? "1c" : "0f"}` };

  return (
    <>
      <tr className="bg-white">
        <td className={TD} style={{ ...tint, boxShadow: `inset 4px 0 0 ${colour}${isSel ? "" : "80"}` }}>
          <div className="flex items-center gap-1" style={{ paddingLeft: depth * 16 }}>
            <button type="button" onClick={() => toggle(node.id)} disabled={!hasKids} className="w-4 shrink-0 text-gray-600"
              aria-label={hasKids ? `${open ? "Close" : "Open"} ${node.headName}` : undefined}>
              {hasKids ? (open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />) : null}
            </button>
            <button type="button" disabled={!usable || ctx.readOnly} onClick={() => ctx.onPick(node)}
              className={`min-w-0 flex-1 truncate text-left ${usable ? "text-gray-900 disabled:cursor-not-allowed" : "cursor-not-allowed text-gray-400"} ${depth === 0 ? "font-semibold" : ""}`}
              title={ctx.readOnly ? "Click Edit to change" : !usable ? (node.status === "Active" ? "Not enough money in this head" : "This head is not active")
                : splitMode ? "Put what is left on this head (click again to take it off)" : "Choose this head"}>
              {node.headName}
              {node.isShared && depth === 0 && <span className="ml-1 text-[11px] font-normal text-gray-500">(shared)</span>}
            </button>
            {isOut && !ctx.readOnly && !splitMode && !usable && node.status === "Active" && (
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
                      if (ctx.selectedId === node.id) ctx.clear();
                      ctx.reload();
                    } catch (e) { toast.error(e?.message || "Could not delete head"); }
                  },
                })}><Trash2 className="h-3.5 w-3.5" /></button>
            )}
          </div>
        </td>
        <td style={tint} className={`${TD} text-right tabular-nums ${amtCls(before)}`}
            title={`Now: balance ${rs(node.own.balance)} · reserved ${rs(node.own.reserved)}`}>
          {rs(before)}
        </td>
        <CurrentCells headId={node.id} name={node.headName} path={node.path} available={before} usable={usable} ctx={ctx} tint={tint} />
        <CumulativeCell headId={node.id} before={before} ctx={ctx} tint={tint} />
      </tr>
      {loanFor === node.id && (
        <tr><td colSpan={COLS} className={TD}>
          <LoanForm borrower={node} need={ctx.total} projectCode={ctx.projectCode} bankCashId={ctx.bankCashId}
            onDone={() => { setLoanFor(null); ctx.reload(); }} onCancel={() => setLoanFor(null)} />
        </td></tr>
      )}
      {open && node.children?.map((c) => <HeadNode key={c.id} node={c} depth={depth + 1} ctx={ctx} colour={colour} />)}
      {open && addingUnder === node.id && (
        <tr><td colSpan={COLS} className={TD}>
          <NewHeadRow parent={node} projectCode={ctx.projectCode}
            onCreated={(h) => { setAddingUnder(null); ctx.reload(h?.id); }} onCancel={() => setAddingUnder(null)} />
        </td></tr>
      )}
    </>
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
  bankCashId, bankLabel, amount, value, valueLabel, onChange, direction = "out", disabled, projectCode, error,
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
  const [editing, setEditing] = useState(false);
  // a saved document opens for viewing; its heads open up only after Edit (on the form, or in the pop-up)
  const readOnly = lockedChange && !editing;

  useEffect(() => { setLabel(valueLabel || ""); }, [valueLabel]);

  const load = useCallback(async (focusId) => {
    if (!bankCashId) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({ bankCashId: String(bankCashId), includeShared: "true" });
      if (projectCode) qs.set("projectCode", projectCode);      // balances are per project
      if (direction === "out" && Number(amount) > 0) qs.set("amount", String(amount));
      if (lockedDoc?.sourceId) { qs.set("sourceType", lockedDoc.sourceType); qs.set("sourceId", String(lockedDoc.sourceId)); }
      const res = await apiRequest({ url: `${EP.TREE}?${qs.toString()}`, method: "GET" });
      const t = res.data?.tree || [];
      setTree(t);
      setTotals(res.data?.totals || null);
      // open the path to the selected / new head, and roots by default
      const all = flatten(t);
      const want = new Set(expanded.size ? expanded : t.map((n) => n.id));
      [focusId || value, ...(split || []).map((r) => r.headId)].forEach((id) => parentsOf(all, id).forEach((p) => want.add(p)));
      setExpanded(want);
      if (value && !label) setLabel(all.find((n) => n.id === value)?.path || "");
    } catch (e) {
      toast.error(e?.message || "Could not load fund heads");
    } finally {
      setLoading(false);
    }
  }, [bankCashId, projectCode, amount, direction, value, lockedDoc?.sourceId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (open) load(); }, [open, load]);

  const openPicker = () => {
    setEditing(false);
    if (isSplit) { setMode("split"); setRows(split.map((r) => ({ ...r }))); }
    else { setMode("one"); setRows(value ? [{ headId: value, path: label, amount: Number(amount) || 0 }] : []); }
    setOpen(true);
  };
  const total = Number(amount) || 0;
  const sumOf = (list) => list.reduce((t, r) => t + (Number(r.amount) || 0), 0);
  const splitSum = sumOf(rows);
  const left = Math.round((total - splitSum) * 100) / 100;
  // clicking a head's name puts what is left on it, or takes it off again
  const addRow = (node) => {
    setRows((cur) => (cur.some((r) => r.headId === node.id && Number(r.amount) > 0) ? cur.filter((r) => r.headId !== node.id)
      : [...cur.filter((r) => r.headId !== node.id), { headId: node.id, path: node.path, amount: Math.max(0, Math.round((total - sumOf(cur)) * 100) / 100) }]));
  };
  // typing in a head's % or ₹ cell; an emptied cell takes the head out
  const setPart = (headId, path, amt, fromPercent) => setRows((cur) => {
    if (amt === "") return cur.filter((r) => r.headId !== headId);
    const others = cur.filter((r) => r.headId !== headId);
    let a = amt;
    if (fromPercent && Number(a) > 0) {      // percentages that make 100 must not miss the total by paise
      const gap = Math.round((total - sumOf(others) - Number(a)) * 100) / 100;
      if (gap !== 0 && Math.abs(gap) <= 0.005 * (others.length + 1)) a = Math.round((Number(a) + gap) * 100) / 100;
    }
    return cur.some((r) => r.headId === headId) ? cur.map((r) => (r.headId === headId ? { ...r, amount: a } : r))
      : [...cur, { headId, path, amount: a }];
  });
  const nodeOf = (id) => flatten(tree).find((n) => n.id === id);
  // a head's colour = its top-level head's colour in the tree (same as the rows below)
  const headColour = useMemo(() => {
    const m = {};
    tree.forEach((root, i) => flatten([root]).forEach((n) => { m[n.id] = colourOf(root.headName, i); }));
    return m;
  }, [tree]);
  const used = rows.filter((r) => Number(r.amount) > 0);      // heads left at 0 are simply not part of the split
  const rowsValid = used.length >= 1 && Math.abs(left) < 0.005;

  const applySplit = async () => {
    const clean = used.map((r) => ({ headId: r.headId, path: r.path, amount: Math.round(Number(r.amount) * 100) / 100 }));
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

  const strays = tree.length ? rows.filter((r) => !flat.some((n) => n.id === r.headId)) : [];   // in the split, but no longer in this account
  const oneOn = mode === "one" && total > 0 && !!value && !isSplit;
  const currentTotal = mode === "split" ? splitSum : oneOn ? total : 0;
  const beforeTotal = Number(totals?.before ?? totals?.available ?? 0);
  const inTable = currentTotal - (mode === "split" ? sumOf(strays) : 0);
  const cumulativeTotal = Math.round((beforeTotal + (direction === "out" ? -inTable : inTable)) * 100) / 100;

  const ctx = { projectCode, bankCashId, allowManage, reload: load, confirm: setConfirm,
    isOut: direction === "out", total, readOnly, selectedId: isSplit ? null : value, onPick: mode === "split" ? addRow : pick,
    partOf: (id) => rows.find((r) => r.headId === id), setPart,
    expanded, toggle, addingUnder, setAddingUnder, loanFor, setLoanFor,
    clear: () => { setLabel(""); onSplitChange?.([]); onChange?.(null, ""); },
    splitMode: mode === "split" };
  const splitTitle = isSplit ? split.map((r) => `${r.path}: ${rs(r.amount)}`).join("\n") : "";

  return (
    <div className="flex-1">
      <div className="flex items-center gap-1">
        <button type="button" disabled={fieldDisabled || !bankCashId || changing} onClick={openPicker}
          className={`flex h-[30px] flex-1 items-center gap-2 truncate rounded-sm border px-2 text-left text-[13px] ${
            error ? "border-red-500 bg-red-50"
              : lockedChange ? "border-[#7fa37f] bg-[#edf8ed] text-gray-600 hover:border-[#3b6ea5]"
              : fieldDisabled ? "border-[#7fa37f] bg-[#edf8ed] text-gray-500" : "border-gray-300 bg-white hover:border-[#3b6ea5]"}`}
          title={!bankCashId ? "Choose the bank / cash account first"
            : lockedChange ? "Click to see the fund heads"
            : isSplit ? splitTitle : label || "Choose fund head"}>
          <Wallet className="h-3.5 w-3.5 shrink-0 text-[#3b6ea5]" />
          {isSplit ? (
            <span className="flex min-w-0 items-center gap-1 truncate">
              <span className="shrink-0 rounded bg-indigo-100 px-1.5 text-[11px] font-semibold text-indigo-700">Split · {split.length} heads</span>
              {split.map((r, i) => (
                <span key={r.headId} className="inline-flex shrink-0 items-center gap-1 text-[12px]">
                  <span className="h-2 w-2 rounded-full" style={{ background: headColour[r.headId] || colourOf(String(r.path || "").split(" › ")[0], i) }} />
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
      {error && <p className="mt-0.5 text-[11px] text-red-500">{error}</p>}

      <Dialog open={open} onOpenChange={setOpen}>
        {/* right side of the screen, page behind neither blurred nor dimmed */}
        <DialogContent overlayClassName="bg-transparent supports-backdrop-filter:backdrop-blur-none"
          className="erp-dialog erp-dialog-lg top-2 right-2 bottom-2 left-auto flex translate-x-0 translate-y-0 flex-col">
          <DialogHeader>
            <DialogTitle>
              {direction === "in" ? "Put this receipt into a fund head" : "Pay from a fund head"}
            </DialogTitle>
          </DialogHeader>
          <div className="flex min-h-0 flex-1 flex-col gap-2.5 p-3">

          <table className="w-full border-collapse bg-white text-[12.5px]">
            <tbody>
              <tr>
                <th className={`${TD} w-[96px] whitespace-nowrap bg-[var(--erp-panel-bg)] text-left font-semibold text-gray-700`}>Site Code</th>
                <td className={`${TD} w-[110px] font-semibold text-gray-900`}>{projectCode || "—"}</td>
                <th className={`${TD} w-[96px] whitespace-nowrap bg-[var(--erp-panel-bg)] text-left font-semibold text-gray-700`}>Bank / Cash</th>
                <td className={`${TD} text-gray-900`}>{bankLabel || "—"}</td>
              </tr>
              <tr>
                <th className={`${TD} bg-[var(--erp-panel-bg)] text-left font-semibold text-gray-700`}>{direction === "in" ? "To divide" : "Payment"}</th>
                <td className={`${TD} text-right font-semibold tabular-nums text-gray-900`}>{rs(total)}</td>
                <th className={`${TD} bg-[var(--erp-panel-bg)] text-left font-semibold text-gray-700`}>Available</th>
                <td className={`${TD} tabular-nums text-gray-900`}>
                  <b>{rs(totals?.available)}</b>
                  {totals?.reserved > 0 && <span className="ml-2 text-amber-700">reserved {rs(totals.reserved)}</span>}
                </td>
              </tr>
            </tbody>
          </table>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px]">
            {[["one", "One head"], ["split", "Split across heads"]].map(([k, l]) => (
              <label key={k} className={`flex items-center gap-1.5 ${readOnly ? "cursor-not-allowed text-gray-500" : "cursor-pointer"}`}>
                <input type="radio" name="fundHeadMode" checked={mode === k} disabled={readOnly} className="accent-[#3b6ea5] disabled:cursor-not-allowed"
                  onChange={() => { setMode(k); if (k === "split" && rows.length === 1) setRows([{ ...rows[0], amount: total }]); }} />
                {l}
              </label>
            ))}
            {defaultSplit.length > 0 && !lockedChange && (
              <button type="button" className="ml-auto text-[12px] text-[#3b6ea5] hover:underline"
                onClick={() => {
                  setMode("split"); setRows(defaultSplit.map((r) => ({ ...r })));
                  setExpanded((cur) => new Set([...cur, ...defaultSplit.flatMap((r) => parentsOf(flat, r.headId))]));
                }}>Use project percentages</button>
            )}
          </div>
          {mode === "split" && total <= 0 && (
            <p className="border border-amber-300 bg-amber-50 px-2 py-1.5 text-[12px] text-amber-800">Enter the {direction === "in" ? "receipt" : "payment"} amount first, then split it.</p>
          )}

          <div className="min-h-0 flex-1 overflow-auto">
            {loading ? (
              <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin" /></div>
            ) : (
              <table className="erp-skin w-full min-w-[620px] table-fixed border-separate border-spacing-0 border-l border-t border-[var(--erp-panel-border)] [&_td]:!border-l-0 [&_td]:!border-t-0 [&_th]:!border-l-0 [&_th]:!border-t-0 text-[12.5px]">
                <colgroup><col /><col className="w-[120px]" /><col className="w-[84px]" /><col className="w-[130px]" /><col className="w-[125px]" /></colgroup>
                <thead className="sticky top-0 z-10 bg-[var(--erp-head-bg)] text-white">
                  <tr>
                    <th rowSpan={2} className={`${TD} text-left`}>Head</th>
                    <th rowSpan={2} className={`${TD} text-right`}>{lockedDoc?.sourceId ? `Before this ${direction === "in" ? "receipt" : "payment"}` : "Available"}</th>
                    <th colSpan={2} className={`${TD} text-center`}>Current</th>
                    <th rowSpan={2} className={`${TD} text-right`}
                      title={direction === "in" ? "Money before + this receipt" : "Money before − this payment"}>
                      {direction === "in" ? "Cumulative" : "Balance after"}</th>
                  </tr>
                  <tr>
                    <th className={`${TD} text-right`}>%</th>
                    <th className={`${TD} text-right`}>Amount (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {tree.length === 0 && addingUnder !== "root" && (
                    <tr><td colSpan={COLS} className={`${TD} py-6 text-center text-gray-500`}>
                      No heads for this account.{!allowManage && " Create or share heads on Finance › Fund Heads."}
                    </td></tr>
                  )}
                  {tree.map((n, i) => <HeadNode key={n.id} node={n} depth={0} ctx={ctx} colour={colourOf(n.headName, i)} />)}
                  {mode === "split" && strays.map((r) => (
                    <tr key={r.headId} className="[&>td]:!bg-[#fff3c4]">
                      <td className={`${TD} truncate`} title={r.path}>{r.path} <span className="text-[11px] text-red-600">(not in this account)</span></td>
                      <td className={TD} />
                      <CurrentCells headId={r.headId} name={r.path} path={r.path} usable={false} ctx={ctx} />
                      <td className={TD} />
                    </tr>
                  ))}
                  {allowManage && (
                    <tr><td colSpan={COLS} className={TD}>
                      {addingUnder === "root" ? (
                        <NewHeadRow parent={null} bankCashId={bankCashId} projectCode={projectCode}
                          onCreated={(h) => { setAddingUnder(null); load(h?.id); }} onCancel={() => setAddingUnder(null)} />
                      ) : (
                        <button type="button" onClick={() => setAddingUnder("root")}
                          className="flex items-center gap-1 text-[12px] text-[#3b6ea5] hover:underline">
                          <Plus className="h-3.5 w-3.5" /> New head
                        </button>
                      )}
                    </td></tr>
                  )}
                </tbody>
                <tfoot className="sticky bottom-0 z-10 bg-[var(--erp-total-bg)] font-bold text-gray-900">
                  <tr>
                    <td className={TD}>Total</td>
                    <td className={`${TD} text-right tabular-nums`}>{rs(beforeTotal)}</td>
                    <td className={`${TD} text-right tabular-nums`}>{pctOf(currentTotal, total) || "0"}</td>
                    <td className={`${TD} text-right tabular-nums`}>{rs(currentTotal)}</td>
                    <td className={`${TD} text-right tabular-nums`}>{rs(cumulativeTotal)}</td>
                  </tr>
                </tfoot>
              </table>
            )}
          </div>

          {readOnly && (
            <div className="flex items-center justify-end gap-3 text-[12.5px]">
              <span className="text-gray-500">View only. Click Edit to change the fund heads.</span>
              <button type="button" disabled={loading} onClick={() => setEditing(true)}
                className="h-[30px] rounded-sm bg-[#3b6ea5] px-5 font-medium text-white hover:bg-[#2c5580] disabled:opacity-40">Edit</button>
            </div>
          )}
          {lockedChange && editing && mode === "one" && (
            <p className="text-right text-[12px] text-gray-600">Click a head to choose it. It is saved at once.</p>
          )}
          {!readOnly && mode === "split" && total > 0 && (
            <div className="flex flex-wrap items-center justify-end gap-3 text-[12.5px]">
              {left > 0.005 && used.length > 0 && (
                <button type="button" className="text-[12px] text-[#3b6ea5] hover:underline"
                  onClick={() => { const last = used[used.length - 1]; setPart(last.headId, last.path, Math.round((Number(last.amount) + left) * 100) / 100); }}>
                  Put the rest on the last head
                </button>
              )}
              <span className={`font-semibold tabular-nums ${Math.abs(left) < 0.005 ? "text-emerald-700" : left > 0 ? "text-amber-700" : "text-red-600"}`}>
                {Math.abs(left) < 0.005 ? "Adds up" : left > 0 ? `${rs(left)} left` : `${rs(-left)} too much`}
              </span>
              <button type="button" disabled={!rowsValid || changing || loading} onClick={applySplit}
                className="h-[30px] rounded-sm bg-[#3b6ea5] px-4 font-medium text-white hover:bg-[#2c5580] disabled:opacity-40">
                {changing ? <Loader2 className="h-3 w-3 animate-spin" /> : lockedChange ? "Save" : used.length > 1 ? `Apply split (${used.length} heads)` : "Apply"}
              </button>
            </div>
          )}

          {direction === "out" && mode === "one" && !readOnly && (
            <p className="text-[11px] text-gray-500">
              Greyed heads don&apos;t have enough money for this payment. Use <HandCoins className="inline h-3 w-3 text-amber-600" /> to
              take a loan from another head or another project — it moves after approval.
            </p>
          )}
          </div>
        </DialogContent>
      </Dialog>
      <ConfirmDialog state={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
}
