# PRAX ERP — Keyboard navigation & UI consistency: change and test report

Date: 14 Dec 2026 · Branch: `master` (nothing committed, nothing pushed) · Test project: **PC0001** (real API, dev server `localhost:3000`)

---

## 1. What changed — in one page

| Area | Where it applies | How |
|---|---|---|
| **Enter = next field** (Tally), Shift+Enter = back, Esc = undo field | every create / edit form of every module | one global layer, `components/shortcuts/FormKeyboard.jsx` — no per-page code |
| **Excel-style item tables** (arrows, Enter adds a line, block select, copy/paste with Excel, Ctrl+D fill down, Delete, Alt+R remove line, F2) | every editable table in every module | `components/erp-grid/gridKeyboard.js` + `gridDom.js` |
| **Undo / redo** (Ctrl+Z / Ctrl+Y) of finished changes, paste/fill = one step | every form page | `lib/formHistory.js` |
| **Type-to-search drop-downs** (looks like a text box, suggestions while typing, Enter takes & moves on, Alt+N create) | all 82 `SearchableSelect` uses | `components/common/SearchCombobox.jsx`; old one kept as `SearchableSelect.legacy.jsx` |
| **Date keys**: T today, + / − day, Alt+↓ calendar | every date box | `FormKeyboard.jsx` |
| **Key-hint bar** (Tally button-bar style), switchable | every form page | `components/shortcuts/KeyHintBar.jsx` |
| **First missing field gets the cursor** after a failed save | all 54 forms using `useFormWithToast` | `hooks/useFormWithToast.js` |
| **Project Management look** (blue sections, "Label :" rows, blue-header zebra tables) | Resource, Logistics, Master, Settings, HR, Contact diary, Project code, User ID | shared label class + `erp-panel` / `erp-skin` + `components/common/erp-form/*` |
| Shortcut guide | `/shortcuts` page and `?` help | regrouped: Global navigation · Form shortcuts · Table / grid · Component navigation |

Business logic, API payloads, validation schemas and data structures were **not** changed. Every value the keyboard layer writes (paste, fill, undo) goes through the field's own input, so `AmountInput` (2 decimals) and `QtyInput` (3 decimals) rules apply exactly as when typing.

---

## 2. Global shortcuts vs form / table keys — conflict rules

| Rule | Why |
|---|---|
| Global shortcuts (`ShortcutProvider`, window capture) run first | Ctrl+K, Ctrl+S, Ctrl+Enter, Alt+… work everywhere as before |
| A focused component can **claim** keys with `data-kb-owns="Alt+N,Enter"`; the global engine then skips them (`lib/shortcuts.js → isClaimedByFocus`) | e.g. Alt+N = "create master" inside an open drop-down, not "new record" |
| **F2 inside a table cell** = edit the cell (Excel), never "cancel form edit" | prevented an accidental loss of the edit mode |
| The page-wide layer listens **after** the components (document, bubble) and ignores `defaultPrevented` keys | components keep their own keys |
| If a field or its wrapper has its **own React key handler for that key** (Enter / Esc / arrows), the layer leaves the key alone (`lib/formKeyboard.js → handlesKeyItself`) | found real cases: AddLocationModal saves on Enter, BankTxnPicker searches on Enter, PersonPicker opens on Enter — no double action |
| Enter-to-next-field only inside an **entry form** (a section with its own Save / Draft / Submit / Edit button) | list search boxes, T-code box, chat, login and quick-add `<form>`s keep Enter = submit / search |
| Esc in an open drop-down closes **only the list**, not the pop-up around it | Radix pop-ups close on Esc in capture phase; the drop-down catches it first |
| Radix / shadcn `Select`: Enter on a **filled** select moves on (Space / ↓ still open it) | otherwise Enter re-opened the list and trapped the cursor |
| After a pick that loads the next field (vendor → orders), the cursor waits for that field and goes there | otherwise it jumped past "Order No" while the orders were loading |
| Opt-outs: `data-enter="native"`, `data-form-nav="off"`, `data-grid="off"`, `data-kb-skip` | for any screen that must keep native behaviour |

