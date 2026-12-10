> **Superseded (Dec 2026)** — see `ACCOUNTING_FIXES.md`. Material is now costed on receipt (GRN), services at the bill, and revenue is recognised at the Sale Invoice (not the claim).

# PRAX ERP — Accounting Flow (Perpetual Inventory Model)

## The Core Equation

```
Expense = Purchase Bills + GRN Provision − Closing Stock
```

This is the **perpetual inventory model**. Material cost hits P&L only when consumed (GIN), not when purchased (PB).

---

## 1. Purchase Flow (Material → Expense)

### Step 1: GRN (Goods Received Note)
**When:** Material physically arrives at site/warehouse.

| Dr | Cr | Amount |
|----|-----|--------|
| **STIH** (Stock-in-Hand) — BS Asset | **GRNC** (GRN Clearing) — BS Liability | Item qty × PO rate |

- STIH increases (you now have stock)
- GRNC increases (you owe the vendor, but bill hasn't come yet)
- **No P&L impact** — this is purely Balance Sheet

### Step 2: Purchase Bill (PB)
**When:** Vendor invoice is received and approved.

| Dr | Cr | Amount |
|----|-----|--------|
| **GRNC** (GRN Clearing) — BS Liability | **Vendor** (Creditor) — BS Liability | Basic amount per PB |
| GST Input CCs (IGST/CGST/SGST) | **Vendor** | GST amount |

- GRNC decreases (clearing account settles toward zero)
- Vendor liability increases (you now formally owe the vendor)
- **No P&L impact** — still purely Balance Sheet
- Note: PB does NOT touch item expense CCs (DRMC, DRFD, etc.) in perpetual mode

### Step 3: Bill Payment Receipt (BPR)
**When:** You pay the vendor.

| Dr | Cr | Amount |
|----|-----|--------|
| **Vendor** (Creditor) — BS Liability | **Bank/Cash** — BS Asset | Payment amount |

- Vendor liability decreases (debt settled)
- Bank balance decreases (money goes out)
- **No P&L impact** — Balance Sheet only

### Step 4: GIN (Goods Issue Note) ← THIS IS WHERE EXPENSE HAPPENS
**When:** Material is consumed/issued for a project.

| Dr | Cr | Amount |
|----|-----|--------|
| **Item CC** (e.g., DRMC, DRFD) — P&L Expense | **STIH** (Stock-in-Hand) — BS Asset | Item qty × weighted avg rate |

- Expense CC increases (cost recognized in P&L)
- STIH decreases (stock consumed)
- **THIS is the P&L impact** — expense is recognized HERE, not at PB

### Why Your Expenses Look Low

```
You have:  GRN ✅  →  PB ✅  →  BPR (some) ✅  →  GIN ❌ (none entered)
```

Since no GIN has been done:
- STIH shows ₹26,62,095.59 (all received stock sitting as BS asset)
- GRNC shows the unmatched portion between GRN and PB
- Expense CCs (DRMC, DRFD, etc.) show very little — only from Payment Vouchers, Dockets, JEs
- **Purchase Bills do NOT create expenses** in perpetual mode

Once GIN entries are created for material consumption, the expense CCs will get Dr'd and STIH will get Cr'd.

---

## 2. Sale Flow (Revenue → Cash Collection)

### Step 1: Sale Claim Bill (Billing → Claim)
**When:** Work done is claimed from the customer.

| Dr | Cr | Amount |
|----|-----|--------|
| **UWIP** (Un-certified WIP) — BS Asset | **Revenue CCs** (SRCW, OPMT, SMSP, etc.) — P&L Income | Claimed amount per item |

- UWIP increases (receivable from customer, pending certification)
- Revenue CCs increase (income recognized in P&L)
- **P&L impact: Revenue recognized here**

### Step 2: Sale Certified Bill
**When:** Customer certifies/approves the claim.

| Dr | Cr |
|----|-----|
| — | — |

- **No accounting entry** — this is just an approval step
- The certification status changes but no GL posting happens

### Step 3: Sale Bill (Invoice)
**When:** Tax invoice is issued to customer.

| Dr | Cr | Amount |
|----|-----|--------|
| **Customer** (Debtor) — BS Asset | **UWIP** — BS Asset | Basic amount |
| **Customer** (Debtor) — BS Asset | **GST Output CCs** — BS Liability | GST amount |
| **DSCA** (Discount Allowed) — P&L Expense | | Discount (if any) |

- Customer receivable increases (they now owe you)
- UWIP clears (WIP converted to formal receivable)
- GST output liability created
- **Trade Receivable CCs (SRCW, OPMT, etc. under BS A.1.7) are NOT used** — receivable is tracked at the Customer (Vendor) account level

### Step 4: Sale Receipt Billing (SRB)
**When:** Customer pays.

| Dr | Cr | Amount |
|----|-----|--------|
| **Bank/Cash** — BS Asset | **Customer** (Debtor) — BS Asset | Receipt amount |

- Bank increases (money received)
- Customer receivable decreases (debt settled)
- **No P&L impact** — Balance Sheet only

---

## 3. Other Flows

### Payment Voucher (Direct Expense Payment)
**When:** Direct payment for expenses (not through PB).

| Dr | Cr | Amount |
|----|-----|--------|
| **Expense CCs** (various) — P&L Expense | **Bank/Cash** — BS Asset | Payment amount |
| GST Input CCs | **Bank/Cash** | GST amount |

- **P&L impact: Expense recognized immediately**

### Petty Cash Docket
**When:** Small cash expenses from petty cash.

| Dr | Cr | Amount |
|----|-----|--------|
| **Expense CCs** (various) — P&L Expense | **DCLR** (Docket Clearing) — BS | Expense amount |

Then bulk JE settles DCLR:

| Dr | Cr |
|----|-----|
| **DCLR** | **Bank/Cash** |

### Journal Entry
**When:** Manual accounting adjustments.

| Dr | Cr |
|----|-----|
| Any CC/Vendor/Bank | Any CC/Vendor/Bank |

Flexible — depends on the entry purpose.

### Contra Entry
**When:** Transfer between bank/cash accounts.

| Dr | Cr | Amount |
|----|-----|--------|
| **Bank/Cash A** — BS Asset | **Bank/Cash B** — BS Asset | Transfer amount |

- **No P&L impact** — purely Balance Sheet

### Advance Payment & Adjustment
**Advance Payment (via BPR type=advance):**

| Dr | Cr |
|----|-----|
| **CAAV** (Capital Advance) — BS Asset | **Bank/Cash** — BS Asset |

**Advance Adjustment (against PB):**

| Dr | Cr |
|----|-----|
| **Vendor** — BS Liability | **CAAV** — BS Asset |

### Debit Note (Vendor Return/Reduction)
| Dr | Cr |
|----|-----|
| **Vendor** — reduces liability | **Expense CCs** + **GST Input** |

### Credit Note (Customer Return/Reduction)
| Dr | Cr |
|----|-----|
| **Revenue CCs** + **GST Output** | **Customer** — reduces receivable |

---

## 4. Balance Sheet Structure

### Assets (A)
| Group | What Goes Here | How It Gets Value |
|-------|----------------|-------------------|
| A.1.1 Capital Advance | CAAV | BPR advance Dr / Advance Adjustment Cr |
| A.1.4 Insurance | INSC, OFIN | Payment Voucher / JE |
| A.1.5 Retention/Security | RTND | JE / Billing entries |
| **A.1.6 Stock-in-Hand** | **STIH**, DRCW, POIM | **GRN Dr / GIN Cr** — net = current stock value |
| A.1.7 Trade Receivables | OPMT, SRCW, etc. | **Currently unused** — receivables tracked at Customer level |
| A.1.8 Sale-side WIP | UWIP, SAMD, SNBQ, etc. | Claim Dr / Invoice Cr |
| Vendor Assets | Vendors with Dr balance | Advance payments, DN |
| Bank/Cash Assets | Bank/Cash with Dr balance | Receipts Dr / Payments Cr |

### Equity & Liabilities (B)
| Group | What Goes Here | How It Gets Value |
|-------|----------------|-------------------|
| Current Liabilities | **GRNC** | **GRN Cr / PB Dr** — should be ~zero when matched |
| GST Payable | GST Output CCs | Sale Bill Cr / Credit Note Dr |
| Vendor Liabilities | Vendors with Cr balance | PB Cr / BPR Dr |
| P&L Result | Net Profit/Loss | Computed from income - expense |

---

## 5. P&L Structure

### Income Side
| Group | CCs | Source |
|-------|-----|--------|
| Revenue | CRIN, SRCW, OPMT, SMSP, SPMC, etc. | Sale Claim Bill Cr |
| Other Income | Various | JE Cr |

### Expense Side
| Group | CCs | Source |
|-------|-----|--------|
| Direct Expenses | DRMC, DRFD, DRMH, DRUS, DRMR, DRLC, DRLS, DRMS (rolled up as DRCW) | **GIN Dr** (perpetual) or PV/Docket/JE Dr |
| Indirect Expenses | IRDC, IRAD, IRLE, IRFS, etc. | Payment Voucher Dr / Docket Dr / JE Dr |
| Project Overhead | IOFM, IOHR, IOME, etc. | Payment Voucher Dr / Docket Dr / JE Dr |
| Office Expenses | CRBC, CRBD, CRCC, etc. | Payment Voucher Dr / Docket Dr / JE Dr |

### Stock Column (Custom P&L Report)
- In perpetual mode: Shows STIH balance (Dr − Cr = closing stock)
- Displayed on DRCW row as "Closing Stock"
- Formula: **Actual Expense = Booked (PB) − Stock (STIH) + Direct Expenses (GIN)**

---

## 6. The GRNC Clearing Account Explained

GRNC is a **temporary liability** that sits between GRN and PB:

```
GRN happens  →  GRNC gets Cr (liability created)
PB happens   →  GRNC gets Dr (liability cleared, moved to Vendor)
```

**Net GRNC should be close to zero** when all GRNs have matching PBs.

If GRNC has a Cr balance → GRNs without matching PBs (goods received, bill pending).
If GRNC has a Dr balance → PBs without matching GRNs (unusual — bill came before goods).

---

## 7. Trade Receivable CCs (A.1.7) — Why They're Empty

The CCs under Trade Receivables (SRCW, OPMT, SFXA, SMSP, SPMC, SRPS, SSPM) are **not used** by any current posting rule. The system tracks receivables at the **Customer (debtor) account level**, not by sale type CC.

These CCs were set up for a design where receivables would be broken down by sale type. The current posting tracks it as one receivable per customer instead, which is the standard approach.

**They will never get values** unless the posting logic is changed to Dr these CCs instead of the Customer vendor account.

---

## 8. System CCs (Hidden from Manual Entry)

| CC Code | Name | Type | Purpose |
|---------|------|------|---------|
| **STIH** | Stock-in-Hand | BS Asset (A.1.6) | GRN Dr / GIN Cr — current stock value |
| **GRNC** | GRN Clearing | BS Liability | GRN Cr / PB Dr — temporary clearing |

Both have `is_system = true` → hidden from manual entry dropdowns.

---

## 9. Visual Flow Summary

```
PURCHASE SIDE:
                                                    
  Order → GRN ──────→ PB ──────→ BPR (Payment)
           │            │            │
           │ Dr STIH    │ Dr GRNC    │ Dr Vendor
           │ Cr GRNC    │ Cr Vendor  │ Cr Bank
           │            │            │
           │ (BS only)  │ (BS only)  │ (BS only)
           │            │            │
           └──── GIN ───┘            
                 │
                 │ Dr Expense CC ← EXPENSE HITS P&L HERE
                 │ Cr STIH
                 │
                 └── P&L IMPACT


SALE SIDE:

  Sale Order → Claim ──────→ Certified → Invoice ──────→ SRB (Receipt)
                │              (no-op)      │                │
                │ Dr UWIP                   │ Dr Customer    │ Dr Bank
                │ Cr Revenue CC             │ Cr UWIP        │ Cr Customer
                │                           │ Cr GST Output  │
                │ P&L: REVENUE              │                │
                │ RECOGNIZED HERE           │ (BS only)      │ (BS only)
```

---

## 10. What Happens When You Do GIN

Once GIN entries are created for consumed materials:

1. **P&L Expenses increase** — material cost CCs (DRMC, DRFD, etc.) get Dr'd
2. **STIH decreases** — stock asset reduces on BS
3. **Stock column in custom P&L** — shows remaining STIH balance as closing stock
4. **DRCW** (Composite Work Charges) — shows the total of all material expense CCs
5. **Net Profit changes** — reduces by the amount of material consumed

### Example: ₹10,000 worth of TMT Bar consumed

| Account | Before GIN | After GIN | Change |
|---------|-----------|-----------|--------|
| STIH (BS Asset) | 26,62,095.59 | 26,52,095.59 | −10,000 |
| DRMC (P&L Expense) | 0 | 10,000 | +10,000 |
| Net Profit | 1,02,68,706.83 | 1,01,58,706.83 | −10,000 |
