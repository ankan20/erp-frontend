# PRAX ERP — Accounting Fixes (December 2026)

What was wrong in the posting rules and reports, what changed, and why.
Everything below was checked against the live database (read-only) before
and after the change. Supersedes `ERP_ACCOUNTING_FLOW.md` (perpetual model,
revenue at claim).

---

## 1. What the live data showed

| Finding | Live figure | Effect on reports |
|---|---|---|
| 470 approved GRNs vs **1 GIN** | ₹1.55 Cr debited to Stock-in-Hand (STIH) | Perpetual model expensed material only on GIN → **P&L had almost no material cost**; BS showed ₹1.55 Cr "stock" that is mostly already used at site |
| Hire / Work-order bills (SRN) posted **Dr GRN Clearing** | ₹8.64 L | Service cost never reached P&L; sat on GRNC |
| Claim bills credited revenue only where the claim row had a CC — 441 of 446 rows had none | Revenue CCs credited ₹46 k of ₹1.44 Cr claimed | Claim value parked on UWIP; invoices then credited UWIP |
| UWIP / SAMD / SNBQ / SUSW / SFWN are **P&L-linked to Revenue** | UWIP net Cr ₹1.27 Cr | P&L "revenue" was really UWIP under "Uncertified Sale"; held amounts reduced revenue |
| Every CC (incl. expenses & sales) also sits in a BS group | — | BS listed expenses as negative "Sundry Creditors" and sales as negative "Trade Receivables" |
| Sale invoice round-off sign reversed | 2 invoices never posted | Missing receivables / GST |
| Auto round-off line saved without CC id | — | Line invisible to TB / P&L / BS |
| PO-based GIN valued at master item id, GRN stocks under order item id | GIN value ₹0 | Consumption never costed |
| Custom P&L template codes (IR*, IO*, CR*, CRIN) no longer exist in COA | 40 of 51 rows dead | Sales "Actual" always blank; most overheads blank |
| Balance Sheet applied `from_date` | — | Dropped every balance before the period |
| Trial Balance footer = turnover, rows = closing | — | Footer never matched the columns |
| 2 Purchase Bills + some GRNs dated year **0026** | PB 226, 227 | Fall outside every period filter |
| No financial years defined | 0 rows | FY not stamped on postings; periods cannot be locked |
| `DRLC Service Work Charges` not P&L-linked | — | Service work charged there never reaches P&L |

---

## 2. Posting rules now

Debit / credit per document. "CC" = cost-code account.

### Purchase cycle

| Document | Posting | P&L? |
|---|---|---|
| **GRN** (Purchases_Order / Without PO) | Dr item material CC (DRMC, DRFD, DRMH, DRMS, DRUS…; fixed-asset item CCs → capitalised) / Cr **GRNC** at order rate × received qty | **Yes — cost to the project on receipt** |
| GRN (Site transfer / Customer supply / Returnable / Loan return) | none (stock ledger only) — no purchase cost, no vendor bill | No |
| **Purchase Bill — material** | Dr GRNC (exact GRN value billed: BRB billing qty × order rate) ± price variance on the bill's CCs + Dr GST input / Cr Vendor | Variance only |
| Purchase Bill — material, no posted GRN traced | Dr bill row CCs + GST / Cr Vendor | Yes |
| **Purchase Bill — service** (Work / Hire / Job Contract) | Dr bill row CCs (DRMR, DRLC, DRLS…) + GST / Cr Vendor | **Yes** |
| Purchase Bill — Proforma | none (not a tax invoice; payment against it = advance) | No |
| GIN Project consumption | none (stock ledger only — cost already booked at receipt) | No |
| GIN Return to vendor — qty **not yet billed** (received − billed − earlier returns) | Dr GRNC / Cr item cost CC at the order rate — the receipt's accrual is reversed | Yes (reduces) |
| GIN Return to vendor — qty **already billed** | none — the vendor's **Debit Note** (Dr Vendor / Cr cost + GST reversal) reduces it, so never twice | via the Debit Note |
| GIN Chargeable to vendor (material given to a subcontractor) | none — recovered by Debit Note / bill deduction | via the Debit Note |
| GIN Site transfer — **sending** project | Dr **ITRC** / Cr item cost CC at the issued stock value | Sending project cost ↓ |
| GRN Site transfer — **receiving** project | Dr item cost CC / Cr **ITRC** at the same transfer value (issued value ÷ qty of the order item, else order rate) | Receiving project cost ↑; ITRC nets to 0 (balance = in transit) |
| Bill Payment | Dr Vendor / Cr Bank (discount → DSCR, round-off ROFE/ROFI) | No |
| Advance Payment | Dr CAAV / Cr Bank | No |
| Advance Adjustment | Dr Vendor / Cr CAAV | No |
| Debit Note | Dr Vendor / Cr chosen CC + GST input | Per CC |