Native browser keys are untouched: Ctrl+C/V/X/Z inside a field behave normally (the grid takes over only for a selected *block* of cells, and undo history only once the field's own typing undo has nothing left).

---

## 3. Files

### New
| File | Purpose |
|---|---|
| `src/lib/formKeyboard.js` | field / scope detection, next field, read / write a field value like the user |
| `src/lib/formHistory.js` | undo / redo history |
| `src/components/shortcuts/FormKeyboard.jsx` | the page-wide keyboard layer (mounted in `app/(protected)/layout.jsx`) |
| `src/components/shortcuts/KeyHintBar.jsx` | contextual key-hint bar |
| `src/components/common/SearchCombobox.jsx` | new searchable select |
| `src/components/common/SearchableSelect.legacy.jsx` | **unchanged copy** of the previous select (revert: change one line in `SearchableSelect.jsx`) |
| `src/components/common/erp-form/ErpFormLayout.jsx` | PM-style form layout (collapsible left panel, Alt+P) |
| `src/components/common/erp-form/ErpTableShell.jsx` | PM-style item-table frame + class tokens |
| `src/components/erp-grid/gridDom.js`, `gridKeyboard.js` | Excel-style table engine |

The earlier, unused config-driven `erp-grid` files (`ErpGrid.jsx`, `GridCell.jsx`, `editors/`, `useGrid*.js`, `index.js`) are still in the folder — nothing imports them; deleting them was not approved yet.

### Changed (shared)
`app/(protected)/layout.jsx` (mount layer, navbar keeps native Enter) · `app/globals.css` (cell selection, `erp-skin`, `erp-panel`) · `lib/formStyles.js` (`labelClass` → PM label; old one kept as `legacyLabelClass`) · `lib/shortcuts.js` + `ShortcutProvider.jsx` (focus-claimed keys) · `config/shortcuts.config.js`, `ShortcutHelpDialog.jsx`, `app/(protected)/shortcuts/page.jsx` (guide) · `ExpandableTextField.jsx` (type to open, Ctrl+Enter save, paste/undo support) · `hooks/useFormWithToast.js` (focus first error) · `PMInput.jsx`, `PMSelect.jsx` (`aria-invalid` on error) · `logistics/common/LogisticsField.jsx` (PM colours).

### Changed (per module, look only)
- **Indent** — left panel rebuilt with the PM kit (`PMSection` / `PMFormRow` / `PMInput` / `PMSelect` / `PMDateInput`) inside `ErpFormLayout`; items table in `ErpTableShell` (PM header, zebra, required stars, read-only tint, delete-row button with Alt+R, red error cells).
- **GRN, GIN, SRN** — groups as PM panels with titles; items table `erp-skin`; title bar PM blue.
- **Material Order, Service Order** — sections as PM panels (Category, Order, Party, Project / Site, Contact, Quotation); boxed labels → PM labels; item / selection tables `erp-skin`.
- **BRR, BRR Billing, Payment Request, Batching Plant** — columns / groups as PM panels; tables `erp-skin`.
- **DLR, Manpower, P&M ID, Service Schedule, Service History, Log Book, Log Entry** — section helpers → PM panels.
- **Delivery Challan, Transit Request, Logistics Bill** — via the logistics kit (one file).
- **Master (Ledger, Bank / Cash, CC code), Contact diary, Settings (Company details, Role designation), Project code, User ID, HR kit** — boxed labels → PM labels.
- **Finance and Project Management** already used the PM kit — unchanged.

---

## 4. Test report (browser, real API, PC0001)

| # | Test | Result |
|---|---|---|
| 1 | Indent new: cursor starts in Category | ✅ |
| 2 | Indent: Enter through all left-panel fields into the item table, Shift+Enter back | ✅ |
| 3 | Real item search "ce" → 7 real items, best matches first | ✅ |
| 4 | Pick item with ↓ Enter → code 011, unit BAG filled, cursor moves on | ✅ |
| 5 | Qty `25.5678` → `25.567` (3 decimals) | ✅ |
| 6 | Real "Use To" locations via Alt+↓, Enter at end of filled line adds a line | ✅ |
| 7 | Alt+R removes the empty line | ✅ |
| 8 | Date T / + / − | ✅ |
| 9 | Ctrl+S → "Save Draft?" → Ctrl+Enter → validation; cursor on first missing field (Category) | ✅ |
| 10 | Draft save of Indent | ⚠️ stopped by the existing rule *"Indent file is required"* — the browser pane cannot attach a file; no record was created |
| 11 | Alt+P hides / shows the left panel, remembered | ✅ |
| 12 | GRN: Radix select — Enter on a filled select moves on (no re-open) | ✅ |
| 13 | GRN: vendor pick → cursor waits for and lands on Order No | ✅ (after fix) |
| 14 | GRN: real order 440224 loads its line (Indent 350022, RTG, qty 41) in PM table | ✅ |
| 15 | GRN table: Enter from Received Qty → Store Location | ✅ |
| 16 | Sample-data grid page: paste 3 lines from Excel (partial name, item code, "1,250.5") → lines added, items matched, total 1262.623 | ✅ |
| 17 | Undo / redo of a paste (one step), of single fields in order | ✅ |
| 18 | Block select Shift+↑, Ctrl+D fill down, Delete, Ctrl+Z | ✅ |
| 19 | F2 in a cell does not trigger the global "Edit / cancel edit" | ✅ |
| 20 | GIN, SRN, Material Order, Service Order, BRR, Payment Request, Batching, DLR, P&M ID, Log Book, Service Schedule / History, Delivery Challan render with real data, no runtime error | ✅ |
| 21 | Contact diary (materials) and HR employee form render with real data, new labels, no runtime error | ✅ |
| 22 | Master (Ledger, Bank / Cash, CC), Settings (Company, Role), Project code, User ID | ⚠️ not opened — admin-only, the test account is a "User" (only the shared label style changed there) |
| 23 | Phone width (375 px): panel stacks above table, labels above fields | ✅ |
| 24 | Lint on all new / changed files | ✅ no new errors (pre-existing ones in untouched lines remain) |

### Findings not changed (need your decision)
1. **GRN "Current Received Qty"** is a plain number box and accepts 5 decimals (`12.34567`), against the 3-decimal qty rule. One-line switch to `QtyInput` if wanted.
2. **`PMDateInput` "Today" button** uses `toISOString()` (UTC) — before 5:30 AM IST it fills *yesterday*. The new `T` key uses local time.
3. **Hydration warning ("1 Issue")** on every protected page comes from the login splash in `ProtectedLayoutAuth` (server renders the splash, browser renders the layout) — pre-existing, unrelated.
4. On macOS a native `<select>` opens its menu on ↓; type the first letter instead (H = High). Browser behaviour.

### Not yet done / not verified
- Saving records end-to-end (needs an attachment for Indent / GRN; no records were created on PC0001).
- Approver / view / edit modes were only checked by rendering, not by approving.
- Admin-only screens (Master, Settings, Project code, User ID) need a check with an admin login.

---

## 5. Round 3 — one theme, one focus look, long text, Mac / Windows

### Single source of style
`src/app/erp-theme.css` (imported once in `app/layout.js`) holds every token as a CSS variable — panel, ink, table header, zebra, read-only, **focus fill / focus mark**, selection colour, tooltip, motion. Change a token there → every module changes. A page or section can override locally: `style={{ "--erp-focus-bg": "#fff8d6" }}`.

### What changed
| Feature | Where | Notes |
|---|---|---|
| **One focus look for every field** — pale-yellow fill + 4 red corner ticks (the PM look) | text, date, Radix select, searchable select, note box in every entry form; the **active table cell** too | `FormKeyboard` adds `.erp-focus`; grid adds `.erp-cell-active` to the `<td>` |
| **Searchable select behaves like a text field** | all 82 uses | 1st click = cursor only; list on typing, ↓ / Alt+↓, 2nd click or ▾ |
| Drop-down list motion | searchable select | 100 ms fade on open, nothing else animates on its own |
| **Long text anywhere** | any cut-off field or table cell, edit & view mode | custom tooltip on hover / focus; **Alt+Z** opens the full text (editable in edit mode, Ctrl+Enter saves = one undo step; read-only in view mode; note boxes open their own editor). Long plain text in item tables no longer widens the table (`td.erp-clip`) |
| **Numbers** | item tables | right-aligned, tabular figures, min width so values never hide |
| **Block selection** | item tables | soft fill + one crisp outline around the whole block (not per cell) |
| **Copied block** | item tables | dashed outline until paste / Esc (Excel) |
| **Column resize on every table** | all 194 tables (list pages too) | `attachColumnResize()` extracted from `useColumnResize`; `components/erp-grid/tableResizeLayer.js` attaches it page-wide; never twice; opt out `data-col-resize="off"` |
| **Quantity = max 3 decimals** | GRN Received Qty, SRN Received Qty, BRR Billing Qty, GRN selection pop-up, GIN asset Issue Qty | plain number boxes → `QtyInput` |
| **Mac-safe shortcuts** | engine + captions | History / suggestions is **⌃Q** (Control) on Mac — ⌘Q quits the browser and cannot be blocked. Key captions show ⌘ ⌥ ⇧ ⌃ ↩ on a Mac |

### Browser / OS shortcut check
| Never taken over (browser keeps them) | Ctrl/⌘+T, N, W, Tab, 1…9, R, F5, L, F, +/−/0 (zoom), Alt+←/→ outside fields, ⌘Q, ⌘H, ⌘M |
|---|---|
| Taken only in context | Ctrl/⌘+D, Z, Y, C, X, V, Home/End, ↑/↓ — only inside an item table or a just-edited field; elsewhere the browser handles them |
| Mac specifics | Ctrl in the guide = ⌘, Alt = ⌥ (matched by physical key, so ⌥+letter special characters never interfere). Redo is ⌘⇧Z (⌘Y opens history in some browsers). Ctrl+↑/↓ on a Mac is Mission Control → use ⌘↑/⌘↓ (supported) |
| Windows specifics | Ctrl+K / Ctrl+/ / F1 are prevented from reaching the browser inside the app. **Firefox on Windows**: Alt+H / Alt+B may still open Firefox's History / Bookmarks menu — Chrome and Edge are fine |

### Tested (browser, real PC0001 data)
| # | Test | Result |
|---|---|---|
| 25 | GRN Party Name: single click → cursor only, list closed, yellow fill + red ticks | ✅ |
| 26 | GRN Order No (Radix select) gets the same focus mark | ✅ |
| 27 | GRN item table has 12 resize handles; Indent **list** page (25 real rows) has 7 | ✅ |
| 28 | Hover long note "random text for long paragraph check" → tooltip with full text + Alt+Z hint | ✅ |
| 29 | Alt+Z on it → full text in a window, read-only (view line), Esc closes | ✅ (after fix: Alt+Z prefers the cut-off text over the focused field) |
| 30 | GRN Received Qty `12.34567` → `12.345`, right-aligned | ✅ |
| 31 | Active cell: yellow fill + red ticks (after a specificity fix) | ✅ |
| 32 | Shift+← block of 2 cells → one outline (t,b,l / t,b,r); Ctrl+C → "41⇥0" + dashed marker; Esc clears marker | ✅ |
| 33 | GIN, SRN, BRR, Delivery Challan, HR employee, Sale Order pages compile; lint clean on all changed files | ✅ |

### Still to decide / not done
- ~~Quantity number boxes outside Resource~~ — done in round 4 below.
- **Column drag-to-reorder** was not added: React owns the cell order, so moving `<th>/<td>` in the DOM would break rows on the next render. Drag is used for resizing columns and selecting cells.


---

## 6. Round 4 — every quantity box limited to 3 decimals

All remaining plain number boxes used for a quantity now use `QtyInput` (max 3 decimals, sanitises pasted "1,250.500"; read-only view shows 3 decimals). Same `onChange` contract, so calculations are unchanged.

| Form | Field |
|---|---|
| Asset loans — incident | Qty |
| Asset loans — return | Qty |
| Asset opening registration | Qty |
| Asset lifecycle — held asset lines | Qty |
| Asset maintenance & repair | Qty |
| Extra Work order (PM) | Order Qty (`register` binding — `value={watch(...)}` added as QtyInput requires) |
| Planning — L1 schedule | Planned Qty |
| Planning — monthly | Target Qty |

| # | Test | Result |
|---|---|---|
| 34 | Extra Work: Order Qty `2.34567` → `2.345`; rate 100 → line amount and Basic Amount `234.50` | ✅ |
| 35 | Asset Maintenance new: renders, Qty is the 3-decimal box, no number boxes left | ✅ |
| 36 | Asset (maintenance, loans, opening) and Planning (L1, micro, DPR, promise schedule) pages compile | ✅ |

Note: asset quantities for individually tagged units are still whole numbers by their own rules (unit count / disabled when a tag is chosen); the 3-decimal limit only caps typing.

---

## 7. Round 5 — dropdown key, Tab, inline long text, one field look, selection pop-ups

### Fixed (your screenshots)
| Problem | Cause | Fix |
|---|---|---|
| GIN Cost Head / Cost Factor stuck out of the panel | shared select button is `w-fit` and the value slot a fixed 220 px (wider than the panel leaves) | select never wider than its slot, long values end with "…"; slots in a section fill the space after the label → all fields line up (checked: every GIN field 255–455 px inside a 468 px panel) |
| Order / Service Order labels looked like pills | leftover `rounded-sm` from the old boxed labels | removed in all converted labels (Order, Service Order, Settings, Ledger, Supplier, HR kit, Project code) |
| Order Message outside the sections, different look | it had no section | now its own "Order Message" panel (Material + Service Order) |
| Fields with different borders | legacy inputs (rounded grey), PM inputs (flat), selects, note boxes all drawn differently | one rule for every field in every section (`.erp-panel`, and PM sections via `.erp-fields`): same border, radius, height; read-only fields one green tint |
| Pop-up item name cut off / pop-up wider than the screen | 1) long Note text stretched its column to 2 827 px; 2) fixed `min-width: 1400px` beat the max width | note boxes in cells capped (`--erp-cell-text-max`, 320 px, full text on hover / Alt+Z); every pop-up is capped at the window width and wide tables scroll inside it (checked: 8–1272 px on a 1280 px window) |
| Pop-up row highlight weak | — | the line you are on: dark-blue fill + blue edge; ticked lines stay light blue; hover tint |
| Pop-up titles in a decorative serif | `font-heading` on Dialog / AlertDialog / Sheet titles | app sans, semibold, ERP ink colour — every pop-up in the app |
| Tab left the form for the header / floating buttons | browser default at the last control; form scope for buttons was only the button row | Tab / Shift+Tab wrap inside the form; form scope = section holding both the buttons and the fields |

