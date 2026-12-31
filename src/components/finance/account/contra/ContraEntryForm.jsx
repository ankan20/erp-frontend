"use client";

import { useEffect, useState }          from "react";
import { Controller }                    from "react-hook-form";
import { useFormWithToast as useForm }   from "@/hooks/useFormWithToast";
import { z }                             from "zod";
import { zodResolver }                   from "@hookform/resolvers/zod";
import { toast }                         from "sonner";
import { useRouter }                     from "next/navigation";
import { goBack } from "@/lib/pageTrail";
import { PanelLeftClose, PanelLeftOpen, Landmark } from "lucide-react";

import SaveButton       from "@/components/common/SaveButton";
import SaveDraftButton  from "@/components/common/SaveDraftButton";
import EditButton       from "@/components/common/EditButton";
import DeleteRequestButton from "@/components/common/DeleteRequestButton";
import SearchableSelect from "@/components/common/SearchableSelect";
import AmountInput      from "@/components/common/AmountInput";
import PMSection        from "@/components/project-management/common/PMSection";
import PMFormRow        from "@/components/project-management/common/PMFormRow";
import PMInput          from "@/components/project-management/common/PMInput";
import PMDateInput      from "@/components/project-management/common/PMDateInput";
import PMTextarea       from "@/components/project-management/common/PMTextarea";
import { ACC }          from "@/components/finance/account/common/accountTheme";

import { getfmtDisplaydate } from "@/helper/getfmtDisplayDate";
import { apiRequest }      from "@/lib/apiClient";
import { API_ENDPOINTS }   from "@/config/api.config";
import { getLocalStorage } from "@/lib/localStorage";
import { formatAmount }    from "@/helper/numberFormatter";
import { useColumnResize } from "@/hooks/useColumnResize";
import { useCopySource, forCopy, copyLoadedToast } from "@/lib/copyRecord";
import BankTxnPicker, { BankTxnChip, txnAvailable } from "@/components/finance/account/petty-cash/BankTxnPicker";

// ─── Schema ───────────────────────────────────────────────────────────────────

const lineSchema = z.object({
  drCr:           z.string(),
  accountId:      z.coerce.number().nullable().optional(),
  openingBalance: z.coerce.number().default(0),
  debitAmount:    z.coerce.number().min(0).default(0),
  creditAmount:   z.coerce.number().min(0).default(0),
});

const schema = z.object({
  remarks: z.string().optional().default(""),
  lines:   z.array(lineSchema).length(2),
});