**Why cost on receipt** — this is a construction ERP: material is delivered to a
project site to be used there, and sites do not record every issue (1 GIN for 470
GRNs). Charging the project when material arrives gives a true project cost;
GRNC holds the provision for goods received but not yet billed, and the bill
clears it — so expense is never missed and never doubled.
Material still at site is brought back as **Closing Stock** by the reports
(valued from the stock ledger — see §2b); nothing is posted. The perpetual model is still available
(`perpetual_inventory_config.MATERIAL_COSTING = "on_issue"`) for stores that
record every issue on a GIN.

**Example — ₹10 L bought, ₹5 L used:** GRN Dr DRMC 10 L / Cr GRNC 10 L → PB
Dr GRNC 10 L / Cr Vendor; GIN issues 5 L → stock ledger 5 L on hand.
P&L: DRMC 10 L − Closing Stock 5 L = 5 L consumed; BS: Closing Stock 5 L,
GRNC 0, Vendor 10 L (+GST).

**Services** are expensed by the bill. Services received but not yet billed are
listed (memo) on *Accounting Health → Purchase pipeline → services_unbilled*;
no extra account is needed. If SRN-time accrual is wanted later it needs one
system account (see §6).

### Sales cycle — revenue at CERTIFICATION (policy `certified_bill`)

