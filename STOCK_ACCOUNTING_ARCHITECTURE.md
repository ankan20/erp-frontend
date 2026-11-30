# PRAX ERP — Stock & Inventory Accounting Architecture

> **Purpose**: Complete blueprint for how stock movements should hit the accounting ledger,
> how inventory values should appear in BS / P&L / Trial Balance, and the migration
> plan from the current (broken) approach to the correct perpetual-inventory model —
> with zero double-entry risk on historical data.

---

## 1. Current State (What's Wrong)

### 1.1 Current Flow

```
Purchase Order → GRN (stock in) → Purchase Bill (expense) → Payment
                      ↓
                 GIN (stock out)
```

| Event | Accounting Ledger (GL) | Stock Ledger |
|-------|----------------------|--------------|
| **GRN** | ❌ No GL entry (`post_grn_accounting` returns `None`) | ✅ +qty at PO rate |
| **Purchase Bill** | `Dr Expense-CC (P&L) / Cr Vendor (BS)` | Nothing |
| **GIN** | `Dr CC / Cr same CC` → nets to zero (no-op) | ✅ -qty at WAC rate |

### 1.2 Problems

1. **BS Stock-in-Hand always shows ₹0** — no GL entry ever debits/credits Stock-in-Hand CCs
2. **P&L shows Purchase cost, not Consumption cost** — expense hits P&L when bill arrives, not when material is actually used on site
3. **Stock Ledger is disconnected from GL** — physical stock tracking exists but is never reflected in financial reports
4. **GIN accounting is a no-op** — `Dr CC / Cr same CC` cancels out, so issuing material has no financial effect
5. **Project profitability per period is misleading** — materials bought in bulk in Month 1 show as full expense in Month 1, even if consumed over 6 months

### 1.3 Files Involved (Current)

| File | Role |
|------|------|
| `posting_rules.py` → `_post_grn()` | Calls `post_grn_accounting()` → returns `None` (no-op) |
| `posting_rules.py` → `_post_gin()` | Calls `post_gin_accounting()` → Dr/Cr same CC (no-op) |
| `posting_rules.py` → `_post_purchase_bill()` | Dr Expense-CC / Cr Vendor (direct expense model) |
| `stock_posting_rules.py` → `post_grn_stock()` | Stock ledger: +qty at PO rate |
| `stock_posting_rules.py` → `post_gin_stock()` | Stock ledger: -qty at WAC rate |
| `stock_posting_rules.py` → `post_grn_accounting()` | Returns `None, []` — deliberately disabled |
| `stock_posting_rules.py` → `post_gin_accounting()` | Dr CC / Cr same CC per item — nets to zero |
| `stock_ledger_service.py` | WAC calculation, running balances |
| `ledger_service.py` → `get_balance_sheet_report()` | Reads only from `accounting_ledger` — never touches `stock_ledger` |

---

## 2. Target Architecture (Perpetual Inventory)

### 2.1 How SAP / Tally / Standard ERPs Handle This

**Perpetual Inventory System** — every stock movement creates real-time GL entries:

```
GRN:            Dr Stock-in-Hand (BS Asset)    / Cr GRN Clearing (BS Liability)
Purchase Bill:  Dr GRN Clearing (BS)           / Cr Vendor Payable (BS)
GIN:            Dr Expense CC (P&L)            / Cr Stock-in-Hand (BS Asset)
```

**Result:**
- BS Stock-in-Hand = Purchased - Consumed = actual inventory value
- P&L Expense = only materials actually consumed (GIN), not purchased
- GRN Clearing = zero when all GRNs are matched to Purchase Bills (reconciliation control)

### 2.2 New PRAX Posting Rules

#### GRN — Stock In (creates BS asset)

```
Dr  Stock-in-Hand CC [item's CC → DRMC/DRMH/etc.]    (BS Asset)
Cr  GRN Clearing Account [new CC: GRNC]               (BS Liability)

Stock Ledger: +qty at PO rate  (unchanged)
```