### New keys (all in the guide and the `?` help)
| Key | Where | Does |
|---|---|---|
| **F4** | any drop-down (searchable, Radix, native), date box | opens the list / calendar; F4 again closes. Does nothing elsewhere (no global use, no browser use except Alt+F4) |
| Alt+↓ | same | same as F4 |
| **F2** | any text field of a form being edited | cursor to the end, value kept (no longer "cancel edit" while you are in a field; F2 outside a field still presses Edit) |
| Ctrl+A, Ctrl+Backspace / ⌥⌫, Shift+Home/End, Ctrl+Z | text fields | browser editing keys, untouched and documented; selection shown in the theme blue |
| **Note / long text boxes** | everywhere | type / click / F2 → edit in place (overlay grows down, layout does not move); Enter save + next, Shift/Alt+Enter new line, Esc cancel, Tab save + move; Alt+Z / Alt+↓ / double-click / ⤢ → big editor |
| ↓ from Search | item-selection pop-ups | into the list |
| Space / Enter / Ctrl+Enter | item-selection pop-ups | tick line / go to quantity / add selected (all 7 pickers) |

### Tested (browser, real PC0001 data)
| # | Test | Result |
|---|---|---|
| 37 | GIN: all panel fields aligned, nothing past the panel | ✅ |
| 38 | F4 on Radix "Issue Category" → 8 options; F4 on searchable "Despatch From" → 6 real store locations; F4 again closes | ✅ |
| 39 | Tab from the last button → first field of the form (was: floating buttons, header) | ✅ (after scope fix) |
| 40 | Material Order: Order Message in a panel, labels square | ✅ |
| 41 | Order Message: click → edit in place (no pop-up), cursor at end; typed; Enter → saved + next field; Ctrl+Z → back | ✅ |
| 42 | Select Order Items (55 real indent lines): fits the window, Note column 337 px (was 2 827), title in app font | ✅ |
| 43 | ↓ from Search → first line (dark-blue), Space ticks, ↓ next line, Enter → Order Qty (value selected), typed 2.5, Ctrl+Enter → item added, pop-up closed | ✅ (after Enter-on-checkbox fix) |
| 44 | PM Sale Order panel: all fields same border | ✅ |
| 45 | Indent, GIN, Material / Service Order, Sale Order, Journal, guide pages compile; lint clean | ✅ |