| Document | Posting | Revenue? |
|---|---|---|
| Sale Order | none | No — contract value |
| Claim Bill | none | No — a claim is not accepted work |
| **Certified Bill** | Dr **UWIP** (unbilled revenue, asset) / Cr revenue CC (row CC, else the sale order rows' revenue CC) — certified value excl. GST | **Yes** |
| **Uncertified Statement** | Dr **UHLD** (uncertified work held, asset) / Cr **SAMD / SNBQ / SUSW / SFWN** — each hold on its own CC (P&L: Revenue › Uncertified Sale), qty × rate per field; over-billing / calculation mistake posts nothing | **Yes** (uncertified sale) |
| **Claim Bill made from a statement's holds** | Dr hold CC / Cr UHLD (release) | Uncertified Sale goes down; revenue again when the client certifies it |
| **Sale Invoice** | Dr Customer / Cr **UWIP** (rows from a certified bill) or Cr revenue CC (rows with no certified bill) + Cr GST output; discount DSCA; round-off ROFI/ROFE | No — converts unbilled to receivable |
| Sale Invoice — Proforma | none | No |
| Receipt (SRB) | Dr Bank / Cr Customer | No — settlement |
| Credit Note | Dr revenue CC + GST output / Cr Customer | Reduces |

- **UWIP = certified but not yet invoiced. UHLD = uncertified holds not yet claimed again.** Both under Asset → Unbilled Revenue / WIP.
- **SAMD / SNBQ / SUSW / SFWN = uncertified sale held on approved statements**, each shown in P&L under Revenue › Uncertified Sale.
- A statement is made for a **claim bill** (all its approved certified bills are taken off),
  only once the claim has an **approved certified bill**: before that there is no gap to explain.
  A claim line can be in **one active uncertified statement only**
  (enforced on save): a second statement would count its holds twice. To change
  holds, reback the statement and edit it.
- **Held work comes back on a new claim** (statement page → Claim Held Work, since
  31-12-2026): enter the qty per hold → a DRAFT claim bill with that qty → approve →
  certified bill → invoice. A draft / pending claim only reserves the qty; its approval
  takes it off the hold; reject / delete puts it back. A statement whose held work is
  on a live bill cannot be edited, sent back or deleted. Rows are kept in
  `uncertified_hold_release` (`uncertain_allocation/held_work.py`).
- What a submitted / approved statement explains can **not** be certified on the old
  claim any more, and held work claimed again counts once in every "claimed" total.
- Accounting Health checks: UWIP = certified − invoiced + holds; holds = statements;
  revenue = certified value per project; UWIP not P&L-linked; holds are P&L income.

### Sales quantity rules (Sale Order → Claim → Certified → Uncertified)

| Rule | Where | Why |
|---|---|---|
| Claims are **not** limited by sale-order qty (screen shows the excess) | Claim bill | Executed quantities often exceed BOQ; the client decides at certification |
| **Certified + held on a statement ≤ claim**, per claim row, across ALL certified bills of the claim (drafts / pending count; rejected / cancelled don't) | Certified bill create / edit / submit | Otherwise claim − certified goes negative on the Uncertified Statement |
| A claim cannot be edited below what is already certified on it | Claim bill edit | Same |
| Certified form defaults each row to **what is left on the claim**, flags rows above it and blocks the save | Certified bill screen | Previously defaulted to the full claim and only tinted it orange |
| Uncertified Statement difference = **claim − TOTAL certified on the claim** (all approved certified bills; bills raised from holds excluded) | Statement | A claim certified in two bills showed a false difference on each |
| A certified bill waiting for approval counts when the statement is submitted / approved | Statement submit | Approved later, its qty would be held and certified |
| One active statement per **claim line** | Statement save | Two statements on bills of the same claim would explain it twice |
| Accounting Health → "No claim line certified beyond its claimed qty" | Health | Lists old over-certified lines to correct |

### Other

Petty cash docket Dr expense / Cr DCLR → Bulk docket JE Dr DCLR / Cr staff →
payment Dr staff / Cr Bank. Journal / Contra unchanged. Every voucher must
balance; differences up to ₹1 become ROFE/ROFI (now with the CC id).

---

## 2b. Closing stock (material at site)

GRN charges material to cost when it arrives, so stock still at site is in no
ledger account. Every report values it from the **stock ledger** (GRN in − GIN
out, weighted average) and counts it — standard periodic inventory:

| Report | Treatment |
|---|---|
| Central P&L | Group **Changes in Inventory (Stock)**: + Opening Stock (day before From date) − Closing Stock (To date). Click a row → item-wise list |
| Central Balance Sheet | Shown on **STIH — Stock in Hand** (current assets); click it → item / location-wise list. The same amount is in the Profit & Loss A/c (b/f and current split) — balances. Nothing is posted to STIH; its ledger stays 0 |
| report/balance-sheet | STIH line under Closing stock / WIP (CACS) + Reserves & surplus |
| report/pnl | **Actual** for material rows = received + opening − closing (consumed); **Stock** column = closing stock |
| Accounting Health | Closing stock item list; warns if STIH ≠ 0 |

Only items whose cost CC is a P&L CC are counted (an item charged to a Balance
Sheet / fixed-asset CC is already an asset). Trial Balance is unchanged — it
lists postings only. Code: `accounting/closing_stock.py`.

**GRN Clearing (GRNC)** = goods received, bill not yet booked (a liability).
GRN Cr GRNC, the Purchase Bill Dr GRNC, a return before billing Dr GRNC — so it
equals unbilled receipts and never holds stock.

## 2a. Double-count guards

| Pair that records one event | Guard |
|---|---|
| GRN cost + its Purchase Bill | Bill clears GRNC by the billed GRN value; a GRN counts as accrued if it is posted **or** an approved purchase receipt, so posting order cannot matter. Historical Posting also posts GRN/GIN before bills. *Found live: the first re-post had GRN after bills → 282 bills double-counted (≈ ₹1.23 Cr). Re-post again after this fix.* |
| GIN return to vendor + Debit Note | GIN posts nothing; Debit Note posts |
| Claim / Certified / Uncertified + Sale Invoice | Only the invoice posts |
| Petty-cash docket + Bulk Docket JE | Docket books expense; the bulk-docket journal clears DCLR only. A Bulk Docket can be journalised **once** (create blocks a second journal). Accounting Health reconciles DCLR = approved dockets − dockets reimbursed through journalised Bulk Dockets (live: ₹5,59,678 = ₹5,59,678). Reimburse dockets only this way — a normal journal for the same expense books it twice. |
| Advance payment + Advance adjustment | Payment → CAAV; adjustment moves CAAV to the vendor |
| Same document posted twice | One active posting per document (unique index) |

*Accounting Health → "No material cost counted twice"* lists any bill that still has both.

## 3. Reports now

| Report | Change |
|---|---|
| **P&L** (accounting) | Unchanged logic (pl_linked CC → its P&L group). Correct once the ledger is re-posted. |
| **Balance Sheet** | Cumulative to the as-of date. Lists only real (non P&L-linked) accounts + vendors + banks. P&L accounts enter **once** as *Equity → Profit & Loss A/c* (brought forward + current period), **counted** in the total → Assets = Liabilities + Equity by construction. |
| **Trial Balance** | Rows are closing balances (opening + period); new opening / period columns in the API; footer = sum of the closing columns. |
| **Balance Sheet (main report, `/report/balance-sheet`)** | Its backend had been switched (27 Nov) to the central-ledger function, which returns a different structure, so the approved-format page had no values and ignored its filters. Rebuilt `finance/balance_sheet/service.py`: same approved layout, filled from the central ledger; real CCs placed by their BS sub-group, vendors/customers by sign, bank/cash (overdrawn → borrowings), GST netted, P&L once as Reserves & Surplus. Cumulative to *To date*. Verified on live data: difference 0. |
| **Custom P&L (PL format)** | Format rows mapped to real COA codes (IR*→PO*, IO*→EO*, CR*→OF*/EO*); new rows *A.7 Other Income* / *B.2.4 Other Expenses* catch unmapped accounts so the total ties to the accounting P&L. Actual = **net** ledger (returns/credit notes reduce). Sale actual = invoiced revenue only; Work Done (sale) = certified / held / uncertified pipeline memo. Stock = material not yet issued per stock ledger (memo). DRCW no longer double-counts its siblings. |
| **GST Summary / drill-down** | Classified by the GST account (input / output CC) and netted, instead of by the Dr/Cr side: debit-note / credit-note reversals now reduce their own side, and GST posted through journals is included. |
| Ledgers (General, Vendor, Customer, Bank, CC), Day Book, Voucher Register, Outstanding Payables / Receivables, Group Ledger, Project Summary | Checked — logic already correct; their figures become correct with the re-posted ledger. |
| **Balance Sheet → reconcile** | The Profit & Loss A/c rows (brought forward / current period) now open a drill-down of every income / expense posting behind them (was: crash `invalid literal for int() … 'pl_cur'`). |
| **P&L → Budget vs Actual** (new view, Central Accounting P&L) | Per account, each from its own module: **Budget** (income: approved sale orders excl. GST per order-row revenue CC; expense: latest approved budget per sale order — direct CC lines + project/employee overheads — or its latest draft, flagged, when none is approved; whole contract, not date-filtered) · **Work Done** (income: certified bills; expense: cost incurred incl. services received on SRN not yet billed) · **Billed** (sale invoices; vendor bills + dockets/journals/PV/debit notes) · **Stock** (material not yet issued, memo) · **Actual** (ledger) · **Variance** and **% of budget**. Old `/report/pnl` untouched. Fixes vs the old sheet: sale order excl. GST (old used incl. GST), draft/approved budget handling (old showed nothing — no budget is approved), budgets not filtered by date, Work Done/Billed defined per module instead of = actual. Backend `accounting/pl_analysis_service.py`, `GET …/profit-loss?analysis=1`. |
| **Accounting Health** (new) | *Central Accounting → Accounting Health*. Read-only checks: ledger balance, header vs lines, CC lines without CC, implausible dates, FY defined, unposted approved documents, postings of un-approved documents, GRNC vs unbilled GRNs (with list), DCLR, UWIP/hold leftovers, STIH vs stock ledger, required system accounts, costs on non-P&L accounts, BS accounts flagged as P&L, sale rows on non-income accounts, revenue vs invoiced per project, sales & purchase pipelines. |

---

## 4. Files changed

Backend (`erp_backend`)
- `accounting/posting_rules.py` — purchase bill (service vs material, GRN tracing, variance, proforma), sale bill (revenue at invoice, legacy UWIP guard, round-off sign, proforma), claim / uncertified statement no-op.
- `accounting/stock_posting_rules.py` — GRN cost on receipt, category normalisation, non-purchase GRNs post nothing; GIN follows the costing model, consistent stock key, GL value = stock-ledger value.
- `accounting/perpetual_inventory_config.py` — `MATERIAL_COSTING`, `normalise_category`.
- `accounting/revenue_policy.py` (new) — revenue recognition event.
- `accounting/posting_engine.py` — auto round-off line keeps its CC id.
- `accounting/stock_ledger_service.py` — `stock_ledger_key`, `stock_ledger_item_code`.
- `accounting/ledger_service.py` — Balance Sheet, Trial Balance.
- `accounting/historical_posting.py` — claim / US / certified count as "no GL by policy".
- `accounting/audit_service.py` (new) + route `GET /finance/accounting/posting-audit`.
- `finance/profit_loss/service.py` — COA-mapped custom P&L.
- `finance/balance_sheet/service.py` — main Balance Sheet rebuilt on the central ledger (approved layout).
- `resources/gin/service.py` — PO-based GIN reads the right stock position.
- `tests/test_accounting_posting.py` (new) — 23 scenario tests.

Frontend (`erp-frontend`)
- `report/accounting/health-check/page.jsx` (new), sidebar / route-meta / api config / accounting index.
- `report/accounting/balance-sheet/page.jsx` — shows the counted P&L A/c when there is no Equity sub-group.
- `config/profitLoss.config.js` — Other Income / Other Expenses rows.

No schema change, no migration, no data written.

---

## 5. What you need to do

### 5.1 Master data (CC master screen) — before re-posting

| CC | Change | Why |
|---|---|---|
| **DRLC** Service Work Charges | Tick *P&L linked*, P&L group **Direct Expenses → Service Expenses** | Service work cost must reach P&L |
| **UWIP** Unbilled Revenue – WIP | **Turn OFF "Also in Profit & Loss"**; keep BS group Asset → Current Assets → Unbilled Revenue / Work-in-Progress | It is the unbilled-revenue asset; linked to P&L it would cancel the revenue booked against it |
| **UHLD** Uncertified Work Held (create) | Ledger Group · Category *Uncertified Sale* · BS Asset → Current Assets : CA → Unbilled Revenue / Work-in-Progress : CA_URWI · **P&L OFF** · system-only | Asset side of the uncertified-statement holds |
| **ITRC** Inter-project Transfer Clearing (create) | Ledger Group · Category any BS category · BS **Liabilities → Current Liabilities** · **P&L OFF** · system-only | Carries site-transfer value between the sending GIN and the receiving GRN (0 when received) |
| SAMD, SNBQ, SUSW, SFWN | **No change** — keep P&L ON (Revenue › Direct Income › Uncertified Sale) | They are the uncertified-sale revenue, each shown on its own line |
| CRIT Income Tax Paid | **No change** | Income tax is a P&L item in the approved format. If customer TDS is to be tracked as recoverable, use a separate asset CC for it |
| STIH Stock-in-Hand | **No change — keep it system-only** | Only the system posts to it (see §5.4) |
| TEST "XYZ" | Deactivate | Test item / account with live GRN lines |
| CASD (create, only if journals will use type *Customer*) | 4-letter code **CASD**, name *Sundry Debtors (Journal)*, BS group **Asset**, sub-group *Trade Receivables*, P&L linked **No**, system **Yes** | Journal "Customer" lines post there |

### 5.2 Data fixes (in the documents, then re-post)
- Purchase Bills **226, 227** and GRNs dated year **0026** → correct the year.
- Create the **financial years** (e.g. FY 2025-26, 2026-27).

### 5.3 Re-post
1. Take a DB backup.
2. Delete the document postings, **keeping opening balances** (they are entered
   directly, not created from documents; the stock ledger stays):
   ```sql
   BEGIN;
   DELETE FROM accounting_ledger_lines
    WHERE posting_id IN (SELECT id FROM accounting_ledger WHERE source_type <> 'opening_balance');
   DELETE FROM accounting_ledger WHERE source_type <> 'opening_balance';
   COMMIT;
   ```
3. *Central Accounting → Historical Posting* → Dry run → Post.
4. Open *Accounting Health*: all integrity checks green; GRNC = unbilled GRNs; revenue = invoiced per project.

### 5.4 Closing stock
Automatic — see §2b. Keep GINs up to date (consumption, returns, transfers):
the closing stock is only as right as the stock ledger. STIH stays 0.

---

## 6. Optional — service accrual at SRN

Only if management wants services received but not billed in P&L before the
bill arrives. Needs one system account (create, then ask for the rule switch):

| Code | Name | BS group / sub-group | P&L linked | System |
|---|---|---|---|---|
| **SRNC** | SRN Clearing (services received, not billed) | Liabilities → Current Liabilities | No | Yes |

Rule then: SRN Dr service CC / Cr SRNC; Purchase Bill Dr SRNC / Cr Vendor.

---

## 7. Known limits (not changed)

- Approval screens still swallow posting errors (the document is approved,
  the ledger entry is missing) — *Accounting Health → unposted* lists them.
- Site-transfer GIN/GRN move quantity only; project-wise cost does not move
  between projects.
- A note credits/debits the real CC on its line (the invoice's CC by default); the DN/CN code is only the reason.
- GRNs without a PO carry no rate (no value until billed).
- The stock ledger keys PO stock by order-item id and non-PO stock by item id
  (historic design); the GIN rules now read both correctly.

---

## 8. Notes and journals on an invoice (2027-01-01)

`open = invoice total - paid/received - advance adjusted - notes - journals`.
Every document that is not Rejected or Cancelled counts, drafts too, so the same
amount cannot be used twice. The invoice row is locked while it is checked.

| Document | Made on | Posting |
|---|---|---|
| Debit note | one approved purchase invoice (mandatory) | Dr vendor / Cr CC / Cr input GST |
| Credit note | one approved sale invoice (mandatory) | Dr CC / Dr output GST / Cr client |
| Journal, sale invoice | optional link | Dr TDSC, RTND, ARTH, AHFR, ADFR / Cr client |
| Journal, purchase invoice | optional link | Dr vendor / Cr TDSP, STDP, PHFR, PMBP |
| Hold given back | same invoice | the opposite entry, up to what is held on that CC; counts once approved |

- Note GST type and limit follow the invoice. A note cannot be dated before it.
- A client line is allowed in a journal only together with his own sale invoice.
- Bulk Docket journals never take an invoice and work as before.
- Journal bulk upload has an optional Invoice No column with the same rules. Vouchers of one file share what
  remains on an invoice; all good vouchers are saved together.
- "Journal Adjust" on a Group, Sub Group or CC code decides which CCs a journal on
  an invoice can use; any other CC is refused. The CC's own choice wins, then the nearest Sub Group, then the Group.
  It is stored on the record, so renaming a group does not break it.
- Backend: `app/modules/finance/invoices/`, `app/modules/master/journal_adjust.py`,
  migration `a7c3e9f1b5d2`.
- The reason of a note decides its account and GST (`invoices/reasons.py`): a correction goes only to the invoice's own CC;
  a recovery may also go to another P&L CC; a penalty / LD has no GST; GST % is the invoice's rate or 0.
- Not note reasons, commented out there: statutory deduction (TDSP, STDP), retention (PHFR / RTND), penalty / LD and
  subcontractor recovery by the client (ADFR), payment made for somebody (ARTH, PMBP or the party), advance, mobilization and excess payment (Advance Adjustment / Sale Receipt Billing), GST-only
  correction (full credit note + right invoice).
- Saved master lists carry the migration set in their cache key, so a migration that changes a CC shows at once.

---

## 9. Invoice report (2027-01-02)

Report tab on Sale and Purchases (`/finance/invoices/track`, `/finance/invoices/reconcile`, `app/modules/finance/invoices/track.py`);
the phone app reads the same answers.

- `invoice total = paid + adjusted (advance, notes, journals) + waiting approval + remaining`, and the documents listed
  under an invoice add up to those figures (tested).
- Approved tax invoices only; money on a proforma is shown on its tax invoice.
- Months and weeks (Monday to Sunday) go by the invoice date; for a purchase that is the vendor's bill date.
- Reconcile: per party, remaining + waiting approval against the ledger balance, with the documents that differ.
- The Purchases list now gets its Paid and Balance from the same rule (they were never filled before).
- Migration `d5b2f7c9e1a4` adds indexes only.

