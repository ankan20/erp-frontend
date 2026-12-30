"use client";

/**
 * Fund Heads — Finance › Accounts › Fund Heads
 *
 *   Heads      the head tree of one Bank / Cash account (+ shared heads) with
 *              balance / reserved / available, add · rename · deactivate ·
 *              delete, and the statement of the selected head.
 *              On top: every head's money bank-wise and project-wise, with loans (FundBreakdown).
 *   Charts     where the money sits / available vs reserved, for the chosen account.
 *   Transfers  Loan / Repayment / Transfer between heads — create, submit,
 *              approve · reback · reject (level-wise approval, module fund_head).
 *              A loan can come from another project; the lending project approves.
 *   Percent    how this project's receipts are divided into heads.
 *   Loans      what is still owed; receipts repay it automatically, before the split.
 *
 * Heads are common to all projects, balances are per project ("All projects" = view only) AND per
 * bank / cash account: a shared head shows in each account with that account's own money.
 */
import { shortcutForLabel } from "@/lib/shortcuts";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ChevronDown, ChevronRight, GripVertical, Loader2, Pencil, Plus, Power, RefreshCw, Scale, Share2, Trash2, Wallet,
} from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import SearchableSelect from "@/components/common/SearchableSelect";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { getLocalStorage } from "@/lib/localStorage";
import { formatAmount } from "@/helper/numberFormatter";
import { getfmtDisplaydate } from "@/helper/getfmtDisplayDate";
import {
  AdjustDialog, Adjustments, AllocationDonut, ChangeAfterSubmitSwitch, HeadBars, NewHeadDialog, SummaryCards, colourOf,
} from "./FundHeadParts";
import FundBreakdown from "./FundBreakdown";
import FundPercentages from "./FundPercentages";
import StepTabs from "@/components/common/StepTabs";
import { canPutFundMoney, fetchFundHeadSettings } from "@/components/finance/account/common/FundHeadPicker";

const EP = API_ENDPOINTS.FINANCE.FUND_HEAD;
const rs = (n) => `₹${formatAmount(Number(n || 0))}`;
const flatten = (nodes, out = []) => { nodes.forEach((n) => { out.push(n); flatten(n.children || [], out); }); return out; };

// put the siblings under parentId (null = top level) into the given id order
const reorderTree = (nodes, parentId, ids) => {
  if (parentId == null) return ids.map((id) => nodes.find((n) => n.id === id)).filter(Boolean);
  return nodes.map((n) => (n.id === parentId
    ? { ...n, children: ids.map((id) => n.children.find((c) => c.id === id)).filter(Boolean) }
    : { ...n, children: reorderTree(n.children || [], parentId, ids) }));
};

/** Checkbox list of bank / cash accounts (banks first). */
function AccountChecklist({ accounts, value, onChange, exclude }) {
  const list = accounts.filter((a) => String(a.id) !== String(exclude ?? ""));
  if (!list.length) return <p className="text-gray-500">No other bank / cash account in this project.</p>;
  const set = new Set((value || []).map(String));
  const flip = (id) => { const n = new Set(set); n.has(String(id)) ? n.delete(String(id)) : n.add(String(id)); onChange([...n].map(Number)); };
  return (
    <div className="max-h-[200px] space-y-0.5 overflow-y-auto rounded-sm border p-1.5">
      {list.map((a) => (
        <label key={a.id} className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 hover:bg-gray-50">
          <input type="checkbox" checked={set.has(String(a.id))} onChange={() => flip(a.id)} className="accent-[#3b6ea5]" />
          <span className="rounded-sm border border-[#c8c8c8] px-1 text-[10px] text-gray-600">{a.type === "CASH" ? "Cash" : "Bank"}</span>
          <span className="truncate">{a.label.replace(/^(Cash|Bank) · /, "")}</span>
        </label>
      ))}
    </div>
  );
}