- Each item's CC is resolved from `Item.cc_code_id` → `CCCode` (same as today's stock posting)
- GRN Clearing is a **new CC code** (see §3.1) that acts as a holding account
- Rate = PO rate from `OrderItem.rate`

#### Purchase Bill — Clears GRN Accrual (NO expense)

```
Dr  GRN Clearing Account [GRNC]                       (BS Liability)
Dr  GST Input CC [GST6/GST7/GST8]                     (BS Asset — unchanged)
Cr  Vendor Payable                                     (BS Liability — unchanged)

Stock Ledger: nothing  (unchanged)
```

- **Key change**: Purchase Bill no longer debits Expense CCs
- It debits GRN Clearing to close the accrual from GRN
- GST handling remains unchanged (Dr Input GST / part of Cr Vendor)
- Discount, round-off handling remains unchanged

#### GIN — Stock Out / Consumption (creates P&L expense)

```
Dr  Expense CC [item's cost_head from GIN]             (P&L Expense)
Cr  Stock-in-Hand CC [item's CC → DRMC/DRMH/etc.]     (BS Asset)

Stock Ledger: -qty at WAC rate  (unchanged)
```

- **Key change**: GIN now creates a real expense entry instead of a no-op
- Dr side = the consumption CC (cost head from GIN item — the site expense code)
- Cr side = the Stock-in-Hand CC (reduces the asset)
- Rate = WAC from `stock_ledger_service.get_gin_item_rate()` (unchanged)

### 2.3 Effect on Reports

#### Balance Sheet

| Section | What Shows | Source |
|---------|-----------|--------|
| **Stock-in-Hand** (CA_SIH) | GRN value minus GIN consumption = actual inventory | `accounting_ledger` CC balances (Dr from GRN, Cr from GIN) |
| **GRN Clearing** (new sub-group) | GRNs not yet matched to Purchase Bills | Should be ≈ 0 when all GRNs have matching PBs |
| **Vendor Payable** | Unchanged | Same as today |

#### Profit & Loss

| Section | What Shows | Source |
|---------|-----------|--------|
| **Material Expenses** | Only consumed materials (GIN-based) | Dr lines from GIN posting |
| **Not showing** | Purchases — no longer hits P&L directly | — |

#### Trial Balance

| Account | Debit | Credit |
|---------|-------|--------|
| Stock-in-Hand CCs | GRN amounts | GIN amounts |
| GRN Clearing | PB amounts | GRN amounts |
| Expense CCs | GIN amounts | — |
| Vendor | — | PB amounts |

#### Ledger Drilldown

Clicking Stock-in-Hand CC (e.g., DRMC) in BS shows:
- GRN entries (Dr — stock in)
- GIN entries (Cr — stock out)
- Running balance = current stock value for that category

---

## 3. New CC Codes & Groups Required

### 3.1 GRN Clearing Account

| Field | Value |
|-------|-------|
| `cc_code` | `GRNC` |
| `cc_name` | `GRN Clearing (Goods Received Not Invoiced)` |
| `group_id` | Liabilities group (id=7) |
| `sub_group_id` | New sub-group: "GRN Clearing" under Current Liabilities, OR use existing Outstanding Expenses |
| `pl_linked` | `false` |
| `status` | Active |

**Purpose**: Holds the value of goods received (GRN) but not yet billed (Purchase Bill).
When PB arrives, this account is debited to clear the accrual.

### 3.2 Expense CCs for GIN (may already exist)

GIN items reference a `cost_head` — these map to existing P&L expense CCs like:
- `DRCW` — Composite Work Charges
- `DRLC` — Service Work Charges
- `POIM` — Site Infra Materials
- etc.

These already exist and are `pl_linked = true`. No new CCs needed for the expense side.

### 3.3 Stock-in-Hand CCs (already exist)