### UX improvements list (all rounds, for reference)
1. Enter = next field (Tally), Shift+Enter back, last field → Save Draft button.
2. Tab / Shift+Tab stay inside the form.
3. One focus mark (yellow + red corner ticks) on every field and the active table cell.
4. One field look (border, radius, height, read-only tint) in every section of every module.
5. Searchable drop-downs: type to filter (multi-word, best match first, matched letters bold), F4 / Alt+↓ list, Enter take + next, Esc keep old, Alt+N create master.
6. F4 / Alt+↓ open any list or calendar; Enter on a filled select moves on.
7. Cursor waits for a field that is still loading after a pick (vendor → order).
8. Long text: "…" + tooltip everywhere, Alt+Z full view / edit, inline editing of note boxes, tables never widened by long text.
9. Undo / redo of finished changes (Ctrl+Z / Ctrl+Y), Esc undoes the current field.
10. Excel-style item tables: arrows, Enter adds a line, Alt+R remove, F2, block select with outline, copy marker, paste rows from Excel, Ctrl+D fill down, Delete clears.
11. Number cells right-aligned with tabular digits; quantities 3 decimals, amounts 2 — also when pasted.
12. Resizable columns on every table (194), pop-ups included.
13. Item-selection pop-ups: keyboard picking, strong row highlight, fit the window, Ctrl+Enter.
14. Date keys: T today, + / − day, F4 calendar.
15. First field focused on new-entry screens; first missing field focused after a failed save.
16. Key-hint bar per field type; shortcut guide by category; Mac symbols on Mac; Mac-safe ⌃Q.
17. Alt+P hides / shows the left panel; layouts stack on phone width.
18. Motion only on user actions (focus, list, tooltip, selection), off with reduced-motion.