const DEFAULT_VALUES = {
  remarks: "",
  lines: [
    { drCr: "Dr", accountId: null, openingBalance: 0, debitAmount: 0, creditAmount: 0 },
    { drCr: "Cr", accountId: null, openingBalance: 0, debitAmount: 0, creditAmount: 0 },
  ],
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function ContraEntryForm({ mode = "create", contraId, onAfterSubmit, onUuid }) {
  // Copy: /new?copy=<id> pre-fills this create form from that record.
  const copyFromId = useCopySource();
  const isCopy = mode === "create" && !!copyFromId;

  const router      = useRouter();
  const isViewMode  = mode === "view" || mode === "approver";
  const projectCode = getLocalStorage("projectInfo")?.projectCode || "";

  const [isEditing,    setIsEditing]    = useState(mode === "create");
  const [isSubmitted,  setIsSubmitted]  = useState(false);
  const [allowSubmit,  setAllowSubmit]  = useState(mode === "edit");
  const [sidebarOpen,  setSidebarOpen]  = useState(true);
  const [erpVoucherNo, setErpVoucherNo] = useState("");
  const [entryDate,    setEntryDate]    = useState("");
  const [bankCashOpts, setBankCashOpts] = useState([]);
  // bank statement line per row (0 = Dr row ← statement CR line, 1 = Cr row ← statement DR line)
  const [txns,   setTxns]   = useState([null, null]);
  const [picker, setPicker] = useState(null);           // row index whose picker is open
  const setTxn = (idx, t) => setTxns((p) => p.map((x, i) => (i === idx ? t : x)));

  const {
    register, control, handleSubmit, reset, watch, setValue,
    formState: { isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: DEFAULT_VALUES });
  const { tableRef } = useColumnResize();

  const disabled = isViewMode || !isEditing || isSubmitting || isSubmitted;

  // ── Computed values ───────────────────────────────────────────────────────
  const line0 = watch("lines.0") || {};
  const line1 = watch("lines.1") || {};

  // money in (Dr) raises the account, money out (Cr) lowers it
  const closing0 = Number(line0.openingBalance || 0) + Number(line0.debitAmount || 0) - Number(line0.creditAmount || 0);
  const closing1 = Number(line1.openingBalance || 0) + Number(line1.debitAmount || 0) - Number(line1.creditAmount || 0);

  const totalDebit  = Number(line0.debitAmount  || 0) + Number(line1.debitAmount  || 0);
  const totalCredit = Number(line0.creditAmount || 0) + Number(line1.creditAmount || 0);
  const isUnbalanced = totalDebit > 0 && totalCredit > 0 && Math.abs(totalDebit - totalCredit) > 0.01;

  // ── Load bank/cash accounts ───────────────────────────────────────────────
  useEffect(() => {
    if (!projectCode) return;
    apiRequest({ url: `${API_ENDPOINTS.MASTER.BANK_CASH.LIST}?projectCode=${projectCode}`, method: "GET" })
      .then((res) => {
        const opts = (res.data || []).map((a) => ({
          ...a,
          displayLabel: a.type === "CASH"
            ? `CASH-${a.bankCode || ""}`
            : `${a.bankName || a.bankHolderName || ""} — ${a.bankCode || ""}`,
        }));
        setBankCashOpts(opts);
      })
      .catch(() => {});
  }, [projectCode]);

  // ── Fetch detail (edit / view) ────────────────────────────────────────────
  useEffect(() => {
    const loadId = isCopy ? copyFromId : contraId;
    if ((mode === "create" && !isCopy) || !loadId) return;
    apiRequest({ url: `${API_ENDPOINTS.FINANCE.CONTRA_ENTRY.GET_BY_ID}${loadId}`, method: "GET" })
      .then((res) => {
        const d = res.data || {};
        const sorted = [...(d.lines || [])].sort((a, b) => a.slNo - b.slNo);
        reset({
          remarks: d.remarks || "",
          lines: sorted.length === 2
            ? sorted.map((l) => ({
                drCr:           l.drCr           || "",
                accountId:      l.accountId      || null,
                openingBalance: Number(l.openingBalance || 0),
                debitAmount:    Number(l.debitAmount    || 0),
                creditAmount:   Number(l.creditAmount   || 0),
              }))
            : DEFAULT_VALUES.lines,
        });
        if (isCopy) {
          copyLoadedToast(d.voucherNo);
          return;
        }
        setTxns(sorted.length === 2 ? sorted.map((l) => l.bankTransaction || null) : [null, null]);
        setErpVoucherNo(d.voucherNo || "");
        setEntryDate(d.entryDate   || "");
        const locked = d.workflowStatus && !["Draft", "Reback"].includes(d.workflowStatus);
        setIsSubmitted(locked);
        setAllowSubmit(!locked);
        if (d.contraUuid && onUuid) onUuid(d.contraUuid);
      })
      .catch(() => toast.error("Failed to load contra entry"));
  }, [copyFromId, contraId, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Map from Bank Statements: /new?bankTxnId=<id> ────────────────────────
  // statement CR (money in) → our Dr row; statement DR (money out) → our Cr row.
  // The other row gets the own account named on the line (e.g. "ICICI 912"), if recognised.
  useEffect(() => {
    if (mode !== "create" || isCopy) return;
    const id = new URLSearchParams(window.location.search).get("bankTxnId");
    if (!id) return;
    apiRequest({ url: `${API_ENDPOINTS.FINANCE.BANK_STATEMENT.TXN_HISTORY}${id}`, method: "GET" })
      .then((r) => {
        const t = r?.data;
        if (!t) return;
        const amount = txnAvailable(t);
        const own = t.type === "CR" ? 0 : 1;
        const other = 1 - own;
        setValue(`lines.${own}.accountId`, t.bankAccountId);
        if (t.counterAccount?.id) setValue(`lines.${other}.accountId`, t.counterAccount.id);
        setValue("lines.0.debitAmount", amount, { shouldDirty: true });
        setValue("lines.1.creditAmount", amount, { shouldDirty: true });
        if (t.desc) setValue("remarks", t.desc);
        setTxns(own === 0 ? [t, null] : [null, t]);
        if (t.date) setEntryDate(t.date);      // contra is dated on the bank line
        toast.info(`Bank ${t.type} line of ${formatAmount(t.amount)} attached — it is reconciled when you save`);
      })
      .catch((e) => toast.error(e?.message || "Could not load the bank line"));
  }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Save Draft ────────────────────────────────────────────────────────────
  const onSave = async (v) => {
    if (!v.lines[0].accountId) { toast.error("Select the Dr. (Debit) account");  return; }
    if (!v.lines[1].accountId) { toast.error("Select the Cr. (Credit) account"); return; }
    if (Number(v.lines[0].accountId) === Number(v.lines[1].accountId)) {
      toast.error("Dr. and Cr. accounts cannot be the same");
      return;
    }

    const drAmt = Number(v.lines[0].debitAmount  || 0);
    const crAmt = Number(v.lines[1].creditAmount || 0);

    if (drAmt <= 0) { toast.error("Enter a debit amount greater than zero");  return; }
    if (crAmt <= 0) { toast.error("Enter a credit amount greater than zero"); return; }
    if (Math.abs(drAmt - crAmt) > 0.01) {
      toast.error(`Debit (${formatAmount(drAmt)}) must equal Credit (${formatAmount(crAmt)})`);
      return;
    }

    for (const [i, t] of txns.entries()) {
      if (!t) continue;
      if (Number(t.bankAccountId) !== Number(v.lines[i].accountId)) {
        toast.error(`The bank line on the ${i ? "Cr" : "Dr"} row belongs to ${t.bankCode} — pick it again or remove it`);
        return;
      }
      if (Math.round(drAmt * 100) > Math.round(txnAvailable(t) * 100)) {
        toast.error(`Amount ${formatAmount(drAmt)} is more than the ${formatAmount(txnAvailable(t))} left on the ${t.bankCode} bank line`);
        return;
      }
    }

    const url    = mode === "create"
      ? API_ENDPOINTS.FINANCE.CONTRA_ENTRY.CREATE
      : `${API_ENDPOINTS.FINANCE.CONTRA_ENTRY.EDIT}${contraId}`;
    const method = mode === "create" ? "POST" : "PUT";

    const payload = {
      projectCode,
      entryDate: entryDate || null,
      remarks: v.remarks || "",
      lines: [
        {
          slNo:           1,
          drCr:           "Dr",
          accountId:      Number(v.lines[0].accountId),
          openingBalance: Number(v.lines[0].openingBalance || 0),
          debitAmount:    drAmt,
          creditAmount:   0,
          bankTxnId:      txns[0]?.id ?? "",
        },
        {
          slNo:           2,
          drCr:           "Cr",
          accountId:      Number(v.lines[1].accountId),
          openingBalance: Number(v.lines[1].openingBalance || 0),
          debitAmount:    0,
          creditAmount:   crAmt,
          bankTxnId:      txns[1]?.id ?? "",
        },
      ],
    };

    try {
      const res = await apiRequest({ url, method, data: payload });
      toast.success(mode === "create" ? "Contra entry saved as draft" : "Contra entry updated");
      setAllowSubmit(true);
      setIsEditing(false);
      onAfterSubmit?.();
      if (res?.data?.contraUuid && onUuid) onUuid(res.data.contraUuid);
      if (mode === "create") {
        const newId = res.data?.id;
        if (newId) setTimeout(() => router.push(`/finance-management/account/contra/${newId}`), 400);
      }
    } catch (err) {
      toast.error(err?.message || "Failed to save");
    }
  };

  const onSubmitForApproval = async () => {
    try {
      await apiRequest({ url: `${API_ENDPOINTS.FINANCE.CONTRA_ENTRY.SUBMIT}${contraId}`, method: "POST" });
      toast.success("Contra entry submitted for approval");
      setIsSubmitted(true);
      setAllowSubmit(false);
      onAfterSubmit?.();
    } catch (err) {
      toast.error(err?.message || "Failed to submit");
    }
  };

  const handleEdit = () => {
    if (isEditing) { reset(); setIsEditing(false); }
    else setIsEditing(true);
  };

  // ── Input style helpers ────────────────────────────────────────────────────
  const openingCls = `w-full h-[26px] text-[12px] px-1.5 text-right outline-none rounded-sm border-0 ${
    disabled ? "bg-[#edf8ed] text-gray-500" : "bg-[#fff0f0] focus:bg-white focus:border focus:border-[#e0a0a0]"
  }`;
  const amountCls  = `w-full h-[26px] text-[12px] px-1.5 text-right outline-none rounded-sm border-0 ${
    disabled ? "bg-transparent text-gray-600" : "bg-[#fffbe6] focus:bg-white focus:border focus:border-[#93b5cc]"
  }`;

  const drAccountId = Number(line0.accountId || 0);
  const crAccountId = Number(line1.accountId || 0);

  const accOf = (idx) => bankCashOpts.find((a) => Number(a.id) === Number((idx === 0 ? line0 : line1).accountId));
  const accType = (idx) => (accOf(idx)?.type || "").toUpperCase();

  const ROWS = [
    { idx: 0, drCr: "Dr", isDebitRow: true,  excludeId: crAccountId },
    { idx: 1, drCr: "Cr", isDebitRow: false, excludeId: drAccountId },
  ];

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="p-3">
      <button
        type="button"
        onClick={() => setSidebarOpen((o) => !o)}
        title={sidebarOpen ? "Hide left panel (Alt+P)" : "Show left panel (Alt+P)"}
        className="mb-2 erp-split-toggle p-1 rounded hover:bg-gray-100 text-gray-500 transition"
        data-shortcut="panel"
      >
        {sidebarOpen ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
      </button>

      <div className="erp-split-row flex flex-col gap-3">

        {/* ── LEFT PANEL ─────────────────────────────────────────────────── */}
        <div className={`w-full erp-split-panel space-y-2 ${!sidebarOpen ? "erp-split-closed" : ""}`} style={{ "--erp-panel-w": "320px" }}>

          <PMSection title="Entry Details:">
            <PMFormRow label="ERP Doc. No" labelWidth="sm:w-[130px] sm:min-w-[130px]">
              <PMInput value={erpVoucherNo || "[Auto]"} disabled readOnly />
            </PMFormRow>
            <PMFormRow label="Entry Date" labelWidth="sm:w-[130px] sm:min-w-[130px]">
              {txns.some(Boolean) ? (
                <PMInput value={entryDate ? getfmtDisplaydate(entryDate) : "[Auto - bank line date]"} disabled readOnly title="Taken from the linked bank statement line" />
              ) : (
                <PMDateInput value={entryDate} onChange={(e) => setEntryDate(e.target.value)} disabled={disabled} title="Leave blank for today" />
              )}
            </PMFormRow>
          </PMSection>

          <PMSection title="Remarks:">
            <PMFormRow label="Remarks" labelWidth="sm:w-[130px] sm:min-w-[130px]">
              <Controller
                name="remarks"
                control={control}
                render={({ field }) => (
                  <PMTextarea
                    value={field.value || ""}
                    onChange={field.onChange}
                    disabled={disabled}
                    placeholder="Transfer remarks…"
                    rows={3}
                    maxRows={8}
                  />
                )}
              />
            </PMFormRow>
          </PMSection>

        </div>

        {/* ── RIGHT PANEL ────────────────────────────────────────────────── */}
        <div className="flex-1 min-w-0 space-y-2">

          <div className="border border-gray-300 rounded-sm overflow-hidden">
            <div className={`${ACC.tableHead} px-3 py-[5px]`}>
              <span className={ACC.sectionTitle}>Contra Lines</span>
            </div>

            <div className="overflow-x-auto">
              <table ref={tableRef} className="w-full min-w-[680px] border-collapse text-[12px]">
                <thead className="sticky top-0 z-10">
                  <tr className={ACC.tableHead}>
                    <th className="border border-gray-300 px-2 py-1.5 text-center font-semibold w-[60px]">Dr./Cr.</th>
                    <th className="border border-gray-300 px-2 py-1.5 text-left  font-semibold">Particulars</th>
                    <th className="border border-gray-300 px-2 py-1.5 text-right font-semibold w-[130px]">Opening</th>
                    <th className="border border-gray-300 px-2 py-1.5 text-right font-semibold w-[130px]">Debit</th>
                    <th className="border border-gray-300 px-2 py-1.5 text-right font-semibold w-[130px]">
                      Credit <span className="font-normal text-[10px] opacity-70">(auto)</span>
                    </th>
                    <th className="border border-gray-300 px-2 py-1.5 text-right font-semibold w-[130px]">Closing</th>
                  </tr>
                </thead>
                <tbody>
                  {ROWS.map(({ idx, drCr, isDebitRow, excludeId }) => {
                    const closing  = idx === 0 ? closing0 : closing1;
                    const lineVals = idx === 0 ? line0 : line1;
                    return (
                      <tr key={idx} className={idx % 2 === 0 ? "bg-white" : "bg-[#f7f9fc]"}>

                        {/* Dr./Cr. label */}
                        <td className={`border border-gray-200 px-2 py-[3px] text-center font-bold text-[13px] ${
                          isDebitRow ? "text-[#c0392b]" : "text-[#1a7a3c]"
                        }`}>
                          {drCr}
                        </td>

                        {/* Particulars — bank/cash account select */}
                        <td className="border border-gray-200 p-0.5">
                          <Controller
                            name={`lines.${idx}.accountId`}
                            control={control}
                            render={({ field: f }) => (
                              <SearchableSelect
                                options={excludeId ? bankCashOpts.filter((a) => Number(a.id) !== excludeId) : bankCashOpts}
                                value={f.value ? String(f.value) : ""}
                                disabled={disabled}
                                onChange={(v) => {
                                  f.onChange(v ? Number(v) : null);
                                  if (txns[idx] && Number(txns[idx].bankAccountId) !== Number(v)) setTxn(idx, null);
                                }}
                                placeholder="Select account…"
                                labelKey="displayLabel"
                                valueKey="id"
                                searchKeys={["displayLabel", "bankName", "bankHolderName", "bankCode", "bankAcNumber"]}
                                compact
                              />
                            )}
                          />
                        </td>

                        {/* Opening balance */}
                        <td className="border border-gray-200 p-0.5">
                          <AmountInput
                            {...register(`lines.${idx}.openingBalance`)}
                            value={lineVals.openingBalance}
                            disabled={disabled}
                            placeholder="0.00"
                            className={openingCls}
                          />
                        </td>

                        {/* Debit — only active for Dr row; drives the Credit amount */}
                        <td className="border border-gray-200 p-0.5">
                          {isDebitRow ? (
                            <Controller
                              name="lines.0.debitAmount"
                              control={control}
                              render={({ field: f }) => (
                                <AmountInput
                                  {...f}
                                  onChange={(e) => {
                                    f.onChange(e.target.value);
                                    // Fixed Dr/Cr transfer pair — Credit always mirrors Debit
                                    setValue("lines.1.creditAmount", e.target.value, { shouldDirty: true });
                                  }}
                                  disabled={disabled}
                                  placeholder="0.00"
                                  className={amountCls}
                                />
                              )}
                            />
                          ) : (
                            <div className="w-full h-[26px] flex items-center justify-center text-gray-300 bg-[#f5f5f5] rounded-sm select-none">
                              —
                            </div>
                          )}
                        </td>

                        {/* Credit — Cr row only, read-only: auto-filled from Debit */}
                        <td className="border border-gray-200 p-0.5">
                          {!isDebitRow ? (
                            <div
                              title="Auto — always equal to the Debit amount"
                              className="w-full h-[26px] flex items-center justify-end px-1.5 bg-[#edf8ed] text-gray-600 text-[12px] rounded-sm tabular-nums"
                            >
                              {formatAmount(lineVals.creditAmount || 0)}
                            </div>
                          ) : (
                            <div className="w-full h-[26px] flex items-center justify-center text-gray-300 bg-[#f5f5f5] rounded-sm select-none">
                              —
                            </div>
                          )}
                        </td>

                        {/* Closing — auto-computed */}
                        <td className="border border-gray-200 p-0.5">
                          <div className="w-full h-[26px] flex items-center justify-end px-2 bg-[#edf8ed] text-gray-600 text-[12px] rounded-sm tabular-nums">
                            {formatAmount(closing)}
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {/* Total row */}
                  <tr className={`${ACC.tableHead} font-semibold`}>
                    <td colSpan={3} className="border border-gray-300 px-3 py-1.5 text-right text-[12px]">
                      TOTAL
                    </td>
                    <td className={`border border-gray-300 px-2 py-1.5 text-right text-[12px] tabular-nums ${
                      isUnbalanced ? "text-red-600" : ""
                    } whitespace-nowrap`}>
                      {formatAmount(totalDebit)}
                    </td>
                    <td className={`border border-gray-300 px-2 py-1.5 text-right text-[12px] tabular-nums ${
                      isUnbalanced ? "text-red-600" : ""
                    } whitespace-nowrap`}>
                      {formatAmount(totalCredit)}
                    </td>
                    <td className="border border-gray-300 px-2 py-1.5 text-right text-[12px] tabular-nums text-gray-500 whitespace-nowrap">
                      {formatAmount(closing0 + closing1)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Balance warning strip */}
            {isUnbalanced && (
              <div className="px-3 py-1.5 bg-red-50 border-t border-red-200 text-red-600 text-[12px]">
                Debit and Credit must be equal — difference: {formatAmount(Math.abs(totalDebit - totalCredit))}
              </div>
            )}
          </div>

          {/* Bank statement lines — one per BANK row */}
          {ROWS.some(({ idx }) => accType(idx) === "BANK") && (
            <div className="border border-gray-300 rounded-sm overflow-hidden">
              <div className={`${ACC.tableHead} px-3 py-[5px] flex items-center gap-1.5`}>
                <Landmark className="w-3.5 h-3.5" />
                <span className={ACC.sectionTitle}>Bank Statement</span>
                <span className="text-[11px] font-normal opacity-80">— map the transfer to the imported statement line(s); reconciled on save</span>
              </div>
              <div className="grid gap-2 p-2 md:grid-cols-2">
                {ROWS.map(({ idx, drCr }) => {
                  if (accType(idx) !== "BANK") return null;
                  const acc = accOf(idx);
                  const side = drCr === "Dr" ? "CR" : "DR";
                  return (
                    <div key={idx} className="space-y-1">
                      <div className="text-[11.5px] text-gray-600">
                        <b className={drCr === "Dr" ? "text-[#c0392b]" : "text-[#1a7a3c]"}>{drCr}</b> {acc?.bankCode} —{" "}
                        {side} line ({side === "CR" ? "money in" : "money out"})
                      </div>
                      {txns[idx] ? (
                        <BankTxnChip txn={txns[idx]} total={line0.debitAmount} docType="contra" docId={contraId}
                          onRemove={disabled ? undefined : () => setTxn(idx, null)} />
                      ) : (
                        <button type="button" disabled={disabled} onClick={() => setPicker(idx)}
                          className="h-7 px-2 rounded border border-[#9cc3e0] bg-[#f0f7fd] text-[#144664] text-[12px] hover:bg-[#e1effa] disabled:opacity-50">
                          Pick {acc?.bankCode} {side} line…
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          {picker !== null && (
            <BankTxnPicker projectCode={projectCode} bankCashId={accOf(picker)?.id} bankLabel={accOf(picker)?.bankCode}
              docType="contra" side={picker === 0 ? "CR" : "DR"} docId={mode === "create" ? undefined : contraId}
              selectedId={txns[picker]?.id} onClose={() => setPicker(null)}
              onSelect={(t) => {
                setTxn(picker, t);
                const other = txns[1 - picker];
                const d = [t.date, other?.date].filter(Boolean).sort()[0];
                if (d) setEntryDate(d);           // earliest bank line date
                if (!Number(line0.debitAmount)) {
                  setValue("lines.0.debitAmount", txnAvailable(t), { shouldDirty: true });
                  setValue("lines.1.creditAmount", txnAvailable(t), { shouldDirty: true });
                }
                setPicker(null);
              }} />
          )}

          {/* Action Buttons */}
          {!isViewMode && (
            <div className="flex items-center justify-end gap-2 pt-1 flex-wrap">
              {isEditing && (
                <SaveDraftButton
                  onClick={() => handleSubmit(onSave)()}
                  loading={isSubmitting}
                  disabled={isSubmitting}
                />
              )}
              <SaveButton
                onClick={onSubmitForApproval}
                loading={isSubmitting}
                disabled={!allowSubmit || isEditing || isSubmitted || isSubmitting || mode === "create"}
                loadingText="Submitting…"
                confirmationTitle="Submit Contra Entry for Approval?"
                requireConfirmation
              >
                Submit
              </SaveButton>
              {mode !== "create" && !isSubmitted && (
                <EditButton onClick={handleEdit} disabled={isSubmitting}>
                  {isEditing ? "Cancel" : "Edit"}
                </EditButton>
              )}


          {mode === "edit" && !isEditing && (
            <DeleteRequestButton
              moduleCode="CONTRA_ENTRY"
              recordId={Number(contraId)}
              onDeleted={() => goBack(router)}
            />
          )}            </div>
          )}

        </div>
      </div>
    </div>
  );
}