The CCs under sub-group `CA_SIH` (Stock-in-Hand) already exist:
- `DRCW` — Composite Work Charges (if used for stock too)
- `POIM` — Site Infra Materials
- `DRMC` — Consumable Materials (from Item master `cc_code_id`)
- `DRMH` — Hardware Materials
- etc.

These are resolved from `Item.cc_code_id` → `CCCode`. No change needed.

**Important**: Some CCs (like DRMC, DRMH) currently live under **Sundry Creditors** (CL_SC)
in the BS and are `pl_linked = true` (hitting P&L as expenses). After this change:
- They need to be in **Stock-in-Hand** (CA_SIH) on the BS side
- They should NOT be `pl_linked` (stock is not an expense)
- A **separate set of expense CCs** for GIN consumption may be needed if the same code
  is used for both stock holding and consumption

**Decision needed**: Either:
- (A) Keep existing CCs for stock-in-hand, create new "consumption" CCs for GIN expense
- (B) Reuse existing CCs: GRN debits them (stock in), GIN credits them (stock out) AND
  debits a different expense CC — this is what the target architecture above describes

Option (B) is recommended — it matches how SAP and Tally work.

---

## 4. Migration Plan — No Double Entries

### 4.1 The Problem

Old data was posted with **direct expense model**:
- Purchase Bills already debited Expense CCs (P&L hit)
- No Stock-in-Hand entries exist in GL
- GIN entries are no-ops in GL

If we simply switch posting rules, old items that get GIN'd in the future would
create a **second expense** (GIN expense) on top of the Purchase Bill expense already recorded.

### 4.2 Solution: Cutoff Date Approach

Pick a **financial year boundary** as the cutoff date (e.g., `2027-04-01` for FY 2027-28).

#### Before Cutoff (Old Data) — No Changes

| Event | Keeps Old Rules |
|-------|----------------|
| GRN | No GL entry (stock ledger only) |
| Purchase Bill | Dr Expense CC / Cr Vendor |
| GIN | Dr CC / Cr same CC (no-op) |

All old transactions stay exactly as posted. No re-posting, no reversal.

#### From Cutoff Onward (New Data) — New Rules

| Event | New Rules |
|-------|-----------|
| GRN | Dr Stock-in-Hand CC / Cr GRN Clearing |
| Purchase Bill | Dr GRN Clearing / Cr Vendor (NOT expense) |
| GIN | Dr Expense CC / Cr Stock-in-Hand CC |

### 4.3 Opening Stock Balance Entry

On the cutoff date, post a one-time **Opening Balance Journal Entry**:

```
Dr  Stock-in-Hand CCs (per category)   — values from stock_ledger closing as of cutoff-1
Cr  Opening Stock Equity / Retained Earnings
```

This brings the stock value onto the BS from day one of the new FY.

**How to calculate opening values**:
```sql
-- Closing stock value per CC category as of cutoff date
SELECT
  cc.cc_code,
  cc.cc_name,
  SUM(sl.running_value) AS closing_value
FROM (
  SELECT DISTINCT ON (item_id, project_code, location_id)
    item_id, project_code, location_id, running_qty, running_value, item_code
  FROM stock_ledger
  WHERE transaction_date <= '2027-03-31'    -- day before cutoff
    AND is_reversal = FALSE
  ORDER BY item_id, project_code, location_id, transaction_date DESC, id DESC
) sl
JOIN items i ON i.item_code = sl.item_code   -- or i.id = sl.item_id
JOIN cc_code cc ON cc.id = i.cc_code_id
WHERE sl.running_qty > 0
GROUP BY cc.cc_code, cc.cc_name;
```

### 4.4 Handling the Transition Period

**GRN before cutoff, Purchase Bill after cutoff**:
- The GRN was under old rules (no GL entry)
- The PB would try to debit GRN Clearing, but there's nothing to clear
- **Fix**: Check if GRN was posted before cutoff → if so, use OLD PB rule (Dr Expense / Cr Vendor)
- Implementation: Add a date check in `_post_purchase_bill()`:

```python
def _post_purchase_bill(source_id):
    bill = PurchaseBillMaster.query.get(source_id)
    if bill.processing_date < CUTOFF_DATE:
        return _post_purchase_bill_old(source_id)  # Dr Expense / Cr Vendor
    else:
        return _post_purchase_bill_new(source_id)  # Dr GRN Clearing / Cr Vendor
```

**GRN before cutoff, GIN after cutoff**:
- These items are part of the opening stock balance (included in §4.3 opening JE)
- GIN after cutoff correctly debits Expense and credits Stock-in-Hand
- The opening JE already put the stock value on BS, so the GIN credit properly reduces it
- ✅ No double entry

**GRN after cutoff, GIN after cutoff**:
- Both use new rules
- ✅ Correct perpetual flow

**GRN after cutoff, Purchase Bill after cutoff**:
- Both use new rules
- ✅ GRN Clearing nets to zero

---

## 5. Code Changes Required

### 5.1 Backend — Posting Rules (`posting_rules.py`)

#### `_post_purchase_bill()` — Major Rewrite

**Before (current)**:
```python
# Lines 146-154: Dr Expense CC per item
for item in bill.items:
    amt = _d(item.basic_amount)
    if amt > 0:
        lines.append(_cc_line(item.cc_code, "Dr", amt, ...))
```

**After (new)**:
```python
if bill.processing_date >= CUTOFF_DATE:
    # NEW: Dr GRN Clearing (not expense)
    total_basic = sum(_d(i.basic_amount) for i in bill.items if _d(i.basic_amount) > 0)
    if total_basic > 0:
        lines.append(_cc_line("GRNC", "Dr", total_basic, ...))
else:
    # OLD: Dr Expense CC per item (keep for historical bills)
    for item in bill.items:
        amt = _d(item.basic_amount)
        if amt > 0:
            lines.append(_cc_line(item.cc_code, "Dr", amt, ...))
```

GST, discount, round-off, vendor Cr line — all unchanged.

### 5.2 Backend — Stock Posting Rules (`stock_posting_rules.py`)

#### `post_grn_accounting()` — Reactivate with new logic

**Before (current)**: Returns `None, []` (disabled)

**After (new)**:
```python
def post_grn_accounting(source_id):
    grn = GrnMaster.query.get(source_id)
    if grn.grn_date < CUTOFF_DATE:
        return None, []  # Old GRNs: no GL entry (keep old behavior)

    lines = []
    total = Decimal("0")

    for item in grn.items:
        qty = _d(item.current_received_qty)
        rate = _get_po_rate(item)
        amt = (qty * rate).quantize(Decimal("0.01"))
        if amt <= 0:
            continue

        cc_id, cc_code = _item_cc(item.item_code)

        # Dr Stock-in-Hand CC
        lines.append({
            "account_type": "CC", "cc_id": cc_id, "dr_cr": "Dr",
            "amount": amt, "cost_centre_code": cc_code, ...
        })
        total += amt

    if total > 0:
        # Cr GRN Clearing
        grnc_id, _ = _resolve_cc_id("GRNC")
        lines.append({
            "account_type": "CC", "cc_id": grnc_id, "dr_cr": "Cr",
            "amount": total, "cost_centre_code": "GRNC", ...
        })

    header = {"posting_date": grn.grn_date, "voucher_no": grn.grn_no, ...}
    return header, lines
```

#### `post_gin_accounting()` — Fix the no-op

**Before (current)**: Dr CC / Cr same CC (nets to zero)