---

## 8. Round 6 — inline editor, shortcut tooltips, last column, section jumps

| Item | Status |
|---|---|
| Note box edited in place stayed wider than its field / long word ran out | ✅ fixed: overlay exactly the field width (checked 255–455 px), wraps any text, full border + focus corners (`.erp-inline-edit`) |
| Shortcut tooltip on hover / keyboard focus for every button with a shortcut (toolbar, forms, pop-ups, Add Row, delete line…) | ✅ `ShortcutTipLayer` (keys from `shortcuts.config.js` or the button title; replaces the plain browser tooltip; none on disabled buttons). Checked: "Save as Draft ⌘ S" |
| Last column of every table resizable | ✅ `useColumnResize` now gives the last column a handle (opt out `data-col-resize-last="false"`) — not yet re-checked in the browser |
| Ctrl+↑ / Ctrl+↓ between form sections, Ctrl+Home / End first / last field | ✅ checked on GIN (Site → Additional → Site → Category → GIN Details; End / Home) |
| Browser tab keys | ✅ audited: only plain Tab inside a form is handled; Ctrl+Tab, Ctrl+1…9, Ctrl+W/T/N, Ctrl+PgUp/PgDn, Ctrl+L, F5, Ctrl+F, Alt+D/E/F all reach the browser |

