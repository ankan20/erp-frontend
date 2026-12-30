# Accounting Investigation Report (Construction ERP)

**Date:** 30 Dec 2026  **Type:** investigation, then fixes in code the same day.
**Status:** the backend (`erp_backend`, commit `76c1b18`) and the phone app are pushed to master. A push to backend master deploys to the live server by itself. The web app changes (`erp-frontend`) are **not committed or pushed yet**. Old entries in the database were not changed. Section 0 says what is fixed; the sections after it describe the system **before** the fixes.
**For:** future reference: posting rules, CC codes, flaws, hardcoded codes, fix order.

How each finding was checked:

| Mark | Meaning |
|---|---|
| **LIVE** | Seen in your running system (viewed only) on 30 Dec 2026 |
| **TEST** | Reproduced with the real backend code on a throwaway in-memory database |
| **CODE** | Traced in code, not run |
| **SUSPECTED** | Looks wrong, not proven |

Backend paths below start from `erp_backend/app/modules/`, frontend paths from `erp-frontend/src/`.

---

## 0. What was fixed (30 Dec 2026)

### 0.1 Result

| | Findings |
|---|---|
| **Fixed** | A3, A4, A5, A6, A7, A10, A11, A12, B1–B4, B6–B10, C1–C15, D1, D2, D3, D6, D9, and the database id 81 (section 7) |
| **Partly fixed** | B5 (advance is now shown beside the vendor ledger, posting unchanged), A13 (received stock now takes the sender's value; sending from store stock is still open), D4 (finance, GRN and GIN dates use India time; other modules do not yet) |
| **Left as it is, your decision** | A2 (a receipt posts to the bank only after its receipt billing is approved; decided 30 Dec 2026), A15 (service cost at the bill), CC master data and test codes, PC0001 documents |
| **Waiting for your yes** | A1, A8, A9, A13, A14, A16, D5, section 7.4 (see 0.6) |

No table or column was added, so there is no migration to run.

### 0.2 Journal

| Before | Now |
|---|---|
| Client option existed; such a journal was approved but never posted | Client option removed from the form, bulk upload, template and server. Old entries that used it can still be opened |
| One credit line only, vendor only | Several credit lines, each a vendor or a CC code. With one line the amount still fills itself. A difference is shown in red and cannot be saved |
| A line without an account, or with both a CC and a vendor, was accepted | Refused with the line number |
| Single entry was approved, never booked, and its payment gave the vendor a false debit | Single entry is booked when it is paid: Dr expense / Cr bank. The form says so |
| Payment asked for the total debit of the journal | Asks for that vendor's own credit (99,000, not 1,00,000 when 1,000 is TDS) |

### 0.3 Posting rules and calculations

| Finding | Now |
|---|---|
| A4 Approved but not posted | If the entry cannot be posted, the approval is refused and the reason is shown. Applies to GRN, GIN, purchase bill, sale bill, certified bill, uncertified statement, payments, receipts, notes, contra, journal and payment voucher |
| A5 Asset on a bill | Asset lines are in the bill rows with their own account. A bill must equal its approved BRR billing (₹1 tolerance) |
| New: GST of a bill with **two or more CCs** | The form took the GST of the first CC only. It now gets the GST of the whole bill |
| New: GST of mixed rates | The rate has 2 decimals, so GST came out a little wrong. Bills keep the exact amount; debit and credit notes add up the GST of each row |
| New: invoice above the certified value | Basic invoiced on a certified bill cannot be more than the basic certified |
| A7 Proforma | No longer uses up the BRR or certified bill. Money paid or received on it counts on the later tax bill or invoice |
| B1, B2, B3 Payments | Each bill counts only its own rows, cancelled payments free the bill, debit notes made on the bill's BRR lower it, paying too much is refused. Payment requests also deduct debit notes |
| B4, B6, B7 Receipts | Credit notes lower the invoice. A receipt cannot be used for more than was received. Its bank or a lower amount cannot be set while it is matched to invoices |
| B8 Invoice number | Next number after the highest one, so a deleted draft never causes a duplicate |
| A3 Opening balance | Any number of accounts can be entered. Refused until CC code **OBE** exists. One opening per account and project, because it carries forward |
| D1 Year lock | Lock button on the Financial Year page. A locked year takes no posting |
| D2, D3 Dates | Dates before 2015 or more than a year ahead are refused. Contra and receipt dates can be chosen |
| D6 Bulk Docket | A rejected Bulk Docket or a cancelled docket journal frees its dockets. The amount must equal the docket |
| D9, section 7 | CC status is saved by the server. The 17 codes the system posts with cannot be renamed, made inactive or deleted. The sale revenue list finds "Trade Receivables" by name |
| GST account cache | Removed: a change in CC master works at once |

### 0.4 Stock

| Finding | Now |
|---|---|
| A10 | Cancelling an approved GIN puts the stock and assets back |
| A11 | Borrowed (returnable) material is received at zero value and leaves at zero value |
| A12 | Stock is checked at the chosen store location when saving and again when approving. The message says where the stock is |
| New | A receipt whose material was already issued cannot be cancelled; stock would go below zero |
| New | A backdated issue is no longer valued at zero, and the last issue leaves no rupees on zero quantity |
| Merged | Batch tracking (added by the other developer on 30 Dec 2026): an issue is valued at the rate of the batches it takes, oldest first. The checks above work together with it |
| C2, C3 | Stock list has an "As on" date. Item detail counts every issue and shows opening stock and a running balance that is right on every page |

### 0.5 Reports

| Finding | Now |
|---|---|
| C1 | Vendor ledger starts with the opening balance |
| B5 | It also shows "Advance not adjusted" |
| B10 | Outstanding lists total the same as the Balance Sheet; advances are marked in a Note column |
| C4, C11 | Income and expense start each year at 0 in the Trial Balance, with one "brought forward" row. Correct group and head names |
| C5 | PDF and Excel print every level, plus debtors, creditors and banks |
| C6, C7, C8 | Petty cash and contra directions corrected; opening balance, cash payments and receipts included; cancelled dockets are not pending |
| C9, C10 | No bank or CC is left out of the Group Ledger or main Balance Sheet |
| C12 | Closing stock is shown in brackets in the P&L |
| C13 | Order value is without GST; order and budget do not vanish with a From date; proforma is not "Booked" |
| C14 | My Ledger shows money into and out of bank and cash, so the balance means something. The voucher value has its own column |
| C15 | Health text corrected; new check for stock below zero |

### 0.6 Waiting for your decision

These change how the accounts work, so they were not touched.

| | Question | Why it matters |
|---|---|---|
| A1 | How should closing stock be counted: monthly physical count, or every use entered as a GIN? | Biggest effect on profit (₹1.55 crore live) |
| A8 | Should a docket paid from company cash reduce that cash account in the accounts? | Site cash is wrong until then |
| A9 | TDS, retention and payment deductions: which accounts? | Vendor and client balances |
| A13 | Allow a site transfer from normal store stock? | Transfers cannot be sent today |
| A14, A16 | Post salary, transport bills and depreciation? | Cost is missing |
| D5 | Check report permission on the server too? | Any logged-in user can read reports through the API |
| 7.4 | Build the "System accounts" table? | Needs a new table |

### 0.7 Old entries that will not correct themselves

The fixes work for new documents. Entries already saved stay as they are. Check these:

1. **Approved but not posted:** open Central Accounting → Historical Posting, which lists them. PC0001 can be ignored.
2. **Bills with an asset line** approved earlier: GRN Clearing keeps the asset value and DRMC may be too low. Send back and approve again.
3. **Bills with more than one CC:** compare their GST with the vendor's invoice, because the second CC's GST may be missing.
4. **Returnable GRNs** approved earlier still have a value in stock.
5. **Items below zero at a location:** the new row in Accounting Health lists them. On 30 Dec 2026: 9 lines, all in test project PC0001.
6. **GINs cancelled earlier:** their stock was not put back. Compare Stock Ledger with the store.
7. **GRN 720022, purchase bills 226 and 227:** the year is 0026. Correct the date.

None of these were counted on live data. They need a read-only query first.

### 0.8 Before you use it

1. Push the **web app** soon: the new forms, year lock button and stock screens are only there. The old web app keeps working with the new backend, but its journal form still shows the client option, which the server now refuses.
2. Opening balances are left for later (decided 30 Dec 2026). When you start: create CC code **OBE** once (Equity group, "Also in Profit & Loss" off), then enter the old balances. The same note is in `opening_balance_service.py`.
3. Create the financial year. Lock an old year only after its corrections are done.
4. Approvals that were silently failing will now show an error. That is intended: fix what it names, then approve.

### 0.9 How it was checked

- 40 new tests in `erp_backend/tests/test_accounting_fixes.py` (this folder is ignored by git, so it stays on this computer). All pass.
- All older test files were run. Six tests fail in org chart, performance and uploads; the same six fail on the code without these changes.
- The web app builds. Journal, contra and P&L were opened in the running app, view only; nothing was saved.
- After the deploy, these were opened on live data, view only: Trial Balance (equal), Balance Sheet (equal), Group Ledger (equal, 3,87,32,435.09 each side for SIRO), Outstanding Payables, My Ledger, Accounting Health and the stock report.
- That check found one more flaw, now fixed: vendors with the debtor flag empty replaced the creditor total in Group Ledger and Project Summary (₹2,20,333 missing for SIRO).
- **Not checked:** saving or approving documents on the live system.

### 0.10 Phone app

The app only views data, so most corrections come from the server. Changed and pushed to `erp_mobile` master: opening balance and Dr/Cr in ledgers, voucher amount in My Ledger, advance notes in the outstanding lists, all item movements with stock left (it showed only the first 10), and the General Ledger of a bank account, which asked for a wrong account type. It works with the old and the new backend. 137 app tests pass; it was not opened on a phone.

### 0.11 Where the main changes are

| Topic | File (`erp_backend/app/modules/`) |
|---|---|
| Payable per bill or journal | `finance/bill_payment/open_amounts.py` (new) |
| Due per invoice, receipt limits | `finance/sale_receipt_billing/open_amounts.py` (new) |
| GST amounts | `finance/gst_amounts.py` (new) |
| CC rows of a bill | `billing/cc_summary.py` (new) |
| Approval stops when posting fails | `finance/accounting/posting_engine.py` → `post_or_error` |
| Stock rules | `finance/accounting/stock_posting_rules.py`, `stock_ledger_service.py` |
| Ledgers and Trial Balance | `finance/accounting/ledger_service.py` |
| Dates | `app/utils/date_utils.py` → `parse_entry_date`, `today_ist` |

---

## 1. Short verdict (before the fixes)

The ledger engine is sound: every posted entry balances. The live trial balance ties at ₹3,51,36,520.27 on both sides, the Balance Sheet difference is 0, and P&L profit equals the Balance Sheet profit.

**But the figures cannot be used as company accounts yet**, for five reasons:

1. **Profit is overstated.** The live P&L shows a profit of ₹1,20,49,416.53 because ₹1,55,14,586.39 of material is still treated as "lying at site". That is almost everything ever received (₹1,55,25,552). Without that stock line the result is a **loss of ₹34,65,169.86**. The truth is in between and depends on real site stock.
2. **Bank and cash are not real balances.** There are no opening balances, and the opening balance screen can hold only one entry. Money received is not in the books until it is matched to an invoice. Live site cash is **minus ₹41,680**, which is impossible.
3. **Some approved documents are not in the accounts.** 15 are missing live today. The screen says "Approved" and nobody is told.
4. **Whole areas never reach accounts:** TDS, retention, payment deductions, salary, transport (logistics) bills, unbilled services, depreciation, loans and capital.
5. **Some documents post wrongly or not at all:** bills that contain an asset, journals to a client, single-entry journals, and bills or invoices raised after a proforma.

**About SRN:** yes, SRN is out of accounts and out of stock today. That is acceptable for stock, because a service is not stock. For profit it means service cost appears only when the vendor's bill is approved (finding A15).

### Live snapshot (all projects, no date filter)

| Item | ₹ | Remark |
|---|---:|---|
| Revenue | 1,46,89,452.35 | Certified + uncertified |
| Material expenses booked at GRN / docket | 1,55,03,823.39 | |
| Less closing stock | (1,55,14,586.39) | see A1 |
| Net profit shown | 1,20,49,416.53 | |
| Sundry creditors (55) | 1,61,46,615.75 | |
| Sundry debtors (3) | 1,18,74,581.97 | |
| GRN Clearing (received, not billed) | 14,33,381.27 | health check gap 2,200 |
| Docket Clearing (not reimbursed) | 5,59,678.00 | matches the dockets |
| Site cash CASH-SIRO | (41,680.00) | impossible balance |
| "Test Cash account" + test SBI account | 6,07,613.00 | test data inside live books |
| Capital, loans, opening balances, financial years | none | |

---

## 2. Flaws, ordered by how wrong they make the figures

### A. Makes profit, assets or liabilities wrong

#### A1. Used material still counts as stock, so profit is too high (LIVE + CODE)
- **Where:** `finance/accounting/closing_stock.py:59,89`; used by `ledger_service.py` (P&L, Balance Sheet), `finance/balance_sheet/service.py`, `finance/profit_loss/service.py`.
- **Now:** a GRN charges material to cost. The reports then take back everything not issued on a GIN as "closing stock". Sites almost never enter consumption GINs.
- **Example:** cement ₹10,00,000 received, all used, no GIN. The P&L shows cost 10,00,000 − stock 10,00,000 = **0**. The correct cost is 10,00,000.
- **Why wrong:** closing stock must be what is physically there. The formula is right; the stock behind it is not.
- **Fix:** choose one: (a) monthly physical stock count, and reports use the finalised count; (b) make consumption GINs compulsory; (c) treat material as used on receipt unless a count says otherwise. Best for a construction site: **(a) with (c) as the default**. A closing stock screen with "Finalize" already exists (`resources/stock/service.py:656`), but **no report reads it**.

#### A2. Money received is not in the books until matched to an invoice (TEST)
- **Where:** `finance/sale_receipt/service.py:85`; posting happens only in `posting_rules.py:817`.
- **Now:** saving a Receipt marks the bank statement line as reconciled and adds the money to Fund Heads, but posts nothing. Only the later "Receipt Billing" against an invoice posts.
- **Example:** client pays ₹98,000. Bank statement: +98,000. Fund head: +98,000. Bank ledger: **0** until allocation.
- **Also:** there is **no document at all** for a loan received, owner's capital, bank interest, a refund or an unmatched client advance. A journal cannot hold a bank line.
- **Fix:** post the receipt itself (Dr Bank / Cr Client, or Cr the chosen account), then let allocation only match it to invoices. Add receipt types: client, loan, capital, other income.

#### A3. Opening balances do not work (LIVE + TEST)
- **Where:** `finance/accounting/opening_balance_service.py:54,185`; unique index `uq_ledger_source`.
- **Now:** four separate problems:
  1. No financial year exists live, so nothing can be entered.
  2. Every opening entry uses the same document number 0, and the database allows only one active entry per document. **The second opening balance fails.**
  3. Account `OBE` (Opening Balance Equity) does not exist in your CC list, so the other side has no account and lands in **Profit & Loss A/c**.
  4. There is no year-end carry forward. Balances already run on, so entering openings again next year would double them.
- **Example:** opening bank ₹10,00,000 → the Balance Sheet showed "Profit & Loss A/c 10,00,000".
- **Fix:** create OBE under Equity; give each opening line its own number; allow openings only for the first year; add one opening voucher with many lines that must balance.

#### A4. "Approved" does not mean "posted" (LIVE + TEST)
- **Where:** journal `finance/journal_entry/service.py:514,582`; purchase bill `:968,1057`; sale bill `:926,1014`; bill payment `:2037,2128`; debit / credit note, payment voucher, contra, receipt billing; GRN `resources/grn/service.py:719,851`; GIN `resources/gin/service.py:820,945`; certified bill when it has no approver.
- **Now:** if posting fails, the error goes only to the server log and the document is still approved.
- **Live today:** 12 certified bills, 2 sale bills and 1 bill payment are approved but missing. The revenue gap (₹2,70,794) is all in project PC0001.
- **Fix:** do what Expense Docket already does (`petty_cash/docket_voucher/service.py`, `_post_docket_or_error`): stop the approval and show the reason.

#### A5. Purchase bill with an asset loses the asset value (TEST)
- **Where:** `finance/purchase_bill/service.py:98` (asset lines have no item code, so they are dropped); result in `posting_rules.py:156`.
- **Example:** one bill: cement ₹5,000 + mixer ₹2,00,000.

| | Posted now | Correct |
|---|---|---|
| Vendor payable | Cr 5,000 | Cr 2,05,000 |
| GRN Clearing | Dr 2,05,000 | Dr 2,05,000 |
| Material cost (DRMC) | **Cr 2,00,000 (false saving)** | nil |

- **Also:** a bill with only assets gives no rows, so it cannot be booked.
- **Fix:** include asset lines using the asset's own CC, and refuse a bill whose rows do not add up to the billing total.

#### A6. Journal to a client never posts; single-entry journal never posts but can be paid (TEST)
- **Where:** `finance/journal_entry/service.py:179,399`; `posting_rules.py:966`; form `components/finance/account/journal/JournalEntryForm.jsx:156,184`; payment picker `finance/bill_payment/service.py:1108`.
- **Client option:** it saves only the client's name as text and needs account `CASD`, which does not exist. So it is approved and never posted. The Vendor list shows creditors only, so **no journal can touch a client's balance today**.
- **Single entry option:** Dr only, no Cr. It never posts, yet it is offered for payment to **every** vendor.
- **Example:** single-entry transport ₹50,000, then paid to Vendor One: expense in P&L **0**, Vendor One shows **₹50,000 owed to us**.
- **Also:** a line with no account is accepted and never posts. The form has only one Cr line, so "Dr expense / Cr vendor + Cr TDS" is impossible in one voucher.
- **Fix:** client option picks the real client ledger; remove single entry; allow many Cr lines; require an account on every line and Dr = Cr.

#### A7. A proforma blocks the real tax invoice and the real vendor bill (TEST)
- **Where:** sales `finance/sale_bill/service.py:459`; purchase `finance/purchase_bill/service.py:463`.
- **Now:** a proforma correctly posts nothing, but it uses up the certified bill (or the BRR).
- **Example:** certified ₹1,00,000, proforma ₹1,00,000 → left to invoice = **0**. No receivable, no GST output, and unbilled revenue stays forever. On purchase, the BRR disappears from the list and GRN Clearing never clears.
- **Fix:** ignore proforma when calculating what is already billed, or add "Convert to tax invoice".

#### A8. Cash spent on dockets never leaves the cash account (TEST + LIVE)
- **Where:** `posting_rules.py:1147`.
- **Now:** the docket form makes you choose a cash / bank account and can reconcile a bank line, but posting is Dr expense / Cr Docket Clearing. Cash or bank falls only after Bulk Docket → Journal → Payment.
- **Example:** ₹50,000 put in site cash, ₹8,000 spent by docket → cash ledger still **50,000**, real cash 42,000.
- **Fix:** if the docket was paid from company cash or bank, post Cr that account. Use Docket Clearing only when a person spent their own money. Show that choice on the docket.

#### A9. TDS, retention and deductions have no accounting (CODE + LIVE)
- **Where:** `billing/payment_request/service.py:845` (deduction only lowers the payment); `logistics/bill_register/service.py` calculates TDS but never posts it; no retention field exists anywhere.
- **Example (vendor):** bill ₹1,00,000, TDS 1% = ₹1,000, paid ₹99,000. Books show vendor still owed ₹1,000, TDS payable **0**.
- **Example (client):** bill ₹10,00,000, client keeps 5% retention and 2% TDS, pays ₹9,30,000. Books show ₹70,000 as normal overdue debtors. If staff enter it as "discount" to close the bill, it becomes a false **expense**.
- **Why wrong:** TDS payable is a government liability with due dates; TDS receivable and retention are assets; retention is due much later.
- **Fix:** add deduction rows (TDS, retention, security, penalty, material recovery) to purchase bill, payment and client receipt, each posting to its own account. New accounts are in section 5.4.

#### A10. Cancelling an approved GIN does not bring the stock back (TEST)
- **Where:** `delete_manager/service.py:411` (`_void_record`).
- **Now:** a consumption GIN has no ledger entry, so Delete takes a path that changes only the status. The same happens to customer-supplied and returnable GRNs.
- **Example:** 100 bags, 60 issued, GIN cancelled → Stock Ledger still **40**, Stock List shows **100**. Balance Sheet uses 40.
- **Fix:** always reverse stock rows when a stock document is cancelled.

#### A11. Borrowed or returnable material counts as our own stock value (TEST)
- **Where:** `stock_posting_rules.py:714,765` (only customer supply gets zero value) against `:162` (no cost is booked).
- **Example:** 100 props worth ₹50,000 received as Returnable → profit goes **up by ₹50,000** with no purchase.
- **Fix:** keep the quantity, value it at zero. (Loan Return is different: that is our own material coming back, so it keeps its value.)

#### A12. Issue from the wrong store location inflates stock (TEST)
- **Where:** `resources/gin/service.py:95` checks the order, not the location; `closing_stock.py:59` hides negative locations.
- **Example:** 100 bags at L1, returned to vendor but L2 chosen → L1 = +100, L2 = −100 (hidden). Stock shows **₹50,000**, the truth is 0.
- **Fix:** check stock at the chosen location, again at approval, and show negative stock as an error.

#### A13. Site transfer cannot be sent from normal stock, and does not clear (TEST)
- **Where:** `resources/gin/service.py:41,95`; `stock_posting_rules.py:610,651`.
- **Now:** a transfer GIN allows only quantity that was *received on that same transfer order*. With 100 bags in store it offers **0**.
- **Also:** sender and receiver use different orders, so values differ. Example: 40 bags out at 500 = 20,000, in at 550 = 22,000 → ₹2,000 stays in ITRC forever, and receiving cost is too high.
- **Fix:** send from store stock; receiver takes the sender's document and value. The newer Inter-project Loan already works this way.

#### A14. Salary and transport bills never post (CODE)
- **Where:** `hr/payroll/service.py` has no accounting link; `logistics/bill_register/service.py:609,662` stores a marker meaning "posted, journal TBD" and then says "posted to Finance".
- **Now:** live salary (EOSS ₹9,72,091) is there only because someone entered it by docket or journal.
- **Fix:** payroll month-end entry: Dr salary, Dr employer PF/ESIC / Cr salary payable, PF, ESIC, PT, TDS. Transport bill: Dr freight + GST / Cr vendor + TDS.

#### A15. Services received but not billed are missing (LIVE + CODE)
- **Where:** `posting_rules.py:216` (cost at bill). SRN has no posting rule.
- **Live:** ₹93,149.97 in RML3 and ₹10,560 in PC0001 received on SRN and not in cost.
- **Fix:** at month end, post Dr service cost / Cr "SRN clearing", cleared by the bill. Or keep it out and show it as a note. This is your decision.

#### A16. No depreciation; asset sale shown as full income (CODE)
- PODC (Depreciation) exists, but there is no accumulated depreciation account and no calculation. Assets stay at full cost.
- A disposal posts full cost as loss (`asset_management/disposals.py`), and the sale invoice books the full price as income. Net is right, but both sides are inflated.

### B. Makes a vendor or client balance wrong

| # | Flaw | Where | Example | Fix | Mark |
|---|---|---|---|---|---|
| B1 | One payment for many bills is counted only on the first bill | `finance/bill_payment/service.py:701` | Pay ₹1,50,000 for bills of 1,00,000 + 50,000 → second bill still shows 50,000 due, so it can be **paid twice** | Calculate paid from bill rows (that function already exists) | TEST |
| B2 | A cancelled payment keeps the bill locked | same file `:745,761,1056,1133,1151,1348,1360` | Cancel ₹1,50,000 → bill shows 1,50,000 "in progress" and stays locked | Add "Cancelled" beside "Rejected" | TEST |
| B3 | Debit notes do not reduce what is payable on a bill | same `:701` | Bill 1,00,000, debit note 20,000 → picker still says pay 1,00,000 | Link the note to a bill and deduct it | TEST |
| B4 | Credit notes do not reduce the client invoice | `finance/sale_receipt_billing/service.py:232` | Invoice 50,000, credit note 10,000 → still 50,000 due | Same | TEST |
| B5 | Vendor advance is not in the vendor's ledger | `posting_rules.py:522` | Advance 40,000 → vendor ledger has **0 entries**; it sits in CAAV with no vendor name | Post with the vendor name | TEST |
| B6 | A receipt can be allocated for more than was received | `finance/sale_receipt_billing/service.py:483` | Receipt 98,000, allocated 98,000 + 5,000 → bank ledger 1,03,000 | Limit to the receipt balance | TEST |
| B7 | Changing the bank on a receipt does not move the ledger | `finance/sale_receipt/service.py:246` | ICICI → SBI on screen, ledger still ICICI | Block it, or reverse and repost | TEST |
| B8 | Duplicate invoice numbers after a delete | `finance/sale_bill/service.py:54` counts bills | 3 bills, delete one → the next number repeats an old one. Receipts match by invoice number, so they mix | Use a running number per financial year, unique in the database | TEST |
| B9 | A journal payment uses total debit, not the vendor's credit | `finance/bill_payment/service.py:1079` | Expense 1,00,000 = vendor 99,000 + TDS 1,000 → picker asks for 1,00,000 | Use the vendor's Cr amount | CODE |
| B10 | Outstanding lists do not match the Balance Sheet | `ledger_service.py:1802` | A client who paid in advance is in Creditors on the Balance Sheet but in neither list | Show all, with an "advance" column | CODE |

### C. Date filter and report flaws

| # | Report | What is wrong | Where | Mark |
|---|---|---|---|---|
| C1 | Ledger View (vendor) | With a From date the opening is ignored in the total. May bill 1,00,000, July debit 30,000: July closing shows **30,000 Dr**; correct is **70,000 Cr** | `finance/vendor_ledger/service.py:30` | TEST |
| C2 | Stock item detail | Consumption GINs are never counted. 100 in, 60 used → shows **100**. With a July filter it shows **0** in, 0 out, 0 stock; correct is opening 100, out 60, closing 40 | `resources/stock/service.py:279,345` | TEST |
| C3 | Stock list | No date filter at all, always today | `resources/stock/service.py:28` | CODE |
| C4 | Trial Balance, new year | Expense and income accounts open with last year's total. They should start at 0 and the old result should sit in retained earnings | `ledger_service.py:427` | TEST |
| C5 | Balance Sheet and P&L **PDF / Excel** | Print only one sub-group level, and the Balance Sheet export also skips debtors, creditors and banks without a group. Your accounts sit one level deeper (Current Assets › Stock-in-Hand), so **totals print without their accounts** | `app/(protected)/finance-management/report/accounting/balance-sheet/page.jsx:146`, `profit-loss/page.jsx:105` | CODE |
| C6 | Petty Cash page | Contra is read backwards. ₹50,000 bank → cash: cash gets nothing and shows **−8,000** after a docket; the bank shows **+50,000** | `finance/petty_cash/ledger/service.py:120` | TEST |
| C7 | Petty Cash page | No opening balance with a From date; cancelled dockets shown as "pending"; cash bill payments missing | same `:171,182` | TEST / CODE |
| C8 | Contra form | "Closing" is worked out backwards. Cash receiving 50,000 shows **−50,000** | `finance/contra_entry/service.py:176`, `ContraEntryForm.jsx:90` | TEST |
| C9 | Group Ledger | Banks without a group are left out, so Dr ≠ Cr. Live: AXIS910, SBI001, Test Cash (₹7,50,693) | `ledger_service.py:2191` | TEST + LIVE |
| C10 | Main Balance Sheet (`/report/balance-sheet`) | A CC placed under "Bank Accounts" or "Cash-in-hand" is dropped, so the sheet does not balance. No live account is hit today | `finance/balance_sheet/service.py:63,284` | TEST |
| C11 | Trial Balance | Expense and income accounts are labelled "Balance Sheet"; banks have no group | `ledger_service.py:549` | LIVE |
| C12 | P&L screen | Closing stock prints as a plus figure although it is deducted, so the lines do not add up by eye | `ProfitLossCombinedTable.jsx:26` | LIVE |
| C13 | Old P&L (`/report/pnl`) | Sale order includes GST while actual excludes it; budget disappears when a date range is used; "Booked" includes proforma bills | `finance/profit_loss/service.py:284,301` | CODE |
| C14 | My Ledger | Adds whole vouchers, so Dr always equals Cr and the balance is always **0** | `finance/my_ledger/service.py:26` | TEST |
| C15 | Accounting Health | Note says "only the Sale Invoice is revenue"; today's rule is revenue at certification | health-check page | LIVE |

**What the date filters do correctly:** Central P&L, Central Balance Sheet, General / Bank / CC / Customer Ledger, Day Book, GST Summary and the Stock Ledger summary gave correct opening, period and closing, including back-dated entries. A cancelled document is reversed on its **original date**, so an old period changes when something is cancelled later. That is safe only if closed years are locked (D1).

### D. Control gaps

| # | Gap | Where | Fix | Mark |
|---|---|---|---|---|
| D1 | A locked financial year still accepts new postings, and there is no lock button | `posting_engine.py:62` | Check the lock before posting; add month and year lock | TEST |
| D2 | Year typed as **0026** accepted. Live: GRN 720022, purchase bills 226 and 227. They fall outside every date filter | GRN create, bill payment, payment voucher, docket date reading | One shared check: from 2015 to 1 year ahead | LIVE |
| D3 | Contra and Receipt are always dated today; they cannot be dated correctly | `contra_entry/service.py:160`, `sale_receipt/service.py:94` | Let the user choose the date | CODE |
| D4 | "Today" may be yesterday between 12:00 and 5:30 am if the server clock is UTC | About 34 uses of `date.today()` in finance, billing and resources | Use India time, as recurring journals already do | SUSPECTED |
| D5 | Any logged-in user can read all accounting reports of all projects through the API; only the screen hides them. The vendor ledger also opens from its private link without login | `finance/accounting/routes.py`, `finance/vendor_ledger/routes.py:14` | Check VIEW permission on the server | CODE |
| D6 | A rejected Bulk Docket, or a cancelled docket journal, locks those dockets forever, so Docket Clearing never clears | `journal_voucher/service.py:76`, `reversal_service.py:233`, `journal_entry/service.py:910` | Release them on reject / cancel | TEST |
| D7 | Test data in live books: project PC0001, CC TEST (₹10,366), "Test Cash account" (₹5,85,263), SBI 12345…, client advance −500 | live | Reverse and close | LIVE |
| D8 | 51 claim lines certified above the claimed quantity, listed by the health check | billing | Correct through reback | LIVE |
| D9 | CC delete says "set it Inactive", but the update ignores status, so it cannot be done | `master/service.py:887,997` | Save the status | TEST |

---

## 3. Module map and posting rules (as the code works today)

Posting happens at **final approval**. Reback or cancel after approval adds a reversal on the original date; nothing is deleted. A document already used by a later one is blocked. Rejected and Draft never post.

| Module | Use | Debit | Credit |
|---|---|---|---|
| Indent, Enquiry, Order, Work order | Request and commitment | none | none |
| GRN (purchase) | Goods received | Item's CC, or asset CC | GRNC |
| GRN (site transfer) | From another site | Item's CC | ITRC |
| GRN (customer supply, returnable, loan return) | Not a purchase | none (stock only) | none |
| GIN (consumption, returnable, chargeable) | Issue | none (stock only) | none |
| GIN (return to vendor, not yet billed) | Return | GRNC | Item's CC |
| GIN (site transfer, inter-project loan) | Send out | ITRC | Item's CC |
| SRN | Service received | none | none |
| BRR, BRB | Vendor bill entry and check | none | none |
| Purchase Bill, material | Vendor invoice | GRNC ± price difference on CC, GST input | Vendor (DSCR, ROFI) |
| Purchase Bill, service | Vendor invoice | Service CC, GST input | Vendor |
| Purchase / Sale proforma | Request only | none | none |
| Payment Request | Permission to pay | none | none |
| Bill / Voucher Payment | Pay vendor | Vendor | Bank or cash (DSCR) |
| Advance Payment | Pay before bill | CAAV | Bank or cash |
| Advance Adjustment | Set off advance | Vendor | CAAV |
| Payment Voucher | Direct expense | CC, GST input | Bank or cash |
| Debit Note | Vendor owes back | Vendor | Chosen CC, GST input |
| Claim bill | Work claimed | none | none |
| Certified bill | Work accepted, **revenue here** | UWIP | Revenue CC |
| Uncertified statement | Work held | UHLD | SAMD, SNBQ, SUSW, SFWN |
| Hold later certified | Moves the revenue | UWIP + hold CC | Revenue CC + UHLD |
| Tax invoice | Bill the client | Client | UWIP (or revenue CC), GST output |
| Receipt (parent) | Money in | **none (A2)** | none |
| Receipt Billing | Match to invoice | Bank (DSCA) | Client |
| Credit Note | Reduce client | Revenue CC, GST output | Client |
| Expense Docket | Site expense | Expense CC | DCLR |
| Bulk Docket → its journal | Reimburse staff | DCLR | Staff / vendor |
| Journal | Manual | as entered | as entered |
| Contra | Bank ↔ cash | Receiving account | Giving account |
| Asset disposal | Scrap / sell / lose | Loss CC (setting) | Asset CC |
| Payroll, Logistics bill, Fund Heads, Bank statement, Cash Flow, Budget | Own registers | none | none |

**Stock formula:** remaining stock = Σ GRN in − Σ GIN out, per item, project and location, valued at weighted average.
**Counted:** purchases, site transfer in, loan return, loans in and out, returnable (wrong, A11), customer supply (quantity only, value 0).
**Not counted:** SRN, assets (they are in P&M inventory), items whose CC is a Balance Sheet account, negative locations.

**Do the reports agree?** Trial balance = P&L + Balance Sheet: **yes**. Stock Ledger = Balance Sheet stock: **yes**. Stock List = Stock Ledger: **only if there are no loans, cancelled GINs or asset lines**. Vendor pickers = vendor ledger: **no** (section B). Fund Heads = bank ledger: **no** (A2). Outstanding = Balance Sheet: **no** (B10).

---

## 4. Looks odd but is correct: do not "fix"

1. An expense CC also has a Balance Sheet group. With "Also in P&L" on, only its P&L group is used.
2. STIH has a zero ledger balance. The reports add stock to it. A manual entry there would double count.
3. Material goes to expense at GRN, and the purchase bill does not hit expense again.
4. GRNC and DCLR carry balances. They mean "received, not billed" and "spent, not reimbursed".
5. A claim bill posts nothing. Revenue is at certification.
6. A tax invoice credits UWIP, not sales, when certified work is behind it.
7. The Balance Sheet ignores the From date for its totals; it is a position on one day.
8. The Trial Balance has no closing stock line. It lists postings only.
9. Payment lines show a CC beside the vendor. That is only a label; expense is not booked twice.
10. A reversal carries the original date.
11. A CC with Balance Sheet group "Trade Payable" is not a payable. Vendor balances live in vendor ledgers.
12. Web tables load whole lists on purpose.

---
## 5. CC codes: all 104 (live master, 30 Dec 2026)

Rule used: every CC sits in a Balance Sheet group. If "Also in P&L" is on, only the P&L group matters for reports. "P&L" blank means a real asset or liability.

### 5.1 CC codes that need attention (31)

| Code | Name | Remark |
|---|---|---|
| CAAV | Advance to Vendors | Not marked System, so anyone can post to it; no vendor name kept (B5) |
| CRIT | Income Tax Paid | **Wrong place:** tax should be shown after profit; advance tax is an asset |
| CUSA | Customer Advances | No posting rule uses it; live balance −500 |
| DCLR | Docket Clearing | Put under Current Liabilities; it prints loose with a repeated number |
| DRCW | Composite Work Charges | Name is work + material but it sits under Material; budget skips it by a hardcoded code |
| DRLC | Service Work Charges | Old P&L prints it as "PRW Work Charges" |
| DRMC | Consumable Materials | Also the automatic fallback when an item has no CC, so mistakes hide here |
| DRMS | Shuttering Materials Expenses | Close to asset ASHT "Shuttering Materials"; needs a rule for which to use |
| DRUS | Uniform & Safety Equipment Expenses | Old P&L shows it as Direct, the central P&L as Indirect |
| DSCR | Discount Received | **Wrong place:** should be Indirect Income |
| EPFE | EPF Expenses | Expense only; a separate PF Payable is missing |
| INSC | Insurance Charges | **Duplicate** of OFIN |
| IOCR | Office Expenses | **Wrong place:** should be Office Expenses |
| OFIN | Insurance Charges | **Duplicate** of INSC |
| OFIP | Interest on Bank Loans | **Wrong place:** should be Finance Expenses, like Bank Charges |
| OFPF | ESIC Expenses | Code reads "PF" but it is ESIC; easy to pick wrongly |
| OPMT | Sale against Operation & Maintenance | Category should be Certified Sale |
| PODC | Assets Depreciation Charges | No accumulated depreciation account to credit |
| POTT | Hand Tools & Tackles | Close to asset ARTT "Running Tools"; needs a rule for which to use |
| ROFI | Round Off Income | **Wrong place:** should be Indirect Income; category should not be Expenses |
| RTND | Retention / Security Deposit | No document posts to it (A9); no matching account for retention we hold |
| SAMD | Certified hold for Amendment Pending | Category says Certified, P&L says Uncertified |
| SFXA | Sale of Fixed Assets | Shows full sale price, not profit on sale (A16) |
| SMCR | Sale against Machinery Rental | Category should be Certified Sale |
| SNBQ | Non-BOQ Work – Approval Pending | Business decision (section 8) |
| SPMC | Sale against Project Mgmt / Consultancy | Category should be Certified Sale |
| SUSW | Amount Hold – Unsatisfactory Work | Business decision: is work rejected as unsatisfactory really revenue? (section 8) |
| TDSC | TDS on Sale | **Wrong side:** tax a client deducts from us is an **asset** (TDS Receivable) |
| TDSP | TDS on Service | Right side; no document posts to it (A9) |
| TEST | XYZ | **Remove:** test account with ₹10,366 of cost sitting in liabilities |
| UWIP | Unbilled Revenue – Work in Progress | Not marked System although only the system should post here |

### 5.2 Full list, except fixed assets

| Code | Name | Category | Balance Sheet place | P&L place |
|---|---|---|---|---|
| CAAV | Advance to Vendors | Others | Asset › Current › Other Current Assets | — |
| CRIT | Income Tax Paid | Expenses | Asset › TDS Receivable | Indirect › Office › Business Operation |
| CUSA | Customer Advances | Others | Liab › Current › Customer Advances | — |
| DCLR | Docket Clearing | Expenses | Liabilities (no sub group) | — |
| DRCW | Composite Work Charges | Others | Asset › Stock-in-Hand | Direct › Material Expenses |
| DRFD | Diesel & Other Fuels | Material | Liab › Sundry Creditors | Direct › Material Expenses |
| DRLC | Service Work Charges | Service | Liab › Trade Payable | Direct › Service Expenses |
| DRLS | Lumpsum Work Charges | Service | Liab › Trade Payable | Direct › Service Expenses |
| DRMC | Consumable Materials | Material | Liab › Sundry Creditors | Direct › Material Expenses |
| DRMH | Hardware Materials | Material | Liab › Sundry Creditors | Direct › Material Expenses |
| DRMR | Machinery Rental/Hire Charges | Service | Liab › Trade Payable | Direct › Service Expenses |
| DRMS | Shuttering Materials Expenses | Material | Liab › Sundry Creditors | Direct › Material Expenses |
| DRUS | Uniform & Safety Equipment Expenses | Material | Liab › Sundry Creditors | Indirect › Project/Site |
| DSCA | Discount Allowed | Expenses | Liab › Outstanding Expenses | Indirect › Office › Business Operation |
| DSCR | Discount Received | Expenses | Liab › Outstanding Expenses | Revenue › Direct Income |
| EOCR | Office Rent | Expenses | Liab › Outstanding Expenses | Indirect › Office › Business Operation |
| EOFM | Food Exp. at Guest House | Expenses | Liab › Trade Payable | Indirect › Employee Overhead |
| EOHR | House Rent & Electricity | Expenses | Liab › Trade Payable | Indirect › Employee Overhead |
| EOLC | Legal Charges | Expenses | Liab › Trade Payable | Indirect › Office › Business Operation |
| EOMB | Mobile & Internet | Expenses | Liab › Trade Payable | Indirect › Office › Business Operation |
| EOME | Medical & Hospitalization | Expenses | Liab › Trade Payable | Indirect › Employee Overhead |
| EOMS | Miscellaneous Expenses | Expenses | Liab › Trade Payable | Indirect › Project/Site |
| EOSS | Staff Salary & Bonus | Expenses | Liab › Salary & Wages Payable | Indirect › Employee Overhead |
| EOTV | Tour & Travelling Expenses | Expenses | Liab › Outstanding Expenses | Indirect › Office › Business Operation |
| EOVR | Staff Vehicle Running | Expenses | Liab › Trade Payable | Indirect › Employee Overhead |
| EPFE | EPF Expenses | Expenses | Liab › Duties › PF Payable | Indirect › Office › Business Operation |
| GRNC | GRN Clearing | Material | Liab › Current Liabilities | — |
| GST3 | Sale Output _IGST | GST | Liab › Duties › GST Payable | — |
| GST4 | Sale Output _CGST | GST | Liab › Duties › GST Payable | — |
| GST5 | Sale Output _SGST | GST | Liab › Duties › GST Payable | — |
| GST6 | Input _IGST | GST | Asset › GST Input Credit | — |
| GST7 | Input _CGST | GST | Asset › GST Input Credit | — |
| GST8 | Input _SGST | GST | Asset › GST Input Credit | — |
| INSC | Insurance Charges | Others | Asset › Prepaid Expenses | Indirect › Office › Business Operation |
| INTI | Interest Income | Others | Asset › Other Current Assets | Revenue › Indirect Incomes |
| IOCR | Office Expenses | Expenses | Liab › Sundry Creditors | Indirect › Employee Overhead |
| ITRC | Inter-project Transfer Clearing | Material | Liab › Current Liabilities | — |
| OFBC | Bank Charges | Expenses | Asset › Bank Accounts | Indirect › Office › Finance Expenses |
| OFBP | Business Promotion | Expenses | Liab › Trade Payable | Indirect › Office › Business Operation |
| OFCF | Consultancy Fees | Expenses | Liab › Trade Payable | Indirect › Office › Business Operation |
| OFDR | Director Remuneration | Expenses | Liab › Outstanding Expenses | Indirect › Office › Business Operation |
| OFIN | Insurance Charges | Expenses | Asset › Prepaid Expenses | Indirect › Office › Business Operation |
| OFIP | Interest on Bank Loans | Expenses | Liab › Secured Loans | Indirect › Office › Business Operation |
| OFPF | ESIC Expenses | Expenses | Liab › ESIC Payable | Indirect › Office › Business Operation |
| OPMT | Sale against Operation & Maintenance | Others | Asset › Trade Receivables | Revenue › Direct › Certified Sale |
| POAD | Assets Rental Charges | Expenses | Liab › Trade Payable | Indirect › Project/Site |
| PODC | Assets Depreciation Charges | Expenses | Asset › Accumulated Depreciation | Indirect › Project/Site |
| POFM | Site Office Maintenance | Expenses | Liab › Trade Payable | Indirect › Project/Site |
| POFS | Food at Site Office | Expenses | Liab › Trade Payable | Indirect › Project/Site |
| POIL | Site Infra Work Charges | Expenses | Liab › Trade Payable | Indirect › Project/Site |
| POIM | Site Infra Materials | Expenses | Asset › Stock-in-Hand | Indirect › Project/Site |
| POLE | Electricity & Water at Site | Expenses | Liab › Trade Payable | Indirect › Project/Site |
| POLH | Worker Hospitality & Hygiene | Expenses | Liab › Trade Payable | Indirect › Project/Site |
| POLM | Worker Mobilization | Expenses | Liab › Trade Payable | Indirect › Project/Site |
| POLT | Worker Tiffin & Foods | Expenses | Liab › Trade Payable | Indirect › Project/Site |
| POLU | Materials Loading & Unloading | Expenses | Liab › Trade Payable | Indirect › Project/Site |
| POMR | Machinery Repair & Maintenance | Expenses | Liab › Trade Payable | Indirect › Project/Site |
| POMT | Materials Transport Charges | Expenses | Liab › Trade Payable | Indirect › Project/Site |
| POPS | Printing & Stationery | Expenses | Liab › Trade Payable | Indirect › Office › Business Operation |
| POSD | Scrap & Demolition for Defective work | Expenses | Liab › Trade Payable | Indirect › Project/Site |
| POTT | Hand Tools & Tackles | Expenses | Asset › Fixed Asset | Indirect › Project/Site |
| ROFE | Round Off Expense | Expenses | Liab › Outstanding Expenses | Indirect › Office › Business Operation |
| ROFI | Round Off Income | Expenses | Liab › Outstanding Expenses | Revenue › Direct Income |
| RTND | Retention / Security Deposit | Others | Asset › Retention Receivable | — |
| SAMD | Certified hold for Amendment Pending | Certified Sale | Asset › Unbilled Revenue/WIP | Revenue › Direct › Uncertified Sale |
| SFWN | Amount Hold – Incomplete Work | Uncertified Sale | Asset › Unbilled Revenue/WIP | Revenue › Direct › Uncertified Sale |
| SFXA | Sale of Fixed Assets | Others | Asset › Trade Receivables | Revenue › Indirect Incomes |
| SMCR | Sale against Machinery Rental | Others | Asset › Trade Receivables | Revenue › Direct › Certified Sale |
| SMSP | Sale against Material Supply | Certified Sale | Asset › Trade Receivables | Revenue › Direct › Certified Sale |
| SNBQ | Non-BOQ Work – Approval Pending | Uncertified Sale | Asset › Unbilled Revenue/WIP | Revenue › Direct › Uncertified Sale |
| SPMC | Sale against Project Mgmt / Consultancy | Others | Asset › Trade Receivables | Revenue › Direct › Certified Sale |
| SRCW | Sale against Civil Construction Work | Certified Sale | Asset › Trade Receivables | Revenue › Direct › Certified Sale |
| SRPS | Scrap Sales | Others | Asset › Trade Receivables | Revenue › Indirect Incomes |
| SSPM | Sale of Surplus Materials | Others | Asset › Trade Receivables | Revenue › Indirect Incomes |
| STIH | Stock-in-Hand | Material | Asset › Current › Stock-in-Hand | — |
| SUSW | Amount Hold – Unsatisfactory Work | Uncertified Sale | Asset › Unbilled Revenue/WIP | Revenue › Direct › Uncertified Sale |
| TDSC | TDS on Sale | TDS | Liabilities (no sub group) | — |
| TDSP | TDS on Service | TDS | Liab › Duties & Taxes Payable | — |
| TEST | XYZ | Material | Liabilities (no sub group) | — |
| UHLD | Uncertified Work Held | Uncertified Sale | Asset › Current › Unbilled Revenue/WIP | — |
| UWIP | Unbilled Revenue – Work in Progress | Uncertified Sale | Asset › Unbilled Revenue/WIP | — |

### 5.3 Fixed asset CCs (23), all correct

All are category Material, Asset › Non-Current › Fixed Asset, with no P&L link.

**ASHF** Storage & Handling Fixtures, **ALHE** Landscaping & Housekeeping Equipment, **AFLE** Fuel & Lubrication Equipment, **AMWE** Maintenance & Workshop Equipment, **ATLE** Testing & Laboratory Equipment, **AWFE** Welding & Fabrication Equipment, **AWDE** Water Supply & Dewatering Equipment, **ASFE** Safety Equipment, **AMHE** Material Handling Equipment, **AVLE** Commercial Vehicles, **ACEQ** Construction Equipment, **ARTT** Running Tools & Tackles, **AEIT** Office Electronics & IT Goods, **ASRV** Survey Instrument, **ASHT** Shuttering Materials, **ASCF** Scaffolding Materials, **AINF** Project Infra Goods, **APHM** Plant & Heavy Machinery, **ALGH** Worker Hutment Goods, **AOFG** Office Furniture & Fixtures, **AMEG** Emp. Mess & Kitchen Goods, **AELE** Electric Supply Goods, **ACTW** Cars & Two-Wheelers.

### 5.4 Accounts that are missing

| Needed account | Side | Why |
|---|---|---|
| **OBE** Opening Balance Equity | Equity | Opening balances (A3) |
| Share capital / owner's capital, Retained earnings | Equity | Company accounts, year end |
| Secured loans, Unsecured loans, Loans from directors | Liability | Money borrowed (A2) |
| TDS payable (by section), TDS receivable | Liability / Asset | A9 |
| Retention payable (subcontractors) | Liability | A9 |
| Salary payable, PF payable, ESIC payable, Professional tax payable | Liability | A14 |
| Accumulated depreciation, Profit / loss on asset sale | Asset (minus) / P&L | A16 |
| SRN clearing | Liability | Only if you choose monthly service accrual (A15) |

`CASD` is asked for by the code, but it is better **not** to create it: fix the journal to use the client's own ledger (A6). One CASD account would mix all clients.

---

## 6. Banks, vendors and clients

- **Control accounts:** there is no separate control account. Debtors and creditors on the Balance Sheet are the sum of party ledgers, so they always match. This is good.
- **One party, two roles:** a firm that is both client and vendor needs two ledgers. The type cannot be changed later, and the two are not netted.
- **Balance Sheet places a party by balance sign:** a vendor we overpaid moves to the assets side. This is correct.
- **Banks:** 3 live accounts have no Balance Sheet group (AXIS910, SBI001, Test Cash). Set the group (C9).
- **Overdrawn bank:** the main Balance Sheet shows it as a borrowing, the central one as a negative asset. Same total, different place.
- **GST:** input and output are kept by account, and debit / credit notes reduce their own side. Correct. Reverse charge (RCM) and blocked credit are not supported.

---

## 7. Hardcoded codes, names and ids

### 7.1 What happens if you change them today

| You change | Result today |
|---|---|
| Code of a system CC (GRNC, DCLR, UWIP, CAAV, STIH, ITRC, UHLD, DSCR, DSCA, ROFE, ROFI, DRMC) | No warning. Every later posting that needs it fails, mostly silently (A4). TEST: renaming DCLR stopped all dockets |
| Code of a normal CC (POMT, DRMC…) | Old documents keep the old text. Reback and approve again → posting fails. Old P&L moves it to "Other expenses" |
| Name of a CC | Safe, except GST accounts if the GST type is blank |
| GST type on a CC | Other server processes keep the old account until restart; removing the type does not clear it even locally (TEST) |
| Group name "Asset", "Equity", "Revenue" | The account can jump to the other side of the Balance Sheet or P&L |
| Sub-group name | The main Balance Sheet puts it in a different line, or drops it (C10) |
| Move to a new database, or re-create sub-groups | **Sale order revenue CC list becomes empty**: it looks for database id **81** |

### 7.2 Full list: backend

| Hardcoded | Where |
|---|---|
| **Database id 81** (Trade Receivables sub-group) | `project_mgmt/custom_billing/og_sale_order/service.py:869` |
| GRNC, STIH | `finance/accounting/perpetual_inventory_config.py:71,76` |
| ITRC | `stock_posting_rules.py:520`, `historical_posting.py:341`, `audit_service.py:175` |
| DCLR | `posting_rules.py:1144` |
| CAAV | `posting_rules.py:522,623`, `finance/balance_sheet/service.py:80` |
| UWIP | `posting_rules.py:757,1211,1246,1380,1512` |
| UHLD, SAMD, SNBQ, SUSW, SFWN | `revenue_policy.py:40-47`, `posting_rules.py:1460`, `hold_certification.py:43`, `profit_loss/service.py:131` |
| DSCR, DSCA | `posting_rules.py:350,421,538,788,852` |
| ROFE, ROFI | `posting_rules.py:359,429,545,798,860,866`, `posting_engine.py:94` |
| CASD (does not exist) | `posting_rules.py:966,973` |
| OBE (does not exist) | `opening_balance_service.py:54,80` |
| DRMC fallback | `stock_posting_rules.py:78,92,94,102`, `closing_stock.py:82,85` |
| DRCW skipped in budget | `project_mgmt/contract/budget/service.py:356` |
| 40+ codes in the old P&L layout | `finance/profit_loss/service.py:31` |
| Health check code list | `finance/accounting/audit_service.py:29-39` and its queries |
| Category MAT_001 | `resources/indent/service.py:577,591` |
| Group names "Direct Expenses", "Indirect Expenses", "Project Overhead", "Employee Overhead" | `master/service.py:836` |
| "Fixed Asset(s)" by name | `master/asset_cc.py:21` |
| Asset / liability guessed from words in the group name | `ledger_service.py:98,983`, `finance/balance_sheet/service.py:154` |
| Income guessed from words | `ledger_service.py:91,758`, `profit_loss/service.py:76` |
| "equity", "current year", "retained earnings" | `ledger_service.py:1201` |
| Sub-group words → Balance Sheet line | `finance/balance_sheet/service.py:52-78` |
| GST by name "Input…SGST" | `posting_rules.py:60`, `purchase_bill/service.py:81`, `sale_receipt_billing/service.py:50` |

### 7.3 Full list: web and phone

| Hardcoded | Where |
|---|---|
| SRCW used when a sale row has no CC (hides a missing CC) | `components/finance/account/sale/SaleBillForm.jsx` (13 places), `BillwiseBreakdownTable.jsx:153,167`, `AccountingJournalTable.jsx:56` |
| Old P&L layout codes and titles | `config/profitLoss.config.js:38-120` |
| DRCW column | `components/project-management/contacts/budget/BudgetCcMatrix.jsx:88` |
| Budget group names | `BudgetMasterForm.jsx:319-321` |
| Category codes MAT_001, SER_001, EXP_001, COM_001, TDS_001, GST_001, REV_001, VEN_001, VEN_002 | `config/categoryOptions.config.js`, order, service order, GRN and SRN panels |
| Phone app: P&L layout codes, MAT_001 | `erp_mobile/lib/config/profit_loss_layout.dart`, `lib/screens/native/ops_screens.dart:126`, `lib/services/offline_sync.dart:205` |

### 7.4 Recommended design (not built)

You already have two good examples: **GST type on the CC**, and **Budget section on the group** (`master/budget_sections.py`: "nothing here depends on a name or a code"). Use the same idea everywhere:

1. **System account table** `system_account_map`: `role_key`, `cc_id`, `updated_by`, `updated_at`. One row per role, for example GRN_CLEARING, DOCKET_CLEARING, UNBILLED_REVENUE, VENDOR_ADVANCE, ROUND_OFF_EXPENSE, OPENING_EQUITY, DEFAULT_MATERIAL_COST. Code asks for the *role*, never the text "GRNC".
2. **Nature on the group**: ASSET, LIABILITY, EQUITY, INCOME or EXPENSE. No guessing from names.
3. **Report line on the sub-group**: `bs_slot` for the Balance Sheet, `pl_row` for the old P&L.
4. **Flags on the CC**: fixed asset, sale revenue account, system. The sale CC list uses the flag, not id 81.
5. **Save `cc_id` on every document line**; keep code and name only as a printed copy. Post by id.
6. **Guards:** a CC with a system role cannot be deleted, made inactive, or moved to the wrong nature. Changing a code is allowed, because nothing depends on it. One GST type can belong to only one CC.
7. **A screen "System accounts"** for the admin, and a start-up check that every role is set.

### 7.5 Safe migration path

| Step | Do | Risk |
|---|---|---|
| 1 | Back up. Add the new table and columns, all empty-allowed. Nothing uses them yet | None |
| 2 | Fill them from today's codes and names. Print the list for you to check | None |
| 3 | Code reads the new map first and the old code second, and writes a log line whenever the old one is used | Low |
| 4 | On a **copy** of live data, run every report old way and new way. All totals must match to the paisa | Low |
| 5 | Fill `cc_id` on old document lines by matching the code. List the ones that do not match | Low |
| 6 | When the log stays empty for a month, remove the old fallback and turn on the guards | Low |
| 7 | Only now rename or re-code freely | — |

---

## 8. Decisions that are yours

1. **Closing stock:** monthly physical count, compulsory GIN, or used on receipt? (A1, the biggest one)
2. **Uncertified sale as income:** today work held as "unsatisfactory", "incomplete" or "approval pending" (₹1,43,686) is counted as revenue. A careful accountant would count it only when the client is very likely to accept it. Keep it or move it to a note?
3. **SRN:** add services received but unbilled at month end, or only show a note? (A15)
4. **Dockets:** when is money from company cash, and when from a person's pocket? (A8)
5. **Opening date** for the books, and the opening figures from your last audited Balance Sheet. (A3)
6. **Test project PC0001** and test accounts: remove from live reports? (D7)
7. **Tools and shuttering:** which value or life makes them an asset instead of an expense?
8. **Payroll:** post from the payroll module, or keep manual?

Please confirm 1, 2, 5 and 7 with your chartered accountant.

---

## 9. Suggested order of fixing (original plan; see section 0 for what is done)

| Phase | What | Findings |
|---|---|---|
| **0. No code, can start now** | Create the financial year; correct GRN 720022 and bills 226, 227; close the test accounts; set groups on 3 banks; correct the CC places in 5.1. **Do not enter opening balances until Phase 1 is done** | D2, D7, C9 |
| **1. Stop wrong posting** | Approval must fail if posting fails; asset bills; journal client / single entry; proforma block; cancelled payment, multi-bill payment, debit and credit notes; duplicate invoice numbers; locked year; opening balance fix | A3–A7, B1–B8, D1 |
| **2. Real stock and profit** | Stock count used by the reports; GIN cancel; returnable value; location check; site transfer; stock screens with proper dates | A1, A10–A13, C2, C3 |
| **3. Real bank and cash** | Receipt posting, loans and capital, docket from cash, contra closing, petty cash page | A2, A8, C6–C8 |
| **4. Remove hardcoded codes** | Section 7.5, step by step | section 7 |
| **5. Tax and people** | TDS, retention, deductions, payroll, transport bills, depreciation | A9, A14–A16 |
| **6. Report polish and access** | Vendor ledger, new-year trial balance, PDF / Excel, labels, server permission checks | C1, C4, C5, C9–C15, D5 |

After Phase 1, repost the wrong old documents on a copy first, compare, then do live. The permission gap D5 is quick and can go earlier if other people log in to the system.

---

## 10. What was not checked

- The live database was not opened directly. Live facts come only from screens: CC list, health check, central Balance Sheet, P&L, Trial Balance, financial year, opening balance, SIRO contra and petty cash pages.
- How many live bills are already hit by A5, B1, B3 or A7 was not counted. That needs a read-only query.
- The physical stock at site is unknown, so the true profit cannot be given.
- The phone app was not run. It reads the same server APIs, so it shows the same figures and the same flaws.
- The server clock setting (D4) was not visible.
- `CC_Code_Posting_Audit.xlsx` is damaged and cannot be opened. Sections 5 and 7 replace it.
- Tests used a simplified CC master without approvers. Rules that depend on approval levels were read, not run.
- GRN and journal bulk upload, budget and planning were checked only where they touch accounts.

**Old documents:** `ACCOUNTING_POSTING_GUIDE.md` and `ERP_ACCOUNTING_FLOW.md` are **out of date** (they say GRN and dockets do not post, claims do, and STIH holds stock). `ACCOUNTING_FIXES.md` is mostly right; its points on site transfer value and GRN without a PO are out of date. The `PRAX_*.md`, `ERP_ACCOUNTING_AUDIT.md` and `STOCK_ACCOUNTING_ARCHITECTURE.md` files were not compared line by line. Use section 3 of this report as the current posting reference.