**After (new)**:
```python
def post_gin_accounting(source_id):
    gin = GinMaster.query.get(source_id)
    if gin.gin_date < CUTOFF_DATE:
        return None, []  # Old GINs: keep no-op behavior

    lines = []

    for item in gin.items:
        qty = _d(item.issue_qty)
        rate = get_gin_item_rate(item_id, project_code, location_id)
        amt = (qty * rate).quantize(Decimal("0.01"))
        if amt <= 0:
            continue

        stock_cc_id, stock_cc_code = _item_cc(item_code)       # Stock-in-Hand CC
        expense_cc_code = item.cost_head or stock_cc_code       # Expense CC from GIN

        # Dr Expense CC (P&L hit)
        expense_cc_id, _ = _resolve_cc_id(expense_cc_code)
        lines.append({
            "account_type": "CC", "cc_id": expense_cc_id, "dr_cr": "Dr",
            "amount": amt, "cost_centre_code": expense_cc_code, ...
        })

        # Cr Stock-in-Hand CC (BS asset reduction)
        lines.append({
            "account_type": "CC", "cc_id": stock_cc_id, "dr_cr": "Cr",
            "amount": amt, "cost_centre_code": stock_cc_code, ...
        })

    header = {"posting_date": gin.gin_date, "voucher_no": gin.gin_no, ...}
    return header, lines
```

### 5.3 Backend — Ledger Service (`ledger_service.py`)

**No changes needed for BS/P&L/TB** — once the posting rules are correct, the
existing report queries automatically pick up the right balances because they
read from `accounting_ledger` / `accounting_ledger_lines`.

The Stock-in-Hand CCs (DRMC, DRMH etc.) will naturally show:
- BS: Dr (from GRN) - Cr (from GIN) = current stock value
- Ledger drilldown: GRN and GIN transactions with running balance

### 5.4 Backend — Configuration

Add a cutoff date constant (or make it configurable per project):

```python
# posting_rules.py or a config file
from datetime import date
STOCK_CUTOFF_DATE = date(2027, 4, 1)  # Start of new FY
```

### 5.5 Database — New CC Code

Insert the GRN Clearing CC:
```sql
INSERT INTO cc_code (cc_code, cc_name, group_id, sub_group_id, pl_linked, status)
VALUES ('GRNC', 'GRN Clearing (Goods Received Not Invoiced)',
        7,  -- Liabilities group
        (SELECT id FROM sub_group_master WHERE sub_group_code = 'CL_OE'),  -- Outstanding Expenses
        false, 'Active');
```

Or create a new sub-group `CL_GRNC` under Current Liabilities for better visibility.

### 5.6 Frontend Changes

**Minimal frontend changes needed** — the reports read from the same API.
Once posting rules are correct:

- BS will automatically show Stock-in-Hand values (non-zero)
- P&L will show consumption instead of purchases
- Trial Balance will show stock CCs with balances

**Optional enhancements**:
- Stock Reconciliation view: compare `stock_ledger` running values vs GL Stock-in-Hand balances
- GRN Clearing Reconciliation: show unmatched GRNs (GRN Clearing balance ≠ 0)

---

## 6. Phase 1 — Interim Solution (Before Cutoff)

While waiting for the cutoff date, surface stock values in BS immediately:

### 6.1 Inject Stock Ledger Values into BS

In `ledger_service.py` → `get_balance_sheet_report()`, after building the CC balance tree,
query the `stock_ledger` for closing stock values and **add them as informational rows**
under the Stock-in-Hand sub-group:

```python
# After cc_balances are computed
from app.models.stockLedger import StockLedger

stock_values = db.session.query(
    Item.cc_code_id,
    func.sum(StockLedger.running_value)  # latest per item
).join(Item, Item.item_code == StockLedger.item_code)
 .filter(StockLedger.project_code == project_code)
 .group_by(Item.cc_code_id)

# Inject into the Stock-in-Hand sub-group rows
```

This shows physical stock value in BS without changing any posting rules.
Mark these rows as `"_source": "stock_ledger"` so the frontend can distinguish them.

---

## 7. Summary of Changes

### Must-Do (Core)