Not done this round: browser re-check of last-column resize and of tooltips inside pop-ups / tables.

---

## 9. Round 7 — note editor in place, one date field, remaining checks

| Item | Change | Checked (browser, PC0001) |
|---|---|---|
| Note / remarks box edited in place was clipped by its section, showed the placeholder underneath, covered the next table line | the editor now **takes the box's place** instead of floating: same width, wraps any text, grows taller so the section / table line grows with it; ⤢ button stays visible while typing | Indent Remarks grows to 74 px inside its section; table Note line grows 37 → 115 px and back to 37 after Enter; placeholder hidden; Enter saves → Qty |
| Big editor while typing | Alt+Z or ⤢ opens it with the text typed so far | Alt+Z mid-typing → editor with the draft → Ctrl+Enter saved |
| "Today" missing on some date fields | new shared **`components/common/DateField.jsx`** (date box + Today, local date, min/max, no button in view mode / read-only); 41 date boxes in 25 entry forms switched (Indent already PM kit; GRN, GIN, SRN, Material / Service Order, BRR, BRR Billing, Payment Request, Batching, DLR, Manpower, P&M ID, Service History / Schedule, Log Book / Entry, Closing Stock, Asset rental / loans / opening / disposal / maintenance, Project code) | GRN 3/3, Material Order 3/3, Service Order 3/3, GIN 1/1, SRN 2/2, BRR 2/2, P&M ID 5/5 have Today; no field past any panel edge; no page error |
| PM date field Today used UTC (yesterday before 5:30 AM) | local date | — |
| Report filters / date ranges (Ledger, P&L, Stock, MIS…) | left without Today on purpose (ranges); T key still gives today | — |
| Last column resizable | done last round | Indent items: all 8 columns incl. "Del" have a handle; Indent list last column too |
| Shortcut tooltips | label = button's own text, else the shortcut name | "Add Row ⌥ I", "Save as Draft ⌘ S", "Hide / show the left panel ⌥ P", "Go to the list ⌥ L"; none on disabled buttons |
| Indent table lacked the shared table skin | `ERP_TABLE` now includes `erp-skin` | row highlight / number alignment now apply on Indent |

---

## 10. Round 8 — P&M ID, amount / qty fields, inline file preview, Log Sheet, SRN, Contact Diary, Sale Order cell