/** Share a top-level head: with every account, or its own account plus the ones ticked. */
function ShareDialog({ node, accounts, projectCode, onClose, onSaved }) {
  const [all, setAll] = useState(!!node.isShared);
  const [ids, setIds] = useState((node.sharedWith || []).map((x) => x.id));
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (!all && !node.bankCashId && !ids.length) return toast.error("Tick at least one account");
    setSaving(true);
    try {
      await apiRequest({ url: `${EP.EDIT}${node.id}`, method: "PUT", data: { projectCode, isShared: all, sharedWith: all ? [] : ids } });
      toast.success(all ? `'${node.headName}' is shared with every account`
        : ids.length ? `'${node.headName}' is shared with ${ids.length} more account${ids.length > 1 ? "s" : ""}` : `'${node.headName}' is no longer shared`);
      onSaved();
    } catch (e) { toast.error(e?.message || "Could not save sharing"); } finally { setSaving(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[95vw] max-w-[460px] sm:max-w-[460px]">
        <DialogHeader><DialogTitle className="text-[15px]">Share &apos;{node.headName}&apos;</DialogTitle></DialogHeader>
        <div className="space-y-2 text-[12px]">
          {node.bankCash && !node.isShared && <p className="text-gray-600">Own account: <b>{node.bankCash}</b>. Sub-heads are shared with it.</p>}
          <label className="flex items-center gap-2"><input type="radio" checked={!all} onChange={() => setAll(false)} className="accent-[#3b6ea5]" /> Share with these bank / cash accounts</label>
          {!all && <AccountChecklist accounts={accounts} value={ids} onChange={setIds} exclude={node.bankCashId} />}
          <label className="flex items-center gap-2"><input type="radio" checked={all} onChange={() => setAll(true)} className="accent-[#3b6ea5]" /> Share with every bank / cash account</label>
          <p className="text-gray-500">The head shows in each of these accounts with its own separate balance. Money received in one account cannot be paid out from another.</p>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-[30px] rounded-sm border px-3 text-[12px]">Cancel</button>
          <button type="button" onClick={save} disabled={saving}
            className="h-[30px] rounded-sm bg-[#3b6ea5] px-4 text-[12px] font-medium text-white disabled:opacity-60">
            {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : "Save"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const STATUS_CLS = {
  Approved: "text-green-800", Rejected: "text-red-700",
  Reback: "text-amber-800", Draft: "text-gray-600",
};
const statusCls = (s) => STATUS_CLS[s] || (String(s).startsWith("Pending") ? "text-[#3b6ea5]" : "text-gray-600");

function Btn({ children, className = "", ...p }) {
  return (
    <button type="button" {...p}
      data-shortcut={p["data-shortcut"] ?? shortcutForLabel(children)}
      className={`inline-flex h-[28px] items-center gap-1 rounded-sm px-2.5 text-[12px] disabled:opacity-50 ${className}`}>
      {children}
    </button>
  );
}

// ── Heads tab ────────────────────────────────────────────────────────────────

function TreeRow({ node, depth, expanded, toggle, selectedId, onSelect, onAddChild, onRename, onStatus, onDelete, onAdjust, onShare,
  canEdit, canAdjust, colour, siblings, drag, bankId }) {
  const open = expanded.has(node.id);
  const kids = node.children || [];
  const inactive = node.status !== "Active";
  const parentKey = node.parentId ?? null;
  const canDrop = drag.cur && drag.cur.parentId === parentKey && drag.cur.id !== node.id;
  const sharedIn = depth === 0 && !node.isShared && node.bankCashId && String(node.bankCashId) !== String(bankId);
  return (
    <>
      <tr draggable={canEdit}
        onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; drag.set({ id: node.id, parentId: parentKey }); }}
        onDragEnd={() => { drag.set(null); drag.setOver(null); }}
        onDragOver={(e) => { if (canDrop) { e.preventDefault(); drag.setOver(node.id); } }}
        onDragLeave={() => drag.over === node.id && drag.setOver(null)}
        onDrop={(e) => { e.preventDefault(); if (canDrop) drag.drop(siblings, drag.cur.id, node.id, parentKey); }}
        className={`group border-b border-gray-100 text-[13px] ${selectedId === node.id ? "bg-[#e3eef9]" : "hover:bg-gray-50"} ${inactive ? "text-gray-400" : ""}
          ${drag.over === node.id && canDrop ? "outline outline-2 -outline-offset-2 outline-[#3b6ea5]" : ""} ${drag.cur?.id === node.id ? "opacity-40" : ""}`}>
        <td className="py-1.5 pr-2" style={{ paddingLeft: depth * 18 + 6 }}>
          <span className="inline-flex items-center gap-1">
            {canEdit && <GripVertical className="h-3.5 w-3.5 shrink-0 cursor-grab text-gray-300 group-hover:text-gray-500" title="Drag to move (among its siblings)" />}
            <button type="button" onClick={() => toggle(node.id)} className="w-4 text-gray-400">
              {kids.length ? (open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />) : null}
            </button>
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: colour, opacity: depth ? 0.55 : 1 }} />
            <span className="flex min-w-0 flex-wrap items-center gap-x-1">
            <button type="button" onClick={() => onSelect(node)} className={`text-left hover:underline ${depth ? "" : "font-semibold"}`}>{node.headName}</button>
            {node.isShared && depth === 0 && <span className="whitespace-nowrap rounded-sm border border-[#c8c8c8] px-1 text-[10px] text-gray-600">shared · all</span>}
            {!node.isShared && depth === 0 && (node.sharedWith || []).length > 0 && (
              <span className="whitespace-nowrap rounded-sm border border-[#c8c8c8] px-1 text-[10px] text-gray-600" title={`Shared with: ${node.sharedWith.map((x) => x.label).join(", ")}`}>
                shared · {node.sharedWith.length}
              </span>
            )}
            {sharedIn && <span className="max-w-[130px] truncate text-[11px] text-gray-500" title={`Shared into this account from ${node.bankCash}`}>from {node.bankCash}</span>}
            {inactive && <span className="rounded-sm border border-[#c8c8c8] px-1 text-[10px]">inactive</span>}
            </span>
          </span>
        </td>
        <td className="px-2 text-right tabular-nums">{rs(node.own.balance)}</td>
        <td className="px-2 text-right tabular-nums text-gray-600">{node.own.reserved ? rs(node.own.reserved) : ""}</td>
        <td className={`px-2 text-right tabular-nums font-semibold ${node.own.available < 0 ? "text-red-600" : node.own.available > 0 ? "text-gray-900" : "text-gray-400"}`}>
          {rs(node.own.available)}
          {node.own.balance > 0 && (
            <div className="ml-auto mt-0.5 flex h-1 w-[70px] overflow-hidden bg-gray-100" title="head colour = available, grey = reserved">
              <div className="h-full" style={{ width: `${Math.max(0, node.own.available) / node.own.balance * 100}%`, background: colour }} />
              <div className="h-full bg-gray-300" style={{ width: `${node.own.reserved / node.own.balance * 100}%` }} />
            </div>
          )}
        </td>
        <td className="px-2 text-right tabular-nums text-gray-500">{kids.length ? rs(node.total.available) : ""}</td>
        <td className="w-[130px] whitespace-nowrap px-1 text-right">
          {canEdit && (
            <span className="inline-flex gap-1.5 opacity-60 group-hover:opacity-100">
              {!inactive && <button type="button" title="Add sub-head" onClick={() => onAddChild(node)} className="text-gray-600"><Plus className="h-3.5 w-3.5" /></button>}
              {depth === 0 && <button type="button" title="Share with other bank / cash accounts" onClick={() => onShare(node)} className="text-gray-600"><Share2 className="h-3.5 w-3.5" /></button>}
              {!inactive && canAdjust && <button type="button" title="Adjust balance (add / reduce / set)" onClick={() => onAdjust(node)} className="text-gray-600"><Scale className="h-3.5 w-3.5" /></button>}
              <button type="button" title="Rename" onClick={() => onRename(node)} className="text-gray-600"><Pencil className="h-3.5 w-3.5" /></button>
              <button type="button" title={inactive ? "Activate" : "Deactivate"} onClick={() => onStatus(node)} className="text-gray-600"><Power className="h-3.5 w-3.5" /></button>
              <button type="button" title="Delete (not if used in a receipt / payment / transfer)" onClick={() => onDelete(node)} className="text-gray-600 hover:text-red-700"><Trash2 className="h-3.5 w-3.5" /></button>
            </span>
          )}
        </td>
      </tr>
      {open && kids.map((c) => (
        <TreeRow key={c.id} node={c} depth={depth + 1} expanded={expanded} toggle={toggle} selectedId={selectedId}
          onSelect={onSelect} onAddChild={onAddChild} onRename={onRename} onStatus={onStatus} onDelete={onDelete}
          onAdjust={onAdjust} onShare={onShare} canEdit={canEdit} canAdjust={canAdjust} colour={colour}
          siblings={kids.map((k) => k.id)} drag={drag} bankId={bankId} />
      ))}
    </>
  );
}

