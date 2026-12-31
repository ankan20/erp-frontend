"use client";

import { useEffect, useState } from "react";
import { Controller }          from "react-hook-form";
import { useFormWithToast as useForm } from "@/hooks/useFormWithToast";
import { z }              from "zod";
import { zodResolver }    from "@hookform/resolvers/zod";
import { toast }          from "sonner";
import { useRouter }      from "next/navigation";
import { Loader2 }        from "lucide-react";

import SaveButton        from "@/components/common/SaveButton";
import EditButton        from "@/components/common/EditButton";
import SearchableSelect  from "@/components/common/SearchableSelect";
import PMSection         from "@/components/project-management/common/PMSection";
import PMFormRow         from "@/components/project-management/common/PMFormRow";
import PMInput           from "@/components/project-management/common/PMInput";
import PMDateInput       from "@/components/project-management/common/PMDateInput";
import PMTextarea        from "@/components/project-management/common/PMTextarea";
import AmountInput       from "@/components/common/AmountInput";
import { formatAmount }  from "@/helper/numberFormatter";
import FundHeadPicker    from "@/components/finance/account/common/FundHeadPicker";
import BankTxnPicker, { BankTxnChip, txnAvailable, txnOver } from "@/components/finance/account/petty-cash/BankTxnPicker";

import { apiRequest }      from "@/lib/apiClient";
import { API_ENDPOINTS }   from "@/config/api.config";
import { getLocalStorage } from "@/lib/localStorage";
import { useCopySource, forCopy, copyLoadedToast } from "@/lib/copyRecord";

// ── Schema ────────────────────────────────────────────────────────────────────

const schema = z.object({
  paymentMode:    z.enum(["Cash", "Bank"]).default("Bank"),
  cashAcId:       z.coerce.number().nullable().optional().default(null),
  bankAcId:       z.coerce.number().nullable().optional().default(null),
  utrVoucherNo:   z.string().optional().default(""),
  paymentRemarks: z.string().optional().default(""),
  totalAmount:    z.coerce.number().min(0.01, "Total Amount is required"),
  fundHeadId:     z.coerce.number().nullable().optional().default(null),
});

const DEFAULT_VALUES = {
  paymentMode:    "Bank",
  cashAcId:       null,
  bankAcId:       null,
  utrVoucherNo:   "",
  paymentRemarks: "",
  totalAmount:    "",
  fundHeadId:     null,
};

// ── Component ─────────────────────────────────────────────────────────────────