| Item | Change | Checked (browser, PC0001) |
|---|---|---|
| P&M ID dates squashed / rows messy | `DateField` never narrower than a readable date + Today (214 px); P&M ID rows: number, date, document buttons line up and wrap on small screens | all 5 dates 156 px readable, nothing past the panel; phone width: no overflow, no sideways scroll |
| Purchased Bill Amount accepted negatives | `AmountInput` (2 decimals, no minus) | `inputmode=decimal` field |
| **Money fields** still plain number boxes | → `AmountInput`: P&M ID purchased bill amount, Service History bill amount, Manpower rate / hr, Extra Work rate, Sale Receipt current amount (items + GST lines), Advance adjust amounts (2), Exit settlement amount, Asset opening unit cost, Disposal expected proceeds, Maintenance cost (2) | pages compile, lint clean |
| **Quantity fields** still plain number boxes | → `QtyInput`: Job achievement qty, Micro plan target qty, Asset loan resolve qty, Daily issue / return qty, Asset receipt got / short | pages compile |
| Left as is on purpose | Opening balance (can be negative), BOQ generic columns, hours / counts / scores / story points | — |
| Inline file upload opened files in a new tab | `FileUploadInline` uses the same preview pop-up as `FileUpload` (image / PDF, Download button); separate download icon; a newly picked file can be previewed too | P&M ID renders with the new chips (preview needs an uploaded file — not tested) |
| Log Sheet entry UI old | four PM panels (Log entry + Machinery, Running, Job Location, Handling), two columns on wide screens, stacked below | screenshot ✓ |
| SRN / GRN qty above balance not red while in the cell | error tint (light red) now beats the focus fill and the row highlight; guard on save unchanged ("exceed the balance quantity") | GRN: 50 vs balance 41 → light red in the cell and after leaving, tip "Max allowed: 41" |
| Contact Diary UI old | sections as PM panels, Supplier ID + type in one panel, fields capped at 912 px | screenshot ✓ |
| Sale Order Item Name / Description not reachable by keys | `ExpandableTextCell` is now a real field: Enter / ← → / ↑ ↓ / Tab reach it; typing edits in place (row grows); Enter saves + next; Alt+Z big editor; its modal is a proper pop-up (Ctrl+Enter = Done, not the order's Submit); paste / fill / undo write into it | Code → Name → Description → Unit with Enter, Shift+Enter back; name saved; Alt+Z → editor; Ctrl+Enter closed it without submitting |

---

## 11. Round 9 — keyboard coverage in the other modules + button tooltips

**Why some screens had no Enter-to-next / Ctrl+S / tooltips:** the page-wide layer switches on for a section that has a *marked* Save / Draft / Submit / Edit / Add-line button (`data-shortcut`). Resource and most other modules use the shared SaveButton / SaveDraftButton / EditButton (already marked). The rest used their own buttons.

| Fix | Where |
|---|---|
| Shared button components now mark themselves from their label (`shortcutForLabel`: "Save as Draft" → draft, "Save …" / "Update" → save, "Submit" → submit, "Edit" → edit) unless the page sets one | `Btn` in `components/hr/common/HrKit.jsx` (HR), `lib/planning.jsx` (PM planning / progress, Asset Management screens), Fund Heads page — 31 files |
| 28 individual buttons marked | PM: DPR Save / Submit / Add (×2), DPR photos Save, Sale Order amendments Draft / Submit / Edit / Add item, Sale Order bulk Add item, PM text-area pop-up Save · Finance: bank statement Save, opening balance Save, BRR picker / sale-receipt billing Confirm (Ctrl+Enter), journal / docket bulk Add line · Asset: held-asset Add line, allocation Confirm, Maintenance Add Part, Send to maintenance, Record return · Common text-area pop-up Save · Settings location Save / Add · HR candidate Edit · MIS (team task, queries, sprint) Save · Gang tracker Save (×2) · GRN bulk Add item |
| Row delete with ✕ icon | Logistics bill challan line marked `delete-row` (Alt+R + tip) |
| Left on purpose (mouse only) | Run Payroll, Start Exit, Approve / Reject (approval has its own Alt+A / B / X), dynamic-label buttons |

Every marked button shows the shortcut tooltip on hover / keyboard focus (e.g. "Send to maintenance ⌘ ↩").

**Checked (browser, PC0001):** Budget, Sale Bill Claim, Drawing register, Depreciation / disposal (now Draft + Add line), Sale receipt (Save), HR employee & full-and-final (Submit), Logistics bill register & transit request (Draft + Submit) expose marked buttons, no page errors. Asset Maintenance: tooltip "Send to maintenance ⌘ ↩"; Enter goes From bucket → Asset Code → Qty → Start date → Type → Done by → PO / SRN ref → Problem (radio group = one stop, disabled Vendor skipped). Asset opening / loans / register could not be opened (no permission for this account). PM planning screens (DPR, L1, Monthly, Micro) are lists — their forms open after picking a record and use the marked `Btn`.

---

## 12. Round 10 — one focus mark in cells with two fields

**Problem:** a cell holding two fields (Item Name + Description) showed two focus frames — one around the whole cell and one around the field being edited.

**Fix (generic, `components/erp-grid/gridKeyboard.js` + `app/erp-theme.css`):** a cell with one field is marked as a whole; a cell with several fields marks only the field the cursor is in; when the whole cell is marked, the in-place editor inside draws no second frame.

**Applies to every such cell:** Sale Order (Item Name & Description), Sale Certified Bill (5 cells), Sale Claim Bill (3), Credit Note, Debit Note — and any future table.

**Checked (Sale Order, real keys):** Item Code → 1 mark (cell) · Item Name → 1 mark (field) · Item Name being edited (F2) → 1 mark (editor) · Description → 1 mark (field) · Unit → 1 mark (cell).

---

## 13. Round 11 — Indent: Item Name & Note in one column

`components/resource/indent/IndentItemsTable.jsx`: the separate Note column is merged into **"Item Name & Note"** (item drop-down on top, note line underneath, like Sale Order's Item Name & Description). Same fields, same saving / validation; only layout. Total row colSpan 4 → 3.

**Checked (PC0001, real items):** header 7 columns = line 7 = total 7. Click Item → type "cement" → Enter takes "Cement 53" and goes to the Note line → F2 edits in place (line grows to 86 px) → Enter saves the note and goes to Qty. One focus mark at each step.

---

## 14. Round 12 — which field you are in, inside a two-field cell

In a cell holding two fields (Item + Note, Name + Description …) moving with Tab / Enter / arrows now shows clearly where you are:
- the **cell** gets a light tint (which line / column),
- the **field you are in** gets the yellow focus fill, red corner marks and a **red bar on its left edge**,
- the other field stays plain; the tint disappears when you leave the cell.

Generic (`components/erp-grid/gridKeyboard.js` → `.erp-cell-multi`, `app/erp-theme.css`) — every two-field cell in every module.

**Checked with real keys:** Indent — Item: item yellow + bar, note plain → Tab → Note: note yellow + bar, item plain → Shift+Tab back → Tab out to Qty: cell tint cleared. Sale Order — Item Name: name yellow + bar → Tab → Description: description yellow + bar, name plain.

---

## 15. Round 13 — Master module

Layout only; no API, validation or save logic touched.

| Form / page | Change |
|---|---|
| Unit, Item, Asset, Ledger (`LedgerFormNew` + old `LedgerForm`), Bank/Cash, CC Code, Terms & Conditions | Old boxed labels (`bg-[#d6e6f2] border border-black`) → PM label ("Label :", blue text, underline). Field groups wrapped in the PM blue panel (`erp-panel`, max 980 px wide) |
| Ledger (`LedgerFormNew` `Section`) | Sections are PM panels with a panel title (Link Supplier, Supplier Details, Contact Details …) |
| CC Code | PM labels; "Balance Sheet Group" / "Profit & Loss Group" use the panel-title style |
| Terms & Conditions | Classification card → PM panel; **Add Term Group** shows/uses the add-row shortcut, **Delete** the delete shortcut (hover tooltips) |
| Category / Group (Group, Sub-Group, Add modal) | Boxed labels → PM labels; both tables get the shared `erp-skin` (blue header, row style, column resize) |
| List pages (Unit, Item, Asset, Ledger, Bank/Cash, CC, Terms) | Already on the shared `DataTable` — unchanged |

Master has no date, quantity, amount or file-upload fields, so nothing to convert there.

**Checked:** all 19 Master routes compile (HTTP 200). All 7 forms rendered through a temporary preview page (create mode, nothing saved, page deleted afterwards): panels and labels as in the other modules. CC Code with real keys: Enter CC Code → CC Name → Category → Group, Shift+Tab back, focus mark on every field. Category/Group with real data: blue table header.
**Not checked:** the real `/master/*/new` and record pages — this account gets "Access Denied" there; needs an admin login. ESLint: 2 errors in `BankCashForm.jsx` were already there before (in data-loading effects; my changes there are class names only).