| # | Change | File | Risk |
|---|--------|------|------|
| 1 | Create `GRNC` CC code | Database (SQL) | Low — additive |
| 2 | Add `STOCK_CUTOFF_DATE` config | `posting_rules.py` | Low |
| 3 | Rewrite `_post_purchase_bill()` with date check | `posting_rules.py` | Medium — test with old + new PBs |
| 4 | Reactivate `post_grn_accounting()` for new GRNs | `stock_posting_rules.py` | Medium |
| 5 | Fix `post_gin_accounting()` with real Dr Expense / Cr Stock | `stock_posting_rules.py` | Medium |
| 6 | Opening Balance JE on cutoff date | Manual or script | Medium — one-time |
| 7 | Handle transition: old GRN + new PB | `posting_rules.py` | High — needs careful logic |

### Nice-to-Have (Phase 1 interim)

| # | Change | File |
|---|--------|------|
| 8 | Inject stock_ledger values into BS report | `ledger_service.py` |
| 9 | Stock Reconciliation report (GL vs stock_ledger) | New service |
| 10 | GRN Clearing Reconciliation report | New service |

### Not Needed

- No migration or re-posting of historical data
- No changes to frontend report components (they read from same APIs)
- No changes to stock_ledger_service.py (WAC calculation unchanged)
- No changes to GRN/GIN approval flows (stock ledger posting unchanged)

---

## 8. Verification Checklist

After implementing, verify these scenarios:

### New FY (after cutoff)

- [ ] GRN → BS Stock-in-Hand increases, GRN Clearing increases
- [ ] Purchase Bill → GRN Clearing decreases, Vendor Payable increases, P&L NOT affected
- [ ] GIN → BS Stock-in-Hand decreases, P&L Expense increases
- [ ] GRN Clearing balance = 0 when all GRNs have matching PBs
- [ ] Stock-in-Hand in BS = `stock_ledger` running value (reconciliation)
- [ ] Trial Balance: Stock CCs have Dr balance = inventory value

### Old data (before cutoff)

- [ ] Old Purchase Bills still show expense in P&L (unchanged)
- [ ] Old GRNs have no GL entries (unchanged)
- [ ] Old GINs are no-ops in GL (unchanged)
- [ ] No double entries anywhere

### Transition

- [ ] GRN before cutoff + PB after cutoff → old PB rules used (Dr Expense)
- [ ] GRN before cutoff + GIN after cutoff → GIN correctly reduces opening stock in BS
- [ ] Opening Balance JE correctly reflects stock_ledger closing values

---

## 9. GIN `cost_head` Mapping

The GIN model has a `cost_head` field on each item line that specifies which expense CC
to debit when the material is consumed. This is different from the Stock-in-Hand CC:

```
Stock-in-Hand CC (from Item.cc_code_id):  DRMC, DRMH, POIM etc.  → BS Asset
Expense CC (from GinItem.cost_head):       site expense codes      → P&L Expense
```

If `cost_head` is not set on a GIN item, fall back to the item's Stock-in-Hand CC
(which is `pl_linked` and appears in both BS and P&L).

**Verify**: Check the GIN model for the `cost_head` field:
```python
# In GinItem model — confirm this field exists
cost_head = db.Column(db.String(50))  # CC code for the expense side
```

If it doesn't exist, the GIN expense CC needs to be determined differently
(perhaps from the GIN's category or a default mapping).

---

## 10. Timeline Recommendation

| Phase | When | What |
|-------|------|------|
| **Phase 0** | Now | Create this document, review with team |
| **Phase 1** | Next sprint | Inject stock_ledger values into BS (interim visibility) |
| **Phase 2** | Before FY start | Create GRNC CC, implement new posting rules with cutoff date |
| **Phase 3** | FY start date | Generate Opening Balance JE, switch to new rules |
| **Phase 4** | First month | Verify all scenarios, run Stock vs GL reconciliation |