export default function SaleReceiptParentForm({ mode = "create", receiptId, onSaved }) {
  // Copy: /new?copy=<id> pre-fills this create form from that record.
  const copyFromId = useCopySource();
  const isCopy = mode === "create" && !!copyFromId;

  const router      = useRouter();
  const projectCode = getLocalStorage("projectInfo")?.projectCode || "";

  const [isEditing,    setIsEditing]    = useState(mode === "create");
  const [isLoading,    setIsLoading]    = useState(false);
  const [initialData,  setInitialData]  = useState(null);
  const [receiptNo,    setReceiptNo]    = useState("");
  const [entryDate,    setEntryDate]    = useState("");
  const [bankCashOpts, setBankCashOpts] = useState([]);
  const [fundHeadLabel, setFundHeadLabel] = useState("");
  const [fundSplit,    setFundSplit]    = useState([]);   // [{headId, path, amount}] — 2+ rows = split
  const [fundPlan,     setFundPlan]     = useState(null);   // loans this receipt repays first + default % split
  const [fundTouched,  setFundTouched]  = useState(false);  // user chose heads → the default split no longer overwrites
  const [linkedTxn,    setLinkedTxn]    = useState(null);   // bank statement CR line
  const [initialTxn,   setInitialTxn]   = useState(null);
  const [initialParts, setInitialParts] = useState([]);     // saved heads, for Cancel
  const [pickerOpen,   setPickerOpen]   = useState(false);

  const {
    register, control, handleSubmit, reset, watch, setValue, getValues,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: DEFAULT_VALUES });

  const paymentMode  = watch("paymentMode");
  const watchTotal   = watch("totalAmount");
  const watchBankAc  = watch("bankAcId");
  const watchCashAc  = watch("cashAcId");
  const receiptAcId  = paymentMode === "Cash" ? watchCashAc : watchBankAc;
  const disabled     = !isEditing || isSubmitting;
  // the picked line only counts while the receipt is Bank mode on that same account
  const activeTxn    = linkedTxn && paymentMode === "Bank" &&
    (!watchBankAc || Number(watchBankAc) === Number(linkedTxn.bankAccountId)) ? linkedTxn : null;

  // mapped to a bank line → the receipt carries that line's date (the server sets it the same way)
  const shownDate    = activeTxn?.date || entryDate;

  const bankFiltered = bankCashOpts
    .filter((a) => a.type === "BANK")
    .map((a) => ({ ...a, displayLabel: [a.bankName, a.bankAcNumber].filter(Boolean).join(" — ") || a.bankHolderName || a.bankCode }));
  const cashFiltered = bankCashOpts
    .filter((a) => a.type === "CASH")
    .map((a) => ({ ...a, displayLabel: [a.bankHolderName, a.bankCode].filter(Boolean).join(" — ") }));

  // ── Load bank/cash accounts ───────────────────────────────────────────────
  useEffect(() => {
    if (!projectCode) return;
    apiRequest({ url: `${API_ENDPOINTS.MASTER.BANK_CASH.LIST}?projectCode=${projectCode}`, method: "GET" })
      .then((res) => setBankCashOpts(res.data || []))
      .catch(() => {});
  }, [projectCode]);

  const showHeads = (rows) => {      // [{headId, path, amount}] → picker state (1 row = one head)
    setFundSplit(rows.length > 1 ? rows : []);
    setValue("fundHeadId", rows[0]?.headId || null);
    setFundHeadLabel(rows.length === 1 ? rows[0].path : "");
  };

  // ── Loans first, then the project's percentages ───────────────────────────
  useEffect(() => {
    let live = true;
    const timer = setTimeout(async () => {
      let plan = null;
      if (projectCode && receiptAcId && Number(watchTotal) > 0) {
        const qs = new URLSearchParams({ projectCode, bankCashId: String(receiptAcId), amount: String(watchTotal) });
        if (mode !== "create" && receiptId) qs.set("receiptId", String(receiptId));
        try {
          plan = (await apiRequest({ url: `${API_ENDPOINTS.FINANCE.FUND_HEAD.RECEIPT_PLAN}?${qs}`, method: "GET" })).data || null;
        } catch { /* only a preview: the server divides the receipt again on save */ }
      }
      if (!live) return;
      setFundPlan(plan && { ...plan, accountId: receiptAcId });
      if (mode === "create" && !fundTouched) showHeads(plan?.defaultSplit || []);
    }, 350);
    return () => { live = false; clearTimeout(timer); };
  }, [projectCode, receiptAcId, watchTotal, mode, receiptId, fundTouched]); // eslint-disable-line react-hooks/exhaustive-deps

  // the plan belongs to what is on screen (not to the amount typed a moment ago)
  const planNow    = !!fundPlan && fundPlan.accountId === receiptAcId && Number(fundPlan.amount) === Number(watchTotal);
  const loanTotal  = Number(fundPlan?.loanTotal || 0);
  const toDivide   = fundPlan ? Number(fundPlan.rest) : Number(watchTotal || 0);
  const splitTotal = fundSplit.reduce((t, r) => t + Number(r.amount || 0), 0);
  const splitOff   = planNow && fundSplit.length > 1 && Math.abs(splitTotal - toDivide) >= 0.005;

  // ── Fetch parent detail (edit/view) ──────────────────────────────────────
  useEffect(() => {
    const loadId = isCopy ? copyFromId : receiptId;
    if ((mode === "create" && !isCopy) || !loadId) return;
    setIsLoading(true);
    apiRequest({ url: `${API_ENDPOINTS.FINANCE.SALE_RECEIPT.GET_BY_ID}${loadId}`, method: "GET" })
      .then((res) => {
        const d = res.data || {};
        // the loan-repayment parts are the system's; the user only divides the rest
        const ownParts = (d.fundHeadSplit || []).filter((r) => !r.isLoanRepayment);
        const values = {
          paymentMode:    d.paymentMode    || "Bank",
          cashAcId:       d.cashAcId       || null,
          bankAcId:       d.bankAcId       || null,
          utrVoucherNo:   d.utrVoucherNo   || "",
          paymentRemarks: d.paymentRemarks || "",
          totalAmount:    Number(d.totalAmount || 0),
          fundHeadId:     isCopy ? null : (ownParts[0]?.headId || null),
        };
        if (!isCopy) {
          setFundHeadLabel(ownParts.length === 1 ? ownParts[0].path || "" : "");
          setFundSplit(ownParts.length > 1 ? ownParts : []);
          setInitialParts(ownParts);
          setLinkedTxn(d.bankTransaction || null);
          setInitialTxn(d.bankTransaction || null);
        }
        reset(values);
        setInitialData(values);
        if (isCopy) {
          copyLoadedToast(d.receiptNo);
          return;
        }
        setReceiptNo(d.receiptNo  || "");
        setEntryDate(d.entryDate  || "");
      })
      .catch(() => toast.error("Failed to load receipt details"))
      .finally(() => setIsLoading(false));
  }, [copyFromId, receiptId, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Save ──────────────────────────────────────────────────────────────────
  const onSubmit = async (v) => {
    // heads not chosen by the user and the preview is behind → let the server apply loans + percentages
    const auto = mode === "create" && !fundTouched && !planNow;
    const payload = {
      projectCode,
      entryDate:      shownDate || null,
      paymentMode:    v.paymentMode,
      cashAcId:       v.paymentMode === "Cash" ? (v.cashAcId || null) : null,
      bankAcId:       v.paymentMode === "Bank" ? (v.bankAcId || null) : null,
      utrVoucherNo:   v.utrVoucherNo   || "",
      paymentRemarks: v.paymentRemarks || "",
      totalAmount:    Number(v.totalAmount),
      fundHeadId:     auto ? null : v.fundHeadId || null,
      fundHeadSplit:  !auto && fundSplit.length > 1 ? fundSplit.map((r) => ({ headId: r.headId, amount: Number(r.amount) })) : [],
      bankTxnId:      activeTxn ? activeTxn.id : "",
    };
    if (splitOff) {
      toast.error(`The fund head split adds up to ${formatAmount(splitTotal)} but ${formatAmount(toDivide)} is to be divided — open Fund Head and correct it`);
      return;
    }
    if (txnOver(payload.totalAmount, activeTxn)) {
      toast.error(`Total amount ${formatAmount(payload.totalAmount)} is more than the ${formatAmount(txnAvailable(activeTxn))} available on the bank CR line`);
      return;
    }
    try {
      if (mode === "create") {
        const res = await apiRequest({
          url: API_ENDPOINTS.FINANCE.SALE_RECEIPT.CREATE, method: "POST", data: payload,
        });
        const repaid = Number(res.data?.loanRepaid || 0);
        toast.success(repaid > 0 ? `Receipt created — ₹${formatAmount(repaid)} repaid loans` : "Receipt created");
        const newId = res.data?.id;
        if (newId) setTimeout(() => router.push(`/finance-management/account/receipt/${newId}`), 350);
      } else {
        await apiRequest({
          url: `${API_ENDPOINTS.FINANCE.SALE_RECEIPT.EDIT}${receiptId}`, method: "PUT", data: payload,
        });
        toast.success("Receipt updated");
        setIsEditing(false);
        setEntryDate(shownDate);
        setInitialData(v);
        setInitialParts(fundSplit.length > 1 ? fundSplit : v.fundHeadId ? [{ headId: v.fundHeadId, path: fundHeadLabel, amount: toDivide }] : []);
        const saved = activeTxn ? { ...activeTxn, mine: true } : null;
        setInitialTxn(saved);
        setLinkedTxn(saved);
        onSaved?.();
      }
    } catch (err) {
      toast.error(err?.message || "Failed to save");
    }
  };

  const handleEdit = () => {
    if (isEditing) {
      if (initialData) reset(initialData);
      showHeads(initialParts);
      setLinkedTxn(initialTxn);
      setIsEditing(false);
    } else {
      setIsEditing(true);
    }
  };

  // selected bank CR line → fill amount + UTR
  const applyTxn = (t) => {
    setLinkedTxn(t);
    setPickerOpen(false);
    setValue("totalAmount", txnAvailable(t), { shouldValidate: true });
    if (!getValues("utrVoucherNo")) setValue("utrVoucherNo", (t.refNo || t.desc || "").slice(0, 200));
    toast.success(`Filled from bank line: ${formatAmount(txnAvailable(t))} available on ${String(t.date).split("-").reverse().join("-")}`);
  };

  // opened from Bank Statements › Map (?bankTxnId=…) → attach that CR line
  useEffect(() => {
    if (mode !== "create") return;
    const id = new URLSearchParams(window.location.search).get("bankTxnId");
    if (!id) return;
    apiRequest({ url: `${API_ENDPOINTS.FINANCE.BANK_STATEMENT.TXN_HISTORY}${id}`, method: "GET" })
      .then((r) => {
        const t = r.data;
        if (!t) return;
        if (t.type !== "CR") { toast.error("Only a CR (incoming) bank line can become a receipt"); return; }
        if (t.site && t.site !== projectCode) { toast.error(`This bank line belongs to site ${t.site} — switch to that project first`); return; }
        if (!(Number(t.available) > 0)) { toast.error("This bank line is already fully mapped"); return; }
        setValue("paymentMode", "Bank");
        setValue("bankAcId", t.bankAccountId);
        applyTxn(t);
      })
      .catch((e) => toast.error(e?.message || "Could not load the bank line"));
  }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const inputCls = (err) =>
    `w-full h-[30px] text-[13px] rounded-sm border px-2 outline-none transition ${
      err
        ? "border-red-500 bg-red-50 text-red-700"
        : disabled
        ? "border-[#7fa37f] bg-[#edf8ed] text-gray-500"
        : "border-gray-300 bg-white focus:border-[#3b6ea5]"
    }`;

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-[200px]">
        <Loader2 className="animate-spin w-5 h-5" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-2">

      <PMSection title="Receipt Details:">
        {mode !== "create" && (
          <PMFormRow label="Receipt No" labelWidth="sm:w-[150px] sm:min-w-[150px]">
            <PMInput value={receiptNo || "[Auto]"} disabled readOnly />
          </PMFormRow>
        )}
        {(mode !== "create" || activeTxn) && (
          <PMFormRow label="Entry Date" labelWidth="sm:w-[150px] sm:min-w-[150px]">
            <PMDateInput value={shownDate} onChange={(e) => setEntryDate(e.target.value)} disabled={disabled || !!activeTxn}
              title={activeTxn ? "Date of the linked bank statement line" : "Leave blank for today"} />
          </PMFormRow>
        )}

        <PMFormRow label="Payment Mode" required={!disabled} labelWidth="sm:w-[150px] sm:min-w-[150px]">
          <Controller name="paymentMode" control={control} render={({ field }) => (
            <div className="flex gap-4 items-center h-[30px]">
              {["Cash", "Bank"].map((m) => (
                <label key={m} className="flex items-center gap-1.5 cursor-pointer text-[13px]">
                  <input type="radio" value={m} checked={field.value === m} disabled={disabled}
                    onChange={() => field.onChange(m)} className="accent-[#3b6ea5]" />
                  {m}
                </label>
              ))}
            </div>
          )} />
        </PMFormRow>

        {paymentMode === "Cash" && (
          <PMFormRow label="Cash A/c" labelWidth="sm:w-[150px] sm:min-w-[150px]">
            <Controller name="cashAcId" control={control} render={({ field }) => (
              <SearchableSelect
                options={cashFiltered}
                value={field.value ? String(field.value) : ""}
                disabled={disabled}
                onChange={(v) => field.onChange(v ? Number(v) : null)}
                placeholder="Select Cash A/c"
                labelKey="displayLabel"
                valueKey="id"
                searchKeys={["bankHolderName", "bankCode", "bankAcNumber", "bankName", "branchName"]}
              />
            )} />
          </PMFormRow>
        )}

        {paymentMode === "Bank" && (
          <PMFormRow label="Bank A/c" labelWidth="sm:w-[150px] sm:min-w-[150px]">
            <Controller name="bankAcId" control={control} render={({ field }) => (
              <SearchableSelect
                options={bankFiltered}
                value={field.value ? String(field.value) : ""}
                disabled={disabled}
                onChange={(v) => field.onChange(v ? Number(v) : null)}
                placeholder="Select Bank A/c"
                labelKey="displayLabel"
                valueKey="id"
                searchKeys={["bankName", "bankHolderName", "bankCode", "bankAcNumber", "branchName"]}
              />
            )} />
          </PMFormRow>
        )}

        {paymentMode === "Bank" && (
          <PMFormRow label="Bank Statement" labelWidth="sm:w-[150px] sm:min-w-[150px]">
            <div className="w-full space-y-1.5">
              {activeTxn ? (
                <BankTxnChip
                  txn={activeTxn}
                  total={watchTotal}
                  docId={mode === "create" ? null : receiptId}
                  docType="receipt"
                  onRemove={!disabled ? () => { setLinkedTxn(null); toast.info("Bank transaction unlinked"); } : undefined}
                />
              ) : (
                <div className="text-[11.5px] text-gray-500">
                  Optional: pick the imported CR (incoming) line of site {projectCode}. It fills the amount and UTR; one line can be split across several receipts. Reconciled when you save.
                </div>
              )}
              {!disabled && (
                <button type="button" onClick={() => {
                    if (!watchBankAc) { toast.error("Select the Bank A/c first"); return; }
                    setPickerOpen(true);
                  }}
                  className="h-7 px-3 rounded-sm border border-[#6d9dc5] bg-[#9fc5e8] text-[12px] font-medium hover:brightness-95">
                  {activeTxn ? "Change Transaction" : "Fetch Bank Transactions"}
                </button>
              )}
            </div>
          </PMFormRow>
        )}

        <PMFormRow label="Fund Head" labelWidth="sm:w-[150px] sm:min-w-[150px]">
          <div className="w-full space-y-1.5">
          {loanTotal > 0 && (
            <div className="rounded-md border border-amber-300 bg-amber-50 px-2 py-1.5 text-[12px] text-amber-900">
              <b>₹{formatAmount(loanTotal)} {mode === "create" ? "will repay" : "repays"} loans first</b>
              {(fundPlan.repayments || []).map((p, i) => (
                <div key={i} className="tabular-nums">
                  ₹{formatAmount(p.amount)} → {p.isInterProject ? `project ${p.lenderProjectCode} · ` : ""}{p.lenderHead}
                  <span className="text-amber-700"> (borrowed into {p.borrowerHead})</span>
                </div>
              ))}
              <div className="mt-0.5 border-t border-amber-200 pt-0.5">Left to divide: <b>₹{formatAmount(toDivide)}</b></div>
            </div>
          )}
          {isEditing && Number(fundPlan?.notPayableHere) > 0 && (
            <p className="text-[11.5px] text-gray-500">
              ₹{formatAmount(fundPlan.notPayableHere)} of loans is owed in another bank / cash account, so this receipt cannot repay it.
            </p>
          )}
          {!(loanTotal > 0 && toDivide <= 0) && (
          <Controller name="fundHeadId" control={control} render={({ field }) => (
            <FundHeadPicker
              direction="in"
              bankCashId={receiptAcId}
              bankLabel={[...bankFiltered, ...cashFiltered].find((a) => String(a.id) === String(receiptAcId))?.displayLabel}
              amount={toDivide}
              value={field.value}
              valueLabel={fundHeadLabel}
              onChange={(id, path) => { setFundTouched(true); field.onChange(id); setFundHeadLabel(path || ""); }}
              split={fundSplit}
              onSplitChange={setFundSplit}
              defaultSplit={fundPlan?.defaultSplit || []}
              disabled={disabled}
              projectCode={projectCode}
              lockedDoc={mode !== "create" && receiptId ? { sourceType: "sale_receipt", sourceId: Number(receiptId) } : undefined}
              error={errors.fundHeadId?.message || (isEditing && splitOff
                ? `Split adds up to ₹${formatAmount(splitTotal)}, but ₹${formatAmount(toDivide)} is to be divided` : undefined)}
            />
          )} />
          )}
          {mode === "create" && planNow && !watch("fundHeadId") && fundPlan.defaultSplit?.length > 0 && (
            <p className="text-[11.5px] text-gray-500">Left empty: the project&apos;s percentages are used.</p>
          )}
          </div>
        </PMFormRow>

        <PMFormRow label="UTR / Voucher No" labelWidth="sm:w-[150px] sm:min-w-[150px]">
          <PMInput {...register("utrVoucherNo")} disabled={disabled} placeholder="UTR / Voucher reference" hasError={errors.utrVoucherNo} />
        </PMFormRow>

        <PMFormRow label="Total Amount" required={!disabled} labelWidth="sm:w-[150px] sm:min-w-[150px]">
          <div className="max-w-[180px]">
            <AmountInput
              {...register("totalAmount")}
              value={watchTotal}
              disabled={disabled}
              placeholder="0.00"
              className={inputCls(errors.totalAmount)}
            />
            {errors.totalAmount && (
              <p className="text-[11px] text-red-500 mt-0.5">{errors.totalAmount.message}</p>
            )}
          </div>
        </PMFormRow>

        <PMFormRow label="Payment Remarks" labelWidth="sm:w-[150px] sm:min-w-[150px]">
          <Controller name="paymentRemarks" control={control} render={({ field }) => (
            <PMTextarea value={field.value || ""} onChange={field.onChange} disabled={disabled}
              placeholder="Remarks" rows={2} maxRows={5} />
          )} />
        </PMFormRow>
      </PMSection>

      <div className="flex items-center justify-end gap-2 pt-1">
        {isEditing && (
          <SaveButton
            type="submit"
            loading={isSubmitting}
            disabled={isSubmitting}
            requireConfirmation={mode !== "create"}
            confirmationTitle={mode === "create" ? undefined : "Save Receipt?"}
            confirmationMessage={mode === "create" ? undefined : "Update this receipt's payment details?"}
          >
            {mode === "create" ? "Create Receipt" : "Save"}
          </SaveButton>
        )}
        {mode !== "create" && (
          <EditButton onClick={handleEdit} disabled={isSubmitting}>
            {isEditing ? "Cancel" : "Edit"}
          </EditButton>
        )}
      </div>

      {pickerOpen && (
        <BankTxnPicker
          docType="receipt"
          projectCode={projectCode}
          bankCashId={watchBankAc}
          bankLabel={bankFiltered.find((a) => String(a.id) === String(watchBankAc))?.bankCode || ""}
          kind="all"
          docId={mode === "create" ? null : receiptId}
          selectedId={activeTxn?.id}
          onClose={() => setPickerOpen(false)}
          onSelect={applyTxn}
        />
      )}
    </form>
  );
}