function Statement({ head, scope, bankId, bankLabel }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!head) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (scope) qs.set("projectCode", scope);
      if (bankId) qs.set("bankCashId", bankId);
      if (from) qs.set("fromDate", from);
      if (to) qs.set("toDate", to);
      const res = await apiRequest({ url: `${EP.STATEMENT}${head.id}/statement?${qs}`, method: "GET" });
      setData(res.data);
    } catch (e) {
      toast.error(e?.message || "Could not load statement");
    } finally {
      setLoading(false);
    }
  }, [head, scope, bankId, from, to]);

  useEffect(() => { load(); }, [load]);

  if (!head) return <div className="p-6 text-center text-[13px] text-gray-500">Click a head to see its statement.</div>;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-[12px]">
        <b className="text-[13px]">{head.path}</b><span className="text-gray-500">{scope ? `project ${scope}` : "all projects"}{bankLabel ? ` · ${bankLabel}` : ""}</span>
        <span className="ml-auto">From</span>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-[26px] rounded-sm border px-1" />
        <span>To</span>
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-[26px] rounded-sm border px-1" />
      </div>
      {data && (
        <div className="grid grid-cols-4 gap-2 text-[12px]">
          {[["Opening", data.openingBalance], ["Balance", data.current.balance], ["Reserved", data.current.reserved], ["Available", data.current.available]]
            .map(([k, v]) => <div key={k} className="rounded-sm bg-gray-50 px-2 py-1"><div className="text-gray-500">{k}</div><b>{rs(v)}</b></div>)}
        </div>
      )}
      <div className="max-h-[420px] overflow-auto rounded-sm border">
        <table className="w-full text-[12px]">
          <thead className="sticky top-0 bg-[#eef3f7] text-gray-600">
            <tr><th className="px-2 py-1 text-left">Date</th><th className="px-2 text-left">Document</th><th className="px-2 text-left">State</th>
              <th className="px-2 text-right">In</th><th className="px-2 text-right">Out</th><th className="px-2 text-right">Balance</th></tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="py-6 text-center"><Loader2 className="mx-auto h-4 w-4 animate-spin" /></td></tr>
            ) : !data?.entries?.length ? (
              <tr><td colSpan={6} className="py-6 text-center text-gray-500">No entries</td></tr>
            ) : data.entries.map((e) => (
              <tr key={e.id} className={`border-t ${e.isReversal || e.isReversed ? "text-gray-400 line-through decoration-gray-300" : ""}`}>
                <td className="px-2 py-1">{getfmtDisplaydate(e.date)}</td>
                <td className="px-2">{e.sourceLabel} {e.sourceNo}{e.projectCode ? <span className="text-gray-400"> · {e.projectCode}</span> : null}</td>
                <td className="px-2">{e.state === "RESERVED" ? <span className="text-gray-500">Reserved</span> : e.isReversal ? "Reversal" : "Posted"}</td>
                <td className="px-2 text-right tabular-nums">{e.in ? rs(e.in) : ""}</td>
                <td className="px-2 text-right tabular-nums">{e.out ? rs(e.out) : ""}</td>
                <td className="px-2 text-right tabular-nums">{e.state === "POSTED" ? rs(e.balance) : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Transfers tab ────────────────────────────────────────────────────────────

function TransferForm({ projectCode, accounts, defaultBankId, onDone }) {
  const [bankId, setBankId] = useState(String(defaultBankId || ""));   // a loan / transfer stays inside one account
  const [type, setType] = useState("LOAN");
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  // this project's heads in that account, who can lend to the chosen head, and this project's open loans
  const [allHeads, setAllHeads] = useState([]);
  const [lenders, setLenders] = useState([]);
  const [loans, setLoans] = useState([]);
  const [loanKey, setLoanKey] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const pc = encodeURIComponent(projectCode);
  useEffect(() => {
    if (!bankId) return;
    let live = true;
    Promise.all([
      apiRequest({ url: `${EP.TREE}?includeShared=true&projectCode=${pc}&bankCashId=${bankId}`, method: "GET" }),
      apiRequest({ url: `${EP.LOANS}?projectCode=${pc}`, method: "GET" }),
    ]).then(([t, l]) => {
      if (!live) return;
      setAllHeads(flatten(t.data?.tree || []).filter((h) => h.status === "Active"));
      setLoans((l.data || []).filter((x) => Number(x.outstanding) > 0 && x.borrowerProjectCode === projectCode));
    }).catch((e) => toast.error(e?.message || "Could not load heads"));
    return () => { live = false; };
  }, [reloadKey, pc, projectCode, bankId]);
  useEffect(() => {
    setLenders([]);
    if (type !== "LOAN" || !toId) return;
    let live = true;
    apiRequest({ url: `${EP.LENDERS}?projectCode=${pc}&headId=${toId}&bankCashId=${bankId}`, method: "GET" })
      .then((r) => { if (live) setLenders(r.data || []); })
      .catch((e) => toast.error(e?.message || "Could not load who can lend"));
    return () => { live = false; };
  }, [type, toId, pc, reloadKey, bankId]);
  const opts = allHeads.map((h) => ({
    id: h.id,
    label: `${h.path} — ${rs(h.own.available)} available` }));
  const lenderOpts = lenders.map((l) => ({
    id: `${l.projectCode}|${l.headId}`,
    label: `${l.isOwnProject ? "This project" : `Project ${l.projectCode}`} · ${l.path} — ${rs(l.available)} available`, ...l }));
  const lender = lenderOpts.find((l) => l.id === fromId);       // LOAN: fromId = "project|head"
  const who = (project, head) => (project === projectCode ? head : `${project} · ${head}`);
  const loanOpts = loans.map((l) => ({
    id: `${l.borrowerHeadId}-${l.lenderProjectCode}-${l.lenderHeadId}-${l.bankCashId}`,
    label: `${l.borrowerHead} owes ${who(l.lenderProjectCode, l.lenderHead)}${l.bankCash ? ` · ${l.bankCash}` : ""} — ${rs(l.outstanding)}`, ...l }));
  const loan = loanOpts.find((x) => x.id === loanKey);
  const pickLoan = (key) => {
    setLoanKey(key || "");
    const l = loanOpts.find((x) => x.id === key);
    setFromId(l ? String(l.borrowerHeadId) : "");
    setToId(l ? String(l.lenderHeadId) : "");
    setAmount(l ? String(l.outstanding) : "");
  };
  const switchType = (v) => { setType(v); setLoanKey(""); setFromId(""); setToId(""); setAmount(""); };

  const save = async (submit) => {
    if (!fromId || !toId || (type === "LOAN" && !lender)) return toast.error("Choose both heads");
    if (!(Number(amount) > 0)) return toast.error("Enter the amount");
    if (!reason.trim()) return toast.error("Enter a reason");
    setSaving(true);
    try {
      const res = await apiRequest({ url: EP.TRANSFER.CREATE, method: "POST", data: {
        projectCode, transferType: type, toHeadId: Number(toId),
        bankCashId: type === "REPAYMENT" ? loan?.bankCashId : Number(bankId),
        fromHeadId: type === "LOAN" ? lender?.headId : Number(fromId),
        otherProjectCode: type === "LOAN" ? lender?.projectCode : type === "REPAYMENT" ? loan?.lenderProjectCode : projectCode,
        amount: Number(amount), reason: reason.trim() } });
      if (submit) {
        const s = await apiRequest({ url: `${EP.TRANSFER.SUBMIT}${res.data.id}`, method: "POST" });
        toast.success(s.data?.workflowStatus === "Approved" ? `${res.data.transferNo} approved` : `${res.data.transferNo} sent for approval`);
      } else {
        toast.success(`${res.data.transferNo} saved as draft${type === "LOAN" && !lender.isOwnProject ? "" : " — the amount is held on the 'from' head"}`);
      }
      setAmount(""); setReason(""); setLoanKey(""); setFromId(""); setToId("");
      setReloadKey((k) => k + 1);
      onDone();
    } catch (e) {
      toast.error(e?.message || "Could not save transfer");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-sm border border-[#b5b5b5] bg-[#f6f9fc] p-2 text-[12px] space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <b className="text-[13px]">New transfer</b>
        {[["LOAN", "Loan"], ["REPAYMENT", "Repayment"], ["TRANSFER", "Transfer (nothing owed)"]].map(([v, l]) => (
          <label key={v} className="flex items-center gap-1"><input type="radio" checked={type === v} onChange={() => switchType(v)} className="accent-[#3b6ea5]" />{l}</label>
        ))}
      </div>
      {type !== "REPAYMENT" && (
        <div><div className="mb-0.5 text-gray-600">Bank / cash account <span className="text-gray-500">(the money stays in this account)</span></div>
          <SearchableSelect options={accounts} value={bankId} onChange={(v) => { setBankId(v ? String(v) : ""); setFromId(""); setToId(""); }}
            labelKey="label" valueKey="id" placeholder="Choose bank / cash account" searchKeys={["label"]} /></div>
      )}
      {type === "REPAYMENT" ? (
        <div className="space-y-1.5">
          <div><div className="mb-0.5 text-gray-600">Loan to repay</div>
            {loanOpts.length ? (
              <SearchableSelect options={loanOpts} value={loanKey} onChange={(v) => pickLoan(v ? String(v) : "")}
                labelKey="label" valueKey="id" placeholder="Choose an outstanding loan" searchKeys={["label"]} />
            ) : (
              <p className="rounded-sm bg-white px-2 py-1.5 text-gray-500">No outstanding loans between heads — nothing to repay.</p>
            )}
          </div>
          {loanKey && (
            <p className="rounded-sm bg-white px-2 py-1.5 text-gray-700">
              Paid back by: <b>{loan?.borrowerHead}</b> → Paid back to: <b>{loan && who(loan.lenderProjectCode, loan.lenderHead)}</b>
              <span className="ml-2 text-gray-500">(you can repay part of it — change the amount)</span>
            </p>
          )}
        </div>
      ) : type === "LOAN" ? (
        <div className="grid gap-2 md:grid-cols-2">
          <div><div className="mb-0.5 text-gray-600">Head that needs money (this project)</div>
            <SearchableSelect options={opts} value={toId ? String(toId) : ""} onChange={(v) => { setToId(v); setFromId(""); }} labelKey="label" valueKey="id" placeholder="Choose head" searchKeys={["label"]} /></div>
          <div><div className="mb-0.5 text-gray-600">Borrow from (this or another project)</div>
            <SearchableSelect options={lenderOpts} value={fromId} onChange={(v) => setFromId(v ? String(v) : "")} disabled={!toId} labelKey="label" valueKey="id"
              placeholder={!toId ? "Choose the head first" : lenderOpts.length ? "Choose who lends" : "Nobody has money in this account"} searchKeys={["label"]} /></div>
          <p className="text-gray-500 md:col-span-2">
            {lender && !lender.isOwnProject ? `Project ${lender.projectCode} approves this loan. ` : ""}
            Loans are repaid automatically from this project&apos;s next receipts, before the percentage split.
          </p>
        </div>
      ) : (
        <div className="grid gap-2 md:grid-cols-2">
          <div><div className="mb-0.5 text-gray-600">From head</div>
            <SearchableSelect options={opts} value={fromId ? String(fromId) : ""} onChange={(v) => setFromId(v)} labelKey="label" valueKey="id" placeholder="Choose head" searchKeys={["label"]} /></div>
          <div><div className="mb-0.5 text-gray-600">To head</div>
            <SearchableSelect options={opts} value={toId ? String(toId) : ""} onChange={(v) => setToId(v)} labelKey="label" valueKey="id" placeholder="Choose head" searchKeys={["label"]} /></div>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount" inputMode="decimal"
          className="h-[30px] w-[140px] rounded-sm border bg-white px-2 text-right" />
        <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason"
          className="h-[30px] min-w-[200px] flex-1 rounded-sm border bg-white px-2" />
        <Btn onClick={() => save(false)} disabled={saving} className="border border-[#3b6ea5] text-[#3b6ea5] bg-white">Save draft</Btn>
        <Btn onClick={() => save(true)} disabled={saving} className="bg-[#3b6ea5] text-white">
          {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : "Save & submit"}
        </Btn>
      </div>
    </div>
  );
}

function ActionDialog({ action, onClose, onDone }) {
  const [comments, setComments] = useState(action?.kind === "approve" ? "OK" : "");
  const [busy, setBusy] = useState(false);
  if (!action) return null;
  const { kind, row } = action;
  const go = async () => {
    if (kind !== "approve" && !comments.trim()) return toast.error("Comments are required");
    setBusy(true);
    try {
      const url = { approve: EP.TRANSFER.APPROVE, reback: EP.TRANSFER.REBACK, reject: EP.TRANSFER.REJECT }[kind];
      const res = await apiRequest({ url: `${url}${row.id}`, method: "POST", data: { comments } });
      toast.success(`${row.transferNo}: ${res.data?.workflowStatus}`);
      onDone();
    } catch (e) {
      toast.error(e?.message || "Action failed");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[95vw] max-w-[640px] sm:max-w-[640px]">
        <DialogHeader><DialogTitle className="text-[15px] capitalize">{kind} {row.transferNo}</DialogTitle></DialogHeader>
        <div className="text-[13px] text-gray-700">
          {row.transferType} of <b>{rs(row.amount)}</b> from <b>{row.isInterProject ? `${row.fromProjectCode} · ` : ""}{row.fromHead}</b> to{" "}
          <b>{row.isInterProject ? `${row.toProjectCode} · ` : ""}{row.toHead}</b>{row.bankCash ? ` in ${row.bankCash}` : ""}
        </div>
        <textarea value={comments} onChange={(e) => setComments(e.target.value)} rows={3} placeholder="Comments"
          className="w-full rounded-sm border p-2 text-[13px]" />
        <div className="flex justify-end gap-2">
          <Btn onClick={onClose} className="border">Cancel</Btn>
          <Btn onClick={go} disabled={busy} className={kind === "reject" ? "bg-red-700 text-white" : "bg-[#3b6ea5] text-white"}>
            {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <span className="capitalize">{kind}</span>}
          </Btn>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Transfers({ accounts, bankId, projectCode, canEdit, onChanged }) {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [action, setAction] = useState(null);
  const [confirm, setConfirm] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ projectCode });
      if (status) qs.set("workflowStatus", status);
      const res = await apiRequest({ url: `${EP.TRANSFER.LIST}?${qs}`, method: "GET" });
      setRows(res.data || []);
    } catch (e) {
      toast.error(e?.message || "Could not load transfers");
    } finally {
      setLoading(false);
    }
  }, [projectCode, status]);

  useEffect(() => { load(); }, [load]);
  const refresh = () => { load(); onChanged(); };

  const submit = async (r) => {
    try {
      const res = await apiRequest({ url: `${EP.TRANSFER.SUBMIT}${r.id}`, method: "POST" });
      toast.success(`${r.transferNo}: ${res.data?.workflowStatus}`);
      refresh();
    } catch (e) { toast.error(e?.message || "Submit failed"); }
  };
  const del = (r) => setConfirm({
    title: `Delete ${r.transferNo}?`,
    description: "Any amount this transfer holds on the 'from' head is released. This cannot be undone.",
    confirmLabel: "Delete", variant: "destructive",
    onConfirm: () => doDelete(r),
  });
  const doDelete = async (r) => {
    try {
      await apiRequest({ url: `${EP.TRANSFER.DELETE}${r.id}`, method: "DELETE" });
      toast.success(`${r.transferNo} deleted`);
      refresh();
    } catch (e) { toast.error(e?.message || "Delete failed"); }
  };

  return (
    <div className="space-y-2">
      {canEdit && <TransferForm key={bankId} projectCode={projectCode} accounts={accounts} defaultBankId={bankId} onDone={refresh} />}
      <div className="flex items-center gap-2 text-[12px]">
        <span>Status</span>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="h-[26px] rounded-sm border px-1">
          <option value="">All</option>
          {["Draft", "Pending_L1", "Pending_L2", "Pending_L3", "Reback", "Approved", "Rejected", "Cancelled"].map((s) => <option key={s}>{s}</option>)}
        </select>
        <Btn onClick={load} className="border"><RefreshCw className="h-3 w-3" /> Refresh</Btn>
      </div>
      <div className="overflow-auto rounded-sm border">
        <table className="w-full text-[12px]">
          <thead className="bg-[#eef3f7] text-gray-600">
            <tr><th className="px-2 py-1 text-left">No</th><th className="px-2 text-left">Date</th><th className="px-2 text-left">Type</th>
              <th className="px-2 text-left">Account</th><th className="px-2 text-left">From</th><th className="px-2 text-left">To</th><th className="px-2 text-right">Amount</th>
              <th className="px-2 text-left">Reason</th><th className="px-2 text-left">Status</th><th className="px-2" /></tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={10} className="py-6 text-center"><Loader2 className="mx-auto h-4 w-4 animate-spin" /></td></tr>
            ) : !rows.length ? (
              <tr><td colSpan={10} className="py-6 text-center text-gray-500">No transfers</td></tr>
            ) : rows.map((r) => (
              <tr key={r.id} className="border-t">
                <td className="px-2 py-1 font-medium">{r.transferNo}</td>
                <td className="px-2">{getfmtDisplaydate(r.transferDate)}</td>
                <td className="px-2">{r.transferType}{r.isAuto && <span className="ml-1 rounded-sm border border-[#c8c8c8] px-1 text-[10px] text-gray-600" title={r.reason}>auto</span>}</td>
                <td className="px-2">{r.bankCash || "—"}</td>
                <td className="px-2">{r.isInterProject && <b>{r.fromProjectCode} · </b>}{r.fromHead}</td>
                <td className="px-2">{r.isInterProject && <b>{r.toProjectCode} · </b>}{r.toHead}</td>
                <td className="px-2 text-right tabular-nums">{rs(r.amount)}</td>
                <td className="max-w-[200px] truncate px-2" title={r.reason}>{r.reason}</td>
                <td className="px-2"><span className={`whitespace-nowrap font-medium ${statusCls(r.workflowStatus)}`}>{r.workflowStatus}</span></td>
                <td className="whitespace-nowrap px-2 text-right">
                  <span className="inline-flex gap-1">
                    {r.canEdit && <Btn onClick={() => submit(r)} className="bg-[#3b6ea5] text-white">Submit</Btn>}
                    {r.canAct && <>
                      <Btn onClick={() => setAction({ kind: "approve", row: r })} className="bg-[#3b6ea5] text-white">Approve</Btn>
                      <Btn onClick={() => setAction({ kind: "reback", row: r })} className="border border-[#b5b5b5] bg-white text-gray-700">Reback</Btn>
                      <Btn onClick={() => setAction({ kind: "reject", row: r })} className="border border-[#b5b5b5] bg-white text-red-700">Reject</Btn>
                    </>}
                    {r.canDelete && <Btn onClick={() => del(r)} className="border text-red-600"><Trash2 className="h-3 w-3" /></Btn>}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {action && <ActionDialog action={action} onClose={() => setAction(null)} onDone={() => { setAction(null); refresh(); }} />}
      <ConfirmDialog state={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
}

// ── Loans tab ────────────────────────────────────────────────────────────────

function Loans({ refreshKey, projectCode }) {
  const [rows, setRows] = useState([]);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    apiRequest({ url: `${EP.LOANS}?projectCode=${encodeURIComponent(projectCode)}${settled ? "&includeSettled=true" : ""}`, method: "GET" })
      .then((r) => setRows(r.data || [])).catch((e) => toast.error(e?.message || "Could not load loans"));
  }, [settled, refreshKey, projectCode]);
  return (
    <div className="space-y-2">
      <label className="flex items-center gap-1 text-[12px]"><input type="checkbox" checked={settled} onChange={(e) => setSettled(e.target.checked)} /> Show settled</label>
      <table className="w-full rounded-sm border text-[12px]">
        <thead className="bg-[#eef3f7] text-gray-600">
          <tr><th className="px-2 py-1 text-left">Borrower (owes)</th><th className="px-2 text-left">Lender</th><th className="px-2 text-left">Account</th>
            <th className="px-2 text-right">Lent</th><th className="px-2 text-right">Repaid</th><th className="px-2 text-right">Outstanding</th></tr>
        </thead>
        <tbody>
          {!rows.length ? <tr><td colSpan={6} className="py-6 text-center text-gray-500">No loans</td></tr>
            : rows.map((r) => (
              <tr key={`${r.lenderProjectCode}-${r.lenderHeadId}-${r.borrowerProjectCode}-${r.borrowerHeadId}-${r.bankCashId}`} className="border-t">
                <td className="px-2 py-1"><b>{r.borrowerProjectCode}</b> · {r.borrowerHead}</td><td className="px-2"><b>{r.lenderProjectCode}</b> · {r.lenderHead}</td>
                <td className="px-2">{r.bankCash || "—"}</td>
                <td className="px-2 text-right tabular-nums">{rs(r.lent)}</td>
                <td className="px-2 text-right tabular-nums">{rs(r.repaid)}</td>
                <td className="px-2 text-right font-medium tabular-nums">{rs(r.outstanding)}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function FundHeadsPage({ canEdit = false }) {
  const projectCode = getLocalStorage("projectInfo")?.projectCode || "";
  const [tab, setTab] = useState("heads");
  const [allProjects, setAllProjects] = useState(false);   // view only; money is always moved in the current project
  const scope = allProjects ? "" : projectCode;
  const [accounts, setAccounts] = useState([]);
  const [bankId, setBankId] = useState("");
  const bankLabel = accounts.find((a) => String(a.id) === bankId)?.label || "";
  const [tree, setTree] = useState([]);
  const [totals, setTotals] = useState(null);
  const [showInactive, setShowInactive] = useState(false);
  const [expanded, setExpanded] = useState(new Set());
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [editor, setEditor] = useState(null);   // { mode: "rename", node, name }
  const [confirm, setConfirm] = useState(null);
  const [newHead, setNewHead] = useState(null);  // { parent } — parent null for a top-level head
  const [adjusting, setAdjusting] = useState(null);
  const [loansOut, setLoansOut] = useState(0);
  const [sharing, setSharing] = useState(null);   // root node being shared
  const [dragCur, setDragCur] = useState(null);   // { id, parentId }
  const [dragOver, setDragOver] = useState(null);

  useEffect(() => {
    if (!projectCode) return;
    apiRequest({ url: `${API_ENDPOINTS.MASTER.BANK_CASH.LIST}?projectCode=${projectCode}`, method: "GET" })
      .then((r) => {
        const list = (r.data || []).map((a) => ({
          ...a, label: `${a.type === "CASH" ? "Cash" : "Bank"} · ${[a.bankName || a.bankHolderName, a.bankAcNumber || a.bankCode].filter(Boolean).join(" — ")}` }))
          .sort((x, y) => (x.type === "CASH") - (y.type === "CASH") || x.label.localeCompare(y.label));   // banks first
        setAccounts(list);
        if (list.length) setBankId((cur) => cur || String(list[0].id));
      })
      .catch(() => toast.error("Could not load bank / cash accounts"));
  }, [projectCode]);

  const loadTree = useCallback(async () => {
    if (!bankId) return;
    setLoading(true);
    try {
      const res = await apiRequest({
        url: `${EP.TREE}?bankCashId=${bankId}&includeShared=true&includeInactive=${showInactive}&projectCode=${encodeURIComponent(scope)}`, method: "GET" });
      const t = res.data?.tree || [];
      setTree(t);
      setTotals(res.data?.totals || null);
      setExpanded((s) => (s.size ? s : new Set(t.map((n) => n.id))));
      setSelected((cur) => (cur ? flatten(t).find((n) => n.id === cur.id) || null : null));
    } catch (e) {
      toast.error(e?.message || "Could not load heads");
    } finally {
      setLoading(false);
    }
  }, [bankId, showInactive, scope]);

  useEffect(() => { loadTree(); }, [loadTree, refreshKey]);

  const flat = useMemo(() => flatten(tree), [tree]);
  const rootOf = useMemo(() => {
    const m = {};
    tree.forEach((root, i) => flatten([root]).forEach((n) => { m[n.id] = colourOf(root.headName, i); }));
    return m;
  }, [tree]);

  useEffect(() => {
    apiRequest({ url: `${EP.LOANS}?projectCode=${encodeURIComponent(projectCode)}`, method: "GET" })
      .then((r) => setLoansOut((r.data || []).filter((l) => l.borrowerProjectCode === projectCode).reduce((t, l) => t + Number(l.outstanding || 0), 0)))
      .catch(() => {});
  }, [refreshKey, projectCode]);
  // drag & drop among siblings → saved on the server, so everyone sees the same order (even after logout)
  const dropOn = async (siblings, dragId, targetId, parentId) => {
    setDragCur(null); setDragOver(null);
    const from = siblings.indexOf(dragId), to = siblings.indexOf(targetId);
    if (from < 0 || to < 0 || from === to) return;
    const ids = siblings.filter((x) => x !== dragId);
    ids.splice(ids.indexOf(targetId) + (from < to ? 1 : 0), 0, dragId);
    const before = tree;
    setTree((t) => reorderTree(t, parentId, ids));
    try {
      await apiRequest({ url: EP.REORDER, method: "POST", data: { projectCode, ids } });
    } catch (e) {
      setTree(before);
      toast.error(e?.message || "Could not save the new order");
    }
  };
  const drag = { cur: dragCur, set: setDragCur, over: dragOver, setOver: setDragOver, drop: dropOn };

  const toggle = (id) => setExpanded((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const changed = () => setRefreshKey((k) => k + 1);

  const saveEditor = async () => {
    const name = (editor?.name || "").trim();
    if (!name) return toast.error("Enter a head name");
    try {
      if (editor.mode === "rename") {
        await apiRequest({ url: `${EP.EDIT}${editor.node.id}`, method: "PUT", data: { projectCode, headName: name } });
        toast.success("Head renamed");
      } else {
        const child = editor.mode === "child";
        await apiRequest({ url: EP.CREATE, method: "POST", data: {
          projectCode, headName: name, parentId: child ? editor.node.id : null,
          bankCashId: child ? null : Number(bankId), isShared: child ? undefined : !!editor.shared } });
        if (child) setExpanded((s) => new Set(s).add(editor.node.id));
        toast.success("Head created");
      }
      setEditor(null);
      changed();
    } catch (e) {
      toast.error(e?.message || "Could not save head");
    }
  };

  const setStatus = async (node) => {
    const next = node.status === "Active" ? "Inactive" : "Active";
    try {
      await apiRequest({ url: `${EP.EDIT}${node.id}`, method: "PUT", data: { projectCode, status: next } });
      toast.success(`${node.headName} is now ${next.toLowerCase()}`);
      changed();
    } catch (e) { toast.error(e?.message || "Could not change status"); }
  };

  const remove = (node) => setConfirm({
    title: `Delete head '${node.path}'?`,
    description: "Its opening balance and manual adjustments are deleted with it. A head used in a receipt, payment or transfer can't be deleted — deactivate it instead.",
    confirmLabel: "Delete", variant: "destructive",
    onConfirm: () => doRemove(node),
  });
  const doRemove = async (node) => {
    try {
      await apiRequest({ url: `${EP.DELETE}${node.id}?projectCode=${encodeURIComponent(projectCode)}`, method: "DELETE" });
      toast.success("Head deleted");
      if (selected?.id === node.id) setSelected(null);
      changed();
    } catch (e) { toast.error(e?.message || "Could not delete head"); }
  };

  return (
    <div className="space-y-2 p-2">
      <div className="flex flex-wrap items-center gap-2 rounded-sm border border-[#b5b5b5] bg-[#eef3f7] px-2.5 py-1.5 text-gray-800">
        <Wallet className="h-4 w-4 text-gray-600" />
        <b className="text-[14px]">Fund Heads</b>
        <div className="ml-2 w-[320px] rounded-sm bg-white text-gray-800">
          <SearchableSelect options={accounts} value={bankId} onChange={(v) => { setBankId(v ? String(v) : ""); setSelected(null); setExpanded(new Set()); }}
            labelKey="label" valueKey="id" placeholder="Select bank / cash account" searchKeys={["label", "bankCode"]} />
        </div>
        <div className="inline-flex overflow-hidden rounded-sm border border-[#b5b5b5] text-[12px]" role="group" aria-label="Whose balances to show">
          {[[false, `Project ${projectCode}`], [true, "All projects"]].map(([v, l]) => (
            <button key={l} type="button" aria-pressed={allProjects === v} onClick={() => setAllProjects(v)}
              className={`px-2.5 py-1 ${allProjects === v ? "bg-[#3b6ea5] font-semibold text-white" : "bg-white text-gray-700"}`}>{l}</button>
          ))}
        </div>
        <ChangeAfterSubmitSwitch projectCode={projectCode} fetchSettings={fetchFundHeadSettings} />
      </div>
      <StepTabs label="Fund head views" value={tab} onChange={setTab}
        tabs={[["heads", "Heads"], ["percent", "Percentage Split"], ["transfers", "Transfers & Loans"], ["adjustments", "Adjustments"], ["loans", "Outstanding Loans"], ["charts", "Charts"]].map(([value, label]) => ({ value, label }))} />

      <SummaryCards totals={totals} headCount={flat.length} loansOutstanding={loansOut} />

      {tab === "heads" && <FundBreakdown scope={scope} refreshKey={refreshKey} />}

      {tab === "charts" && (
        <div className="grid gap-2 lg:grid-cols-2">
          <div className="rounded-sm border border-[#b5b5b5] bg-white p-2.5">
            <p className="-mx-2.5 -mt-2.5 mb-2 border-b border-[#b5b5b5] bg-[#eef3f7] px-2.5 py-1 text-[12px] font-semibold text-gray-700">Where the money sits</p>
            <AllocationDonut tree={tree} />
          </div>
          <div className="rounded-sm border border-[#b5b5b5] bg-white p-2.5">
            <p className="-mx-2.5 -mt-2.5 mb-2 border-b border-[#b5b5b5] bg-[#eef3f7] px-2.5 py-1 text-[12px] font-semibold text-gray-700">Available vs reserved — top heads</p>
            <HeadBars flat={flat} rootColour={(h) => rootOf[h.id]} onSelect={(h) => { setSelected(h); setTab("heads"); }} />
          </div>
        </div>
      )}

      {tab === "heads" && (
        <div className="grid gap-2 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <div className="rounded-sm border border-[#b5b5b5] bg-white p-2">
            <div className="mb-1 flex items-center gap-2 text-[12px]">
              {canEdit && <Btn onClick={() => setNewHead({ parent: null })} className="bg-[#3b6ea5] text-white"><Plus className="h-3 w-3" /> New head</Btn>}
              <label className="flex items-center gap-1"><input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} /> Show inactive</label>
              <Btn onClick={changed} className="ml-auto border"><RefreshCw className="h-3 w-3" /></Btn>
            </div>
            <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-y border-[#b5b5b5] bg-[#eef3f7] text-[12px] text-gray-700">
                <tr><th className="py-1 pl-6 text-left">Head</th><th className="px-2 text-right">Balance</th><th className="px-2 text-right">Reserved</th>
                  <th className="px-2 text-right">Available</th><th className="px-2 text-right">With sub-heads</th><th /></tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={6} className="py-6 text-center"><Loader2 className="mx-auto h-4 w-4 animate-spin" /></td></tr>
                ) : !tree.length ? (
                  <tr><td colSpan={6} className="py-6 text-center text-[13px] text-gray-500">{bankId ? "No heads yet for this account." : "Select a bank / cash account."}</td></tr>
                ) : tree.map((n) => (
                  <TreeRow key={n.id} node={n} depth={0} expanded={expanded} toggle={toggle} selectedId={selected?.id} onSelect={setSelected}
                    onAddChild={(node) => setNewHead({ parent: { ...node, sharedAccountIds: (n.sharedWith || []).map((x) => x.id) } })} onAdjust={setAdjusting} colour={rootOf[n.id]}
                    onRename={(node) => setEditor({ mode: "rename", node, name: node.headName })}
                    onStatus={setStatus} onDelete={remove} onShare={setSharing} canEdit={canEdit} canAdjust={!allProjects}
                    siblings={tree.map((x) => x.id)} drag={drag} bankId={bankId} />
                ))}
              </tbody>
            </table>
            </div>
          </div>
          <div className="rounded-sm border border-[#b5b5b5] bg-white p-2"><Statement head={selected} scope={scope} bankId={bankId} bankLabel={bankLabel} key={`${selected?.id}-${refreshKey}`} /></div>
        </div>
      )}

      {sharing && (
        <ShareDialog node={sharing} accounts={accounts} projectCode={projectCode}
          onClose={() => setSharing(null)} onSaved={() => { setSharing(null); changed(); }} />
      )}
      {canEdit && tab === "heads" && tree.length > 1 && (
        <p className="-mt-1 text-[11px] text-gray-500">Tip: drag a head by its handle to move it among its siblings — the order is saved for everyone.</p>
      )}

      {tab === "transfers" && (
        <div className="rounded-sm border border-[#b5b5b5] bg-white p-2">
          <Transfers accounts={accounts} bankId={bankId} projectCode={projectCode} canEdit={canEdit} onChanged={changed} />
        </div>
      )}

      {tab === "percent" && (
        <div className="rounded-sm border border-[#b5b5b5] bg-white p-2">
          <FundPercentages bankId={bankId} projectCode={projectCode} heads={flat} colourFor={(id) => rootOf[id]} canEdit={canEdit} />
        </div>
      )}

      {tab === "adjustments" && (
        <div className="rounded-sm border border-[#b5b5b5] bg-white p-2">
          <Adjustments bankId={bankId} projectCode={projectCode} canEdit={canEdit} refreshKey={refreshKey} onChanged={changed} />
        </div>
      )}

      {tab === "loans" && <div className="rounded-sm border border-[#b5b5b5] bg-white p-2"><Loans refreshKey={refreshKey} projectCode={projectCode} /></div>}

      {newHead && (
        <NewHeadDialog open onClose={() => setNewHead(null)} accounts={accounts} defaultBankId={bankId} parent={newHead.parent}
          projectCode={projectCode} canPutMoney={canEdit || canPutFundMoney()}
          onSaved={(h) => {
            if (newHead.parent) setExpanded((x) => new Set(x).add(newHead.parent.id));
            setNewHead(null);
            if (!newHead.parent && h && !h.isShared && h.bankCashId && String(h.bankCashId) !== String(bankId)) setBankId(String(h.bankCashId));
            changed();
          }} />
      )}

      {adjusting && (
        <AdjustDialog head={adjusting} projectCode={projectCode} bankId={bankId} bankLabel={bankLabel} onClose={() => setAdjusting(null)}
          onSaved={() => { setAdjusting(null); changed(); }} />
      )}

      <ConfirmDialog state={confirm} onClose={() => setConfirm(null)} />

      {editor && (
        <Dialog open onOpenChange={(o) => !o && setEditor(null)}>
          <DialogContent className="w-[95vw] max-w-[440px] sm:max-w-[440px]">
            <DialogHeader><DialogTitle className="text-[15px]">
              {editor.mode === "rename" ? `Rename '${editor.node.headName}'` : editor.mode === "child" ? `New sub-head under '${editor.node.path}'` : "New head"}
            </DialogTitle></DialogHeader>
            <input autoFocus value={editor.name} onChange={(e) => setEditor({ ...editor, name: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && saveEditor()} placeholder="Head name"
              className="h-[32px] w-full rounded-sm border px-2 text-[13px]" />
            {editor.mode === "new" && (
              <label className="flex items-center gap-1 text-[12px]">
                <input type="checkbox" checked={!!editor.shared} onChange={(e) => setEditor({ ...editor, shared: e.target.checked })} />
                Shared — usable from every bank / cash account
              </label>
            )}
            <div className="flex justify-end gap-2">
              <Btn onClick={() => setEditor(null)} className="border">Cancel</Btn>
              <Btn onClick={saveEditor} className="bg-[#3b6ea5] text-white">Save</Btn>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
