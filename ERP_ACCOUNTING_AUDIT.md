# PRAX ERP — Full Accounting & Module Audit

> **Date**: 2026-12-01
> **Scope**: Order, GRN, GIN, SRN, Service Order, BRR, BRG, BRS, BRB, Purchase Bill, GL Posting
> **Status**: Category guards + perpetual inventory IMPLEMENTED — awaiting activation & migration

---

## Table of Contents

1. [Material Flow (Order → GRN → BRR → BRB → PB → GL)](#1-material-flow)
2. [Service Flow (Service Order → SRN → BRR → BRB → PB → GL)](#2-service-flow)
3. [GIN Flow (Stock Issue → GL)](#3-gin-flow)
4. [CC Code & Group Structure Issues](#4-cc-code--group-structure-issues)
5. [Master Bug List](#5-master-bug-list)
6. [Recommended Fix Order](#6-recommended-fix-order)

---

## 1. Material Flow

### Current Chain

```
Order (category_code, cost_head, vendor_id)
  │  Categories: Purchases_Order, Customer_Supply_Order, Site_Transfer_Order
  ↓
GRN (received_category, order_id → Order)
  │  Categories: Purchases_Order, With_Out_Purchases_Order, Site_Transfer_Order,
  │              Customer_Supply_Order, Returnable_Inventory, Loan_Return
  │  Stock posting: +qty at PO rate (ignores category)
  │  GL posting: returns None — deliberately disabled (no-op)
  ↓
BRR (order_category, order_type="GRN", order_id → Order, NO grn_id)
  │  Pure workflow/document entity — no accounting impact
  ↓
BRB (brr_id → BRR, billing_type="GRN", items link to grn_items)
  │  BrbItem has: billing_qty, rate, amount, gst
  │  No accounting posting — workflow only
  ↓
Purchase Bill (brr_id → BRR only, NO grn_id, NO order_category)
  │  Items have cc_code from BRB CC grouping (via Item.cc_code_id)
  ↓
GL Posting: Dr item.cc_code (expense) / Cr Vendor — SAME for ALL categories
```

### Material Flow Gaps

| Gap | Description |
|-----|-------------|
| **GRN GL = no-op** | `post_grn_accounting()` returns `None, []` — no stock asset entry on goods receipt |
| **GRN stock ignores category** | `post_grn_stock()` creates +qty entries for ALL categories identically |
| **BRR has no GRN link** | BRR links to Order but NOT to GRN — only BRB items link to GRN items |
| **PB has no category** | PurchaseBillMaster has no `order_category`, `grn_id`, or `category_code` field |
| **PB posting is category-blind** | `_post_purchase_bill()` always does Dr CC / Cr Vendor regardless of order type |
| **CC from Item master only** | `_cc_summary_from_brb()` resolves CC from `Item.cc_code_id` — no project override possible |

---

## 2. Service Flow

### Current Chain

```
Service Order (PW Order) — category: Work_Order, Hire_Order, Job_Contract_Order
  │  Sub-categories: Service (SER_001), Composite (COM_001), Expenses (EXP_001)
  │  Cost heads: Project_Work, Fixed_Asset
  ↓
SRN (received_category, order_id → PW Order, vendor_id)
  │  SrnItem has: qty only — NO rate, NO amount
  │  NO stock posting (services aren't inventory)
  │  NO GL posting
  ↓
BRR (order_category, order_type="SRN", pw_order_id → PW Order)
  │  Pure workflow/document entity
  ↓
BRB (brr_id → BRR, billing_type="SRN", items link to srn_items)
  │  BrbItem has: billing_qty, rate (from PW Order item rate), amount, gst
  ↓
Purchase Bill (brr_id → BRR, items have cc_code from BRB CC grouping)
  ↓
GL Posting: Dr item.cc_code (expense) / Cr Vendor — SAME posting rule as materials
```

### Service Flow Gaps

| Gap | Description |
|-----|-------------|
| **Same blind posting as GRN** | All three SRN categories get identical Dr CC / Cr Vendor treatment |
| **cost_head ignored** | "Project_Work" vs "Fixed_Asset" flows through chain but posting never reads it |
| **No capital vs revenue distinction** | Fixed Asset service work is debited as expense instead of capitalizing |
| **No retention/holdback** | Full amount booked as vendor payable — common 5-10% retention not modeled |
| **Duplicate billing models** | Both BRS (old standalone) and BRB (new unified) exist for SRN billing |

---

## 3. GIN Flow

### Current Chain

```
GIN (issue_category, order reference optional)
  │  Categories: Project_Consumption, Return_to_Vendor, Return_to_Customer,
  │              Site_Transfer_Order, Returnable_Inventory, Loan_to_Others,
  │              Chargeable_to_Vendor
  │
  │  Stock posting: -qty at WAC rate (ignores category — ALL categories reduce stock)
  │  GL posting: Dr CC / Cr SAME CC = nets to zero (financial no-op)
  ↓
No downstream billing chain
```

### GIN Flow Gaps

| Gap | Description |
|-----|-------------|
| **GL posting is a no-op** | Debits and credits the SAME CC code — every GIN nets to zero |
| **Category-blind stock posting** | ALL 7 categories reduce stock equally — but only Project_Consumption should be P&L expense |
| **Category-blind GL posting** | No distinction between expense (consumption) and stock movements (transfers, returns) |
| **Return categories reduce stock** | Return_to_Vendor, Site_Transfer_Order etc. should be stock-to-stock movements, not consumption |

### GIN Category Accounting (Target)

| Category | Is P&L Expense? | Correct Stock Treatment | Correct GL Treatment |
|----------|-----------------|------------------------|---------------------|
| **Project_Consumption** | YES | -qty at WAC | Dr Expense CC / Cr Stock-in-Hand |
| **Return_to_Vendor** | NO | -qty (removed from our stock) | Dr Vendor / Cr Stock-in-Hand |
| **Return_to_Customer** | NO | -qty (returned to customer) | Dr Customer / Cr Stock-in-Hand |
| **Site_Transfer_Order** | NO | -qty here, +qty at destination | Dr Stock-in-Hand (dest) / Cr Stock-in-Hand (source) |
| **Returnable_Inventory** | NO | -qty (may come back) | Dr Returnable Asset / Cr Stock-in-Hand |
| **Loan_to_Others** | NO | -qty (may come back) | Dr Loan Asset / Cr Stock-in-Hand |
| **Chargeable_to_Vendor** | NO | -qty (vendor responsible) | Dr Vendor / Cr Stock-in-Hand |

---

## 4. CC Code & Group Structure Issues

### Current Production CC Placement

| CC Codes | Current BS Group | Correct BS Group | pl_linked | Issue |
|----------|-----------------|------------------|-----------|-------|
| DRMC, DRMH, DRMS, DRFD, DRUS | Sundry Creditors (CL_SC) | Stock-in-Hand (CA_SIH) | True | Material CCs in Liabilities — should be Assets for perpetual inventory |
| DRCW, POIM | Stock-in-Hand (CA_SIH) | Stock-in-Hand (CA_SIH) | True | Correct BS group but pl_linked=True means GRN Dr would hit P&L |
| SRCW | Current group | Trade Receivables | — | Needs group move (pre-existing bug) |
| Fixed Asset CCs (23 CCs) | NCA_FA | NCA_FA | False | Correctly placed, no change needed |

### pl_linked Conflict

A CC code with `pl_linked=True` has dual identity — it appears on BOTH Balance Sheet and P&L. For stock accounting:

- **Stock CCs MUST have `pl_linked=False`** — a GRN debit (Dr Stock-in-Hand) should ONLY appear on Balance Sheet
- **Expense CCs need `pl_linked=True`** — a GIN debit (Dr Material Expense) should appear on P&L
- **Solution**: Separate stock CCs (pl_linked=False) from expense CCs (pl_linked=True). GRN debits stock CC, GIN debits expense CC.

---

## 5. Master Bug List

### Priority 1 — Active Accounting Bugs (Wrong GL Entries in Production)

| ID | Module | Bug | Impact |
|----|--------|-----|--------|
| **P1-1** | GIN Accounting | `post_gin_accounting()` debits and credits the SAME CC code — nets to zero | Every GIN is a financial no-op. P&L never sees material consumption |
| **P1-2** | GRN Accounting | `post_grn_accounting()` returns `None, []` — deliberately disabled | No stock asset entry on goods receipt |
| **P1-3** | PB Posting | `_post_purchase_bill()` treats ALL bills as direct expense regardless of order category | Site Transfer and Customer Supply orders wrongly create vendor liability + expense |
| **P1-4** | PB — Site Transfer | Site_Transfer_Order bills get Dr Expense / Cr Vendor | No actual purchase — this is an inter-site stock movement, should NOT create vendor payable |
| **P1-5** | PB — Customer Supply | Customer_Supply_Order bills get Dr Expense / Cr Vendor | Customer supplied the material — should not create vendor payable |

### Priority 2 — Structural Gaps (Block Perpetual Inventory)

| ID | Module | Bug | Impact |
|----|--------|-----|--------|
| **P2-1** | CC Code — BS group | Material CCs (DRMC, DRMH, DRMS, DRFD, DRUS) under Sundry Creditors (CL_SC) | Can't serve as stock asset accounts — wrong financial statement placement |
| **P2-2** | CC Code — pl_linked | DRCW and POIM under CA_SIH have pl_linked=True | GRN Dr would wrongly appear on P&L |
| **P2-3** | PB — no category link | PurchaseBillMaster has NO `order_category`, `grn_id`, or `category_code` | PB posting can't distinguish purchase from transfer |
| **P2-4** | PB — CC source | `_cc_summary_from_brb()` resolves CC from Item.cc_code_id (global default) | No project-specific CC override |
| **P2-5** | GIN — category-blind | `post_gin_stock()` and `post_gin_accounting()` ignore `issue_category` | All 7 GIN categories treated same as consumption |
| **P2-6** | GRN — category-blind | `post_grn_stock()` ignores `received_category` | All GRN categories create identical stock entries |

### Priority 3 — Missing Controls (ERP Completeness)

| ID | Module | Bug | Impact |
|----|--------|-----|--------|
| **P3-1** | Rate variance | No PO rate vs invoice rate comparison | Rate differences go untracked |
| **P3-2** | Three-way match | No automated PO qty×rate ≈ GRN qty×rate ≈ PB amount check | Over-billing on amount not caught |
| **P3-3** | BRR/BRB posting | No entry in `_POSTING_RULES` for BRR or BRB | No GL audit trail of billing approval |
| **P3-4** | SRN — cost_head | cost_head ("Project_Work"/"Fixed_Asset") ignored by posting | Fixed Asset service work debited as expense |
| **P3-5** | Retention | No retention/holdback model for service orders | Full amount booked as vendor payable |
| **P3-6** | Duplicate models | Both BRS (old) and BRB (new unified) exist for SRN billing | Code confusion, potential data split |

### Priority 4 — Pre-existing Bugs (From Prior Sessions)

| ID | Module | Bug | Fix |
|----|--------|-----|-----|
| **P4-1** | Ledger | `abs()` bug in `ledger_service.py` — wrong sign on some entries | Fix the abs() call |
| **P4-2** | CC Code | SRCW needs to move to Trade Receivables group | Update group_id |
| **P4-3** | Schema | `pl_section` column migration needed in `group_master` | Alembic migration |
| **P4-4** | Sale Bill | 2 approved sale bills with null debtor | Data fix |
| **P4-5** | GinItem | Alembic migration for `item_id`, `rate`, `amount` column changes | User creates migration |

---

## 6. Recommended Fix Order

### Step 1 — Quick Pre-existing Fixes
> *No logic changes, standalone data/schema fixes*

- **P4-1**: Fix `abs()` bug in `ledger_service.py`
- **P4-2**: Move SRCW to Trade Receivables group
- **P4-3**: Alembic migration for `pl_section` column
- **P4-4**: Fix 2 sale bills with null debtor
- **P4-5**: GinItem model migration

### Step 2 — CC Code Group Corrections
> *Prerequisite for all accounting fixes*

- **P2-1**: Move material CCs (DRMC, DRMH, DRMS, DRFD, DRUS) from CL_SC → CA_SIH
- **P2-2**: Set `pl_linked=False` on stock CCs (DRCW, POIM, and the moved CCs)
- Create new expense CCs if needed for GIN consumption posting

### Step 3 — Add order_category to PB Model
> *Schema change — plumbing only, no posting logic yet*

- **P2-3**: Add `order_category` column to `purchase_bill_master`
- Populate from BRR's `order_category` during PB creation
- Backfill existing PBs from their BRR chain

### Step 4 — Category-Aware PB Posting
> *Fix live accounting bugs*

- **P1-3**: Make `_post_purchase_bill()` branch on `order_category`
- **P1-4**: Site_Transfer_Order → no vendor Cr, inter-project Dr/Cr instead
- **P1-5**: Customer_Supply_Order → no vendor Cr, different GL treatment
- **P3-4**: Read `cost_head` for Fixed Asset vs expense distinction

### Step 5 — Category-Aware GRN/GIN Stock & GL Posting
> *Stock entries respect categories*

- **P2-6**: GRN stock posting per `received_category`:
  - Purchases_Order → +qty (normal stock in)
  - Site_Transfer_Order → +qty (transfer in, no vendor)
  - Customer_Supply_Order → +qty (customer-provided, no vendor cost)
  - Returnable_Inventory, Loan_Return → +qty (temporary/returned)
- **P2-5**: GIN stock posting per `issue_category`:
  - Project_Consumption → -qty, Dr Expense / Cr Stock
  - Return_to_Vendor → -qty, Dr Vendor / Cr Stock
  - Site_Transfer_Order → -qty here, +qty at destination
  - Returnable_Inventory, Loan_to_Others → -qty, Dr Asset / Cr Stock

### Step 6 — Enable GRN and GIN Accounting (Perpetual Inventory Cutover)
> *The big switch — requires cutoff date*

- **P1-2**: GRN accounting: Dr Stock-in-Hand / Cr GRN Clearing
- **P1-1**: GIN accounting: Dr Expense CC / Cr Stock-in-Hand
- PB posting changes: Dr GRN Clearing / Cr Vendor (instead of Dr Expense / Cr Vendor)
- Cutoff-date approach: new posting rules apply only to transactions after cutoff

### Step 7 — Controls & Validation
> *Important but not blocking*

- **P3-1**: Rate variance tracking (PO rate vs invoice rate)
- **P3-2**: Three-way match validation (PO ↔ GRN ↔ PB)
- **P3-3**: Consider memo GL entry at BRB approval for audit trail

### Step 8 — ERP Polish
> *Can be deferred*

- **P3-5**: Retention/holdback model for service orders
- **P3-6**: Deprecate BRS if BRB is the active path; migrate any BRS data

---

## Key File References

| File | What It Does |
|------|-------------|
| `erp_backend/app/modules/finance/accounting/posting_rules.py` | All GL posting rules, `_POSTING_RULES` dispatch map |
| `erp_backend/app/modules/finance/accounting/stock_posting_rules.py` | GRN/GIN stock + accounting posting |
| `erp_backend/app/modules/finance/purchase_bill/service.py` | PB creation, BRR→BRB→PB chain, CC resolution |
| `erp_backend/app/modules/billing/brr_billing/service.py` | Unified BRB billing (GRN + SRN) |
| `erp_backend/app/modules/billing/brr_billing_srn/service.py` | Older standalone SRN billing (BRS) |
| `erp_backend/app/models/purchaseBill.py` | PB model — has brr_id but NO grn_id/order_category |
| `erp_backend/app/models/brrMaster.py` | BRR model — has order_category, order_id but NO grn_id |
| `erp_backend/app/models/brbMaster.py` | Unified BRB model — items link to grn_items or srn_items |
| `erp_backend/app/models/brgMaster.py` | Older BRG model (GRN billing) |
| `erp_backend/app/models/brsMaster.py` | Older BRS model (SRN billing) |
| `erp_backend/app/models/ginMaster.py` | GIN model — issue_category field |
| `erp_backend/app/models/grnMaster.py` | GRN model — received_category, order_id |
| `erp_backend/app/models/stockLedger.py` | Stock ledger — WAC tracking |
| `erp_backend/app/models/cc_code.py` | CC Code model — pl_linked, group_id, pl_group_id |
| `erp_backend/app/models/ORDER_projectwork.py` | Service Order (PW Order) model |
| `erp_backend/app/models/srnMaster.py` | SRN model — SrnItem has qty only, no rate/amount |
| `erp-frontend/src/components/resource/gin/GINLeftPanel.jsx` | GIN categories config |
| `erp-frontend/src/components/resource/grn/GRNLeftPanel.jsx` | GRN categories config |
| `erp-frontend/src/components/resource/srn/SRNLeftPanel.jsx` | SRN categories config |
| `erp-frontend/src/components/resource/order/sections/OrderBasicSection.jsx` | Order categories config |
| `erp_backend/app/modules/finance/accounting/perpetual_inventory_config.py` | **NEW** — Perpetual inventory config & cutoff date |

---

## 7. Perpetual Inventory Implementation

> **Implemented**: 2026-12-01
> **Status**: Code complete — disabled by default, awaiting legacy data upload confirmation

### What Was Done

Three files modified/created to implement the full perpetual inventory system:

#### A. `perpetual_inventory_config.py` (NEW)

Central config file controlling the perpetual inventory system:
- `PERPETUAL_INVENTORY_ENABLED = False` — master switch (flip to `True` when ready)
- `PERPETUAL_CUTOFF_DATE = None` — set to go-live date (e.g. `date(2027, 4, 1)`)
- `is_perpetual_active(transaction_date)` — helper that checks both flag and date
- `GRNC_CC_CODE = "GRNC"` — GRN Clearing CC code (must exist in cc_codes before activation)
- Category constants for GIN and GRN (expense, transfer, vendor return, etc.)
- `PB_NO_VENDOR_PAYABLE_CATEGORIES` — categories that should not create vendor payable

#### B. `stock_posting_rules.py` (REWRITTEN)

**`post_grn_accounting()`** — was: returns `None, []` (no-op) → now:
- Legacy mode: still returns `None, []` (unchanged behavior)
- Perpetual mode: `Dr item.cc_code (Stock-in-Hand) / Cr GRNC`
- Skips Site_Transfer and Customer_Supply (no monetary GL impact)

**`post_gin_accounting()`** — was: `Dr CC / Cr same CC` (nets to zero) → now:
- Legacy mode: still `Dr CC / Cr same CC` (unchanged behavior)
- Perpetual mode, by category:
  - `Project_Consumption`: `Dr CC (expense) / Cr CC (stock reduction)` — real P&L impact
  - `Return_to_Vendor / Chargeable_to_Vendor`: `Dr Vendor / Cr CC (stock)`
  - `Site_Transfer_Order`: no GL posting (stock ledger only)
  - `Return_to_Customer`: no GL posting (zero-cost reversal)
  - `Returnable_Inventory / Loan_to_Others`: `Dr CC / Cr CC` (BS-to-BS movement)

**`post_grn_stock()`** — now category-aware:
- `Customer_Supply_Order`: enters stock at zero rate (no cost)
- All other categories: unchanged (stock-in at PO rate)

**`post_gin_stock()`** — structurally unchanged (all GIN categories reduce stock)

#### C. `posting_rules.py` → `_post_purchase_bill()` (REWRITTEN)

**Was**: blindly `Dr item.cc_code / Cr Vendor` for ALL bills → **Now**:
- Legacy mode: `Dr item.cc_code / Cr Vendor` (unchanged behavior)
- Perpetual mode: `Dr GRNC / Cr Vendor` (settles GRN Clearing account)
- `Site_Transfer_Order` / `Customer_Supply_Order`: returns `None, []` (no vendor payable)
- GST, discount, round-off lines unchanged in both modes
- Order category resolved via `bill.order_category` (snapshot from BRR), fallback to `bill.brr.order_category`

### Activation Checklist

When legacy data upload is confirmed, do the following:

1. **Create GRNC CC code** in `cc_codes` table:
   - `cc_code = "GRNC"`
   - `cc_name = "GRN Clearing Account"`
   - Set `group_id` / `sub_group_id` to Current Liabilities
   - `pl_linked = False` (this is a BS-only account)

2. **Verify material CC codes** are in BS position:
   - Each material CC (DRMC, DRMH, etc.) should have `group_id` pointing to Current Assets → Stock-in-Hand
   - Their `pl_group_id` should point to the P&L expense group for consumption posting

3. **Set cutoff date** in `perpetual_inventory_config.py`:
   ```python
   PERPETUAL_INVENTORY_ENABLED = True
   PERPETUAL_CUTOFF_DATE = date(2027, 4, 1)  # or whatever FY start
   ```

4. **Test with one GRN → PB cycle** on the cutoff date before going live

### GL Entry Summary (Perpetual Mode)

```
GRN Approved (Purchases_Order):
  Dr  DRMC (Stock-in-Hand)     1,00,000
    Cr  GRNC (GRN Clearing)              1,00,000

PB Approved (Purchases_Order):
  Dr  GRNC (GRN Clearing)     1,00,000
  Dr  GST8 (Input CGST)          9,000
  Dr  GST9 (Input SGST)          9,000
    Cr  Vendor Payable                    1,18,000

GIN Approved (Project_Consumption):
  Dr  DRMC (Expense - PL)        50,000
    Cr  DRMC (Stock-in-Hand - BS)           50,000

GIN Approved (Return_to_Vendor):
  Dr  Vendor (reversal)          20,000
    Cr  DRMC (Stock-in-Hand)               20,000

GIN Approved (Site_Transfer):
  → No GL posting (stock ledger transfer only)

GRN Approved (Customer_Supply):
  → No GL posting (zero-cost stock entry only)
```

### What Still Needs Fixing (Separate from Perpetual)

These bugs exist in both legacy and perpetual modes and should be fixed independently:
- ~~Bug #1: `abs()` in P&L report~~ — **FIXED** (see §8 below)
- Bug #3: SRCW (Sale Receipt) in wrong group (should be Trade Receivables) — **DB change, user runs**
- Bug #12: `pl_section` column migration needed — **DB migration, user runs**
- Bug #14: 2 sale bills with null debtor_id — **DB fix, user runs**
- Bug #15: GinItem model columns not in migration — **DB migration, user runs**

---

## 8. Fixes Applied (This Session)

> **Date**: 2026-12-01
> **Scope**: Category guards, P&L bug, vendor return posting, PB flow restriction

### A. P&L Report — abs() Bug Fixed

**File**: `ledger_service.py` line ~752
**Was**: `"net": float(abs(net))` — all P&L account amounts shown as positive regardless of side
**Problem**: When `_build_subgroup_tree` and `_build_group_tree` sum `a["net"]` for group totals,
positive-only values make totals wrong when a group has mixed-sign entries
**Fix**: Income accounts get `net` (positive = earned), expense accounts get `-net` (positive = spent).
Group totals now sum correctly. The `total_income` / `total_expense` / `netProfit` calculations
were already using raw `net` with sign, so they remain correct.

### B. GIN Vendor Returns — Now Post Properly in Legacy Mode

**File**: `stock_posting_rules.py` → `post_gin_accounting()`
**Was**: ALL non-skipped GIN categories got `Dr CC / Cr same CC` = zero in legacy mode
**Problem**: Vendor returns (Return_to_Vendor, Chargeable_to_Vendor) should reduce vendor payable,
but legacy mode made them a financial no-op
**Fix**: Vendor return categories now post `Dr Vendor / Cr CC` in BOTH legacy and perpetual modes
(this is a real receivable from the vendor, not just a stock movement). The aggregate Dr Vendor
line is built at the end of the function.

**Why vendor returns are different from consumption**: In the direct-expense model, PB already
recorded the expense at billing time. Project_Consumption GINs only move stock (Dr/Cr same CC
is correct). But returning goods to a vendor means the vendor now owes us — that's a NEW
financial event not captured by PB.

### C. PB Flow — Non-Billable Categories Blocked

**File**: `purchase_bill/service.py`

1. **`get_available_brrs()`** — added filter: `~BrrMaster.order_category.in_(_NO_PB_CATEGORIES)`
   Site_Transfer_Order and Customer_Supply_Order BRRs no longer appear in the PB creation picker.

2. **`create_purchase_bill()`** — added safety guard: returns 400 error if the linked BRR's
   order_category is Site_Transfer_Order or Customer_Supply_Order.

**Why**: These categories have no vendor payable. Site Transfers are internal stock movements
between projects. Customer Supply is material provided by the customer at no cost. Neither
should create a Purchase Bill or vendor liability.

**BRR/BRB still allowed**: BRR and BRB can still be created for these categories (audit trail /
documentation). The guard is only at PB creation level.

### D. PB Model — `order_category` Column Added

**File**: `purchaseBill.py`
**Change**: Added `order_category = db.Column(db.String(100), nullable=True)` to PurchaseBillMaster

**Why**: PB posting needs to know the order category to determine GL treatment. Previously it
had to traverse the BRR relationship (extra query). Now the category is snapshot during PB creation
(like `brr_no` and `brr_date` are already snapshot).

**Migration required**: User needs to run:
```sql
ALTER TABLE purchase_bill_master ADD COLUMN order_category VARCHAR(100);
```
And backfill existing records:
```sql
UPDATE purchase_bill_master pb
SET order_category = brr.order_category
FROM brr_master brr
WHERE pb.brr_id = brr.id AND pb.order_category IS NULL;
```

### E. PB Creation — Saves `order_category` from BRR

**File**: `purchase_bill/service.py` → `create_purchase_bill()`
**Change**: Now saves `order_category = brr.order_category` when creating a PB

### F. PB Posting — Uses Local `order_category`

**File**: `posting_rules.py` → `_post_purchase_bill()`
**Change**: Reads `bill.order_category` first (direct column, no extra query), falls back to
`bill.brr.order_category` for existing PBs created before the migration.

### CC Code Placement — Corrected Understanding

The earlier audit flagged material CCs (DRMC, DRMH, etc.) under Sundry Creditors as a bug.
**Re-analysis**: In the current direct-expense model, PB posts `Dr CC (expense) / Cr Vendor`.
The CC codes appear under Sundry Creditors because that's their BS group assignment — this
is the current chart of accounts design, not necessarily a bug. The material CC balances show
as credits under Sundry Creditors because vendor payable flows through them.

**When perpetual inventory is activated**, material CCs will need to be moved to Current Assets →
Stock-in-Hand (CA_SIH) since they'll represent stock value on the balance sheet. This is a
configuration change the user will make at activation time, not a code bug.

---

## 9. Remaining Manual Steps (User Action Required)

### Database Migrations

```sql
-- 1. Add order_category to purchase_bill_master
ALTER TABLE purchase_bill_master ADD COLUMN order_category VARCHAR(100);

-- 2. Backfill from BRR
UPDATE purchase_bill_master pb
SET order_category = brr.order_category
FROM brr_master brr
WHERE pb.brr_id = brr.id AND pb.order_category IS NULL;

-- 3. (Existing) Add pl_section to group_master if not present
-- ALTER TABLE group_master ADD COLUMN pl_section VARCHAR(50);

-- 4. (Existing) Fix null debtor on 2 sale bills
-- UPDATE sale_bill_master SET debtor_id = <correct_id> WHERE debtor_id IS NULL AND workflow_status = 'Approved';
```

### CC Code Changes (For Perpetual Activation)

When ready to switch to perpetual inventory:
1. Create `GRNC` CC code (GRN Clearing Account) under Current Liabilities
2. Move material CCs (DRMC, DRMH, DRMS, DRFD, DRUS) to CA_SIH group
3. Set `pl_linked = False` on stock CCs
4. Set cutoff date in `perpetual_inventory_config.py`
5. Test one full GRN → PB → GIN cycle

---

## 10. Session 3 Fixes — End-to-End Bug Fixes (2026-12-01)

### G. GRN Approval — Stop Silently Swallowing Errors (CRITICAL)

**File**: `grn/service.py` → `approve_grn()` (line ~809)
**Before**: `except Exception: pass` — if stock or GL posting failed, GRN was still marked
Approved and committed. Stock entries and accounting entries could be missing with no error.
**After**: Stock failure rolls back and returns 500. Accounting failure logs a warning but
lets the GRN approval proceed (consistent with GIN behavior — stock is critical, GL can be
re-posted). Added `logging` import.

### H. GIN Legacy Mode — Skip Zero-Net GL Entries

**File**: `stock_posting_rules.py` → `post_gin_accounting()` (line ~313)
**Before**: Legacy non-vendor-return GINs posted `Dr CC / Cr same CC` — nets to zero in GL.
These entries bloated the accounting ledger with no financial meaning since PB already captured
the expense in the direct-expense model.
**After**: Legacy non-vendor-return GINs now return `None, []` (no GL posting). Stock ledger
entries are still posted normally. Only vendor returns generate GL entries in legacy mode
(Dr Vendor / Cr CC — reduces vendor payable).

### I. GIN Vendor Return — Vendor Validation

**File**: `stock_posting_rules.py` → `post_gin_accounting()` (line ~369)
**Before**: If a Return_to_Vendor GIN had no vendor_id, Cr CC lines were created but the
Dr Vendor line was silently skipped → unbalanced posting → PostingError → warning only →
stock posted but GL inconsistent.
**After**: Raises `PostingError` with clear message when vendor_id is missing for a vendor
return category. This propagates to the GIN approval handler and blocks approval.

**File**: `gin/service.py` → `create_gin()` (line ~464)
**Added**: Validation at GIN creation — `Return_to_Vendor` and `Chargeable_to_Vendor`
categories now require vendor_id. Returns 400 if missing.

### J. GRN Stock Posting — item_id Fix for Non-PO Lines

**File**: `stock_posting_rules.py` → `post_grn_stock()` (line ~448)
**Before**: `item_id=item.order_item_id or item.id` — when `order_item_id` was None
(non-PO GRNs like With_Out_Purchases_Order), fell back to `item.id` which is `GrnItem.id`
(the PK of the grn_items table), NOT `Item.id` from the items master table. Downstream
GIN stock-out lookups that join `Item.id == StockLedger.item_id` would fail to match.
**After**: Batch-loads Item records by item_code for non-PO lines. Resolves `Item.id`
(master table PK) correctly. Skips the line if no matching Item found (defensive).

---

## 11. Recommendation: Current Model vs Perpetual Inventory

### Current Model (Direct Expense) — Recommended for Now

| Aspect | Assessment |
|---|---|
| GRN Accounting | No-op (correct — no stock asset to record) |
| PB Accounting | Dr CC (expense) / Cr Vendor (payable) — expense at bill time |
| GIN Accounting | Stock ledger only, no GL (after fix H) — correct |
| GIN Vendor Returns | Dr Vendor / Cr CC — reduces payable (correct in both modes) |
| Stock Tracking | Stock ledger with WAC — works for quantity + rate tracking |
| Simplicity | Low complexity, fewer failure points |

### When to Switch to Perpetual

Switch when ANY of these become true:
1. **Auditors/lenders require BS stock valuation** — perpetual puts stock on balance sheet
2. **Significant inventory holding** — material sits in warehouse for weeks/months
3. **Inter-project transfers need proper costing** — perpetual tracks cost center to cost center
4. **Three-way match (PO-GRN-PB)** becomes a compliance requirement

### What Works Correctly Today

- Cancel/Reback via `reversal_service` properly reverses both stock and accounting
- Reject flows only happen before final approval — safe, no reversal needed
- Delete only allowed for Draft — no stock/GL yet
- PB category guards block non-billable categories (Site_Transfer_Order, Customer_Supply_Order)
- GIN stock posting resolves item_id correctly for both PO-based and stock-based lines
- GRN accounting is no-op in legacy mode (correct — PB handles expense recognition)

---

## 12. Session 3 Fixes — P&L, BS, Stock Display (2026-12-01)

### K. Stock Ledger Summary — Reversal Bug Fix

**File**: `stock/service.py` → `get_stock_ledger_summary()` (line ~384)
**Before**: Filtered `is_reversal == False` when finding the latest stock_ledger entry per
(item, project, location). After a GRN cancellation, the reversal entry (is_reversal=True)
carries the correct running balance (qty=0), but the filter picked the original non-reversal
entry (still showing qty=10). Result: cancelled GRNs still appeared as stock.
**After**: Removed `is_reversal == False` filter. The latest entry (regardless of type) always
has the correct running balance after `recalculate_running_balances()`.

### L. Stock List — Missing Stock-Based GIN Issues

**File**: `stock/service.py` → `get_stock_list()` (line ~60)
**Before**: Only counted PO-based GIN issues (via `GinItem.order_item_id → OrderItem` join).
Stock-based GIN issues (Project_Consumption, where `item_id` is set but `order_item_id` is null)
were completely missed. Result: stock balances were OVERSTATED — received qty was correct but
issued qty was understated, so closing stock showed more than reality.
**After**: Added a second GIN query for stock-based items (joins `GinItem.item_id → Item`),
merged into the same gin_map. Both PO-based and stock-based issues now counted.

### M. Balance Sheet — P&L Informational Row Double-Count Fix

**File**: `ledger_service.py` → `_build_subgroup_tree()` and `_build_bs_group_tree()`
**Before**: The P&L "Net Profit (Current Period)" informational row was added to the Equity
group for display, correctly NOT added to `total_liabilities`, but WAS included in the group
and sub-group totals via `sum(a["net"] for a in direct_accounts)`. This made the Equity group
total wrong (double-counted P&L) while the grand total was correct — numbers didn't add up.
**After**: Added `if not a.get("_informational")` filter in both total calculations. The P&L
row still appears in the Equity section for display but is excluded from all totals.

### P&L / BS / Ledger Verification

| Report | What Hits | Correct? |
|---|---|---|
| **P&L Income** | Sale Bill (Dr Debtor / Cr Income CC), Sale Receipt | ✓ Cr-Dr shown as positive income |
| **P&L Expense** | Purchase Bill (Dr CC / Cr Vendor), Petty Cash | ✓ Dr-Cr shown as positive expense |
| **P&L Net Profit** | totalIncome - totalExpense | ✓ Signed correctly |
| **BS Assets** | Bank/Cash (Dr heavy), Sundry Debtors, Material CCs | ✓ Dr-Cr shown as positive |
| **BS Liabilities** | Sundry Creditors (Cr heavy), Vendor payables | ✓ Cr-Dr shown as positive |
| **BS Equity P&L** | Informational row, NOT in totals (after fix M) | ✓ No double-count |
| **Stock Ledger** | GRN stock-in, GIN stock-out, WAC maintained | ✓ Reversals handled correctly (fix K) |
| **Stock List** | PO-based + stock-based GIN issues counted (fix L) | ✓ Accurate closing qty |
| **General Ledger** | Running balance per account, cancelled pairs excluded | ✓ |
| **Trial Balance** | Dr/Cr totals per account, cancelled excluded | ✓ |
