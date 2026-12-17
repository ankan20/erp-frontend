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

---

## 16. Round 14 — Master & Settings layout, ERP dialog windows

**Why the Master labels looked stretched:** the shared rule that widens `w-[220px]` field slots inside panels also caught the labels, so each row split 50/50. Labels now carry `erp-label` → fixed 210 px label column (`app/erp-theme.css`); on phones the label sits above the field.

**Master forms** (Unit, Item, Asset, Ledger, Bank/Cash, CC Code, Terms): 860 px form column, panels on one width, every field starting on the same line, Save right-aligned under the panels. Item/Asset lower block is one column; Bank/Cash and CC "Balance Sheet Group" titles sit inside their panels; CC's group panels are no longer nested; Ledger's Ledger Type / Ledger Code rows have their own panels; Terms' Classification uses the label column.

**Category & Group:** table loading uses the Edox loader (`EdoxMark`) like other pages (Group, Category, Sub Group, Report Order).

**Settings:**
- Project Code — panels per section, two aligned columns, fields fill their column, dates full width, address block in a panel.
- User ID — Login / Employee Record / Attachments panels; Signature and Profile Photo use normal labels and quiet upload buttons.
- Company Details — Company / Address / Tax Registration / Contact panels; the huge PAN/GSTN gaps removed.
- Role & Designation — boxed labels → PM labels; Add Designation and Delete dialogs rebuilt.
- Location Details dialog rebuilt.

**ERP dialog window** (opt-in: `<DialogContent className="erp-dialog erp-dialog-md">`): PM-blue title bar with white title and close, label column ("Label :", required `*`), 30 px fields, footer strip with actions on the right. Sizes: `erp-dialog-sm` 420 · `md` 560 · `lg` 760 · `xl` 1040 — chosen per modal, never past the window. Shared row: `components/common/erp-form/DialogField.jsx` — a required field turns red only after you have been in it and left it empty. Applied to: Add Group/Sub Group, Group/Category edit, Sub Group add/edit, all Master/Settings delete confirmations, Add Designation, Delete Designation, Location Details.

**Fixed regression:** an earlier rule forced every dialog's max-width to the window width, so all modals app-wide opened almost full width. Removed; dialogs use their own size again. Wide pickers (e.g. Order Items) keep 8 px clear of the window edges.

**Checked:** Master forms and Project Code / User ID forms through a temporary preview page (create mode, nothing saved, page deleted): label column 210 px, all field starts equal, panel right edge = Save right edge. Category & Group with real data: Edox loader, Add modal 512→560 px window style, Edit Sub Group modal (closed without saving), red only after leaving a required field. Order Items picker 1264 of 1280 px.
**Not checked:** Company Details and Role & Designation pages (Access Denied for this account), saving any Master/Settings record. ESLint errors left: 2 in `BankCashForm.jsx`, 2 in `AddLocationModal.jsx` — already there, not in changed lines.

---

## 17. Round 15 — Documents side panel, Terms layout

**Documents beside the fields** (`components/common/erp-form/FormWithDocuments.jsx`, CSS `.erp-form-host` in `app/erp-theme.css`): fields stay in the 860 px column; a 300 px **Documents** panel sits to the right when the form area is ≥ 1180 px wide (container query — follows the space the form really has, not the window) and stays in view while the fields scroll; narrower: Documents under the fields, then Save. Each document row: name (with `*` when needed), state ("Not attached" / chosen file name / View), attach button (paperclip). Same upload logic and validation as before.
- Ledger: PAN, GSTN, Trade Licence, Bank A/c Copy (purple / yellow pills replaced); duplicate "Linked Projects:" heading removed.
- Company Details: PAN / GSTN uploads moved from the Tax Registration rows to the panel; Company Name uses the normal label; fixed-width fields fill their column.
- User ID: Signature / Profile Photo panel → Documents side panel.

**Terms & Conditions:** kept left-aligned (lines up with the breadcrumb and menu like every other ERP form); widened to 1100 px for long text; term-group cards restyled as PM panels (light-blue group strip, same 210 px label column as Classification, compact rows); Sub-point Style select kept short.

**Checked** (temporary preview page, create mode, nothing saved, deleted after): Ledger at 1600 px — panel beside fields (tops aligned), stays in view after scrolling 600 px; at 1024 px — panel below the fields, Save below it. User ID and Company Details at 1600 px. Terms with one term group added (not saved). All four routes compile (HTTP 200).
**Not checked:** attaching a real file (opens the system file picker), saving.

---

## 18. Round 16 — modal widths by use case (all modules)

**What went wrong:** the base dialog (`components/ui/dialog.jsx`) had a hidden `sm:max-w-sm` (384 px). It beats any plain `max-w-…` a modal sets, so many modals used `min-w-…` instead. An earlier global `min-width: 0` (added so pop-ups never overflow small screens) cancelled those → e.g. Select Terms & Conditions opened at 384 px and showed only its "Selected" pane.

**Fix:**
- Base dialog: the 384 px default is removed. A modal with no width of its own is wide (window minus a margin) like before; plain `max-w-…` now works. Confirm pop-ups (AlertDialog) keep their own small size.
- Sized by what each modal holds (audit of all 59 dialogs):
  - long-text editors — note box (Alt+Z / expand), text-area expand, read-only long value: **960 px**
  - forms with a remarks / reason box — approve/reject, bulk workflow, reback, issue tracker done, to-do done: **720 px**; fund-head adjust / transfer action **640 px**, delete-with-reason **560 px**
  - item / terms pickers with tables: wide (Select Terms **1240 px**, item pickers up to 1360–1400 px)
  - short confirmations / one-field prompts (asset allocation, rental, profile photo): small, unchanged
  - Master / Settings ERP dialogs: their own sizes (sm 420 · md 560 · lg 760 · xl 1040)
- Select Terms & Conditions is responsive: the two panes sit side by side from 768 px; on phones they stack (terms list on top, Selected below, max 40 % height).

**Checked:** Select Terms at 1440 px → 1240 px, both panes; at 900 px → both panes; at 390 px → fits the screen (no sideways scroll), list on top, Selected below. Indent note editor (Alt+Z) → 960 px. Order Items picker unchanged (wide, 8 px margin).

---

## 19. Amount in words — paise included

`lib/amountToWords.js` → `amountToWordsIN` dropped everything after the decimal point (24,600.40 → "…Six Hundred Only"). It now works in whole paise: "Rupees Twenty Four Thousand Six Hundred and Forty Paise Only"; whole amounts are unchanged ("… Only"); amounts are rounded to 2 decimals first (0.1 + 0.2 → "Thirty Paise", 99.999 → "One Hundred"). It feeds every screen and print that shows amount in words (account summaries, Sale/Purchase bills, Credit/Debit notes, Order & BRR summaries, payment/receipt/journal/contra/petty-cash prints). The Order and Service Order prints had their own copy that rounded to whole rupees — they now use the shared function.

**Checked:** 12 sample amounts (incl. 0.75, 1,23,45,678.05, 101.01, 0) via node; Sale Invoice 2627DH010PC0001 (24,600.40) shows the paise in the browser.

---

## 20. Table features — compared with Excel / SAP / Tally grids

| Feature | Status |
|---|---|
| ↑ ↓ ← →, Enter / Shift+Enter, new line at the end, Ctrl+↑↓ / Ctrl+Home/End | had |
| **PageUp / PageDown** — 10 lines in the same column | **new** |
| Block select (Shift+arrows, drag, Shift+click, Sl No click = line) | had |
| **Ctrl+A twice** — cell text, then the whole table | **new** |
| Copy / Cut / Paste with Excel (rows × columns, new lines added) | had |
| **Copy with headings** (menu) | **new** |
| Fill down (Ctrl+D), Clear block (Delete), Esc revert, F2 edit | had |
| Undo / Redo (Ctrl+Z / Ctrl+Y; paste, fill, clear = one step) | had |
| Add line (Alt+I), Remove line (Alt+R) | had |
| **Duplicate line** (Alt+Shift+D) | **new** |
| **Right-click table menu** + **Shift+F10 / Menu key** (keyboard, ↑ ↓ Enter, Esc returns to the cell; Shift+right-click = browser menu) | **new** |
| **Selection status bar** — lines × columns, Sum / Avg / Min / Max (codes such as 001 not counted; updates after typing, paste, fill, undo) | **new** |
| **Notices** after paste / fill / clear / cut / copy / duplicate ("Pasted 3 lines × 1 column · Ctrl+Z to undo", warns when lines could not be added or columns were left out) | **new** |
| Insert a line *between* lines | not added — each table keeps its lines in its own list and only appends; needs per-module changes |

Files: `components/erp-grid/gridKeyboard.js` (keys, stats, notices, `gridActions`), new `components/shortcuts/GridTools.jsx` (menu, status bar, notices; mounted in FormKeyboard), `app/erp-theme.css` (menu: panel border, active item = yellow + red bar like a focused cell; status: navy strip, tabular figures, Sum bright; warnings amber), `config/shortcuts.config.js` (5 new guide entries — shown on /shortcuts and in the ? help).

**Checked on Indent (PC0001, real items, nothing saved):** Duplicate line ×2 (3 lines, values copied, focus on the new line, notice); Excel paste of 3 quantities (notice "Pasted 3 lines × 1 column"); Shift+↓ block → "Sum 39.75 · Avg 13.25 · Min 7.50 · Max 20.25"; right-click on the block keeps it selected, menu items enabled per state (Redo off), ↓×4 + Enter = Fill down (12, 12, 12; status Sum 36); Ctrl+Z restores; Shift+F10 opens the menu, Esc returns to the cell; Ctrl+A twice → 3 lines × 7 columns, 3 of 18 numbers. Guide page lists the 5 new entries.
**Not checked:** menu Paste / Copy reading the real clipboard (the browser asks for permission the first time), other modules' tables (same shared engine).

---

## 21. Left panel toggle everywhere + layouts that follow the page width

**Alt+P on every page with a details panel.** 28 forms (Indent, Material / Service Order, GRN, GIN, SRN, BRR, DLR, Delivery Challan, Bill Register, Transit Request, Sale Order, Extra Work, Budget, Sale Certified / Claim Bill, Uncertain Allocation, Sale / Purchase Bill, Receipt, Receipt Billing, Payment, Journal, Contra, Credit / Debit Note, Petty-cash Budget / Docket) — their panel button now carries `data-shortcut="panel"`, so Alt+P works and hovering shows "Hide / show the left panel ⌥ P" (Alt+P on Windows). The guide lists it under *Everywhere*.

**Why panels broke on smaller screens / split view.** Side-by-side was decided by the **window** width (`lg` / `xl`), not by the space the page has: with the 240 px menu open, in split view (the main page shares the window) or zoomed browsers the table got squeezed. Now the content area (`.erp-page`, `components/split-view/SplitWorkspace.jsx`) is a CSS container and the forms use container rules (`app/erp-theme.css`):
- PM / Finance forms: panel beside the table when the page area is ≥ 900 px, else above it;
- Resource / Logistics forms (wider tables): ≥ 1040 px (what a 1280 px window with the menu open gave before); the 410 px panel scrolls on its own only side by side.
Wide screens look exactly as before (checked: Sale Order at 1440 px — panel 385 px beside the table).

**Why the page shifted sideways on narrow windows (screenshot).** The navbar's hover labels ("Keyboard shortcuts (?)", "Reback requests") were laid out invisibly past the right edge → the document became 424 px wide in a 400 px window → the whole page scrolled sideways / phones zoomed out, cutting the panel on the left. The labels are now laid out only on hover, and `html, body { overflow-x: clip }` keeps the page itself from ever scrolling sideways (wide tables still scroll inside their own box).

**Guide (/shortcuts):** new **Working with tables** section — every table task with the keys (shown as ⌘ / ⌥ on Mac), the mouse way, and notes for Mac laptops (fn for F-keys, Home / End, PageUp / PageDown, Delete) and browsers; plus a step-by-step example (select → fill down → undo → select all → copy to Excel).

**More fixes found by measuring every page at phone width:**
- Sale Order "CC for all" dropdown ran past its box → the Items header wraps, the dropdown shrinks to fit.
- Journal entry "Mode" options (New Voucher / Bulk Docket / Adjustment) were cut → they wrap.
- Resource left panels (Order, Service Order, GRN, GIN, SRN, BRR, DLR) on a page ≤ 520 px: "Label :" above a full-width field (a 160 px label + a date field with Today did not fit); fixed-size switches (With / Without Indent) keep their width.
- `components/common/DateYearAutofill.jsx` (draws the "2026" year in empty date boxes): the label was anchored to a far-away box, so it was left behind when a panel / table scrolled (the stray "2026" seen earlier) and widened GRN / SRN / Log-entry pages on phones by up to 144 px. It is now anchored to the date box's own wrapper and re-measured on scroll.

**Checked:**
- All **215** pages at **390 px**: no page or document scrolls sideways (24 of them are "Access Denied" for this account, so only their frame was measured). 55 entry forms also checked for controls cut off inside their boxes — the three above were fixed; none left.
- 6 main forms at **768 px**: no overflow.
- Sale Order 1440 px: panel 385 px beside the table, Alt+P hides / shows it, hover shows "Hide / show the left panel ⌥ P"; 1100 px with the menu closed: side by side; with the menu open (860 px page): stacked, no overflow.
- Material Order 1440 px: 410 px panel beside the table, own scroll, divider with the Alt+P toggle; 390 px: stacked, labels above fields.
- Split view (Sale Bill page box at 700 px in a 1440 px window): stacked, no overflow; back at full width: side by side.
- Guide /shortcuts: "Working with tables" — 6 groups, 28 tasks; Alt+P listed under Everywhere.

**Not checked:** real phones / Safari / Firefox (Chrome device emulation only); pages behind "Access Denied" beyond their frame; record (detail / edit) pages with data at phone width — they use the same layouts as the "new" pages.

---

## 22. One hover tip per button, tips stay on screen, no box inside table cells

- **Double tips (breadcrumb toolbar: History, Approve, Home, Back, Download, Print, Copy from…):** those buttons have their own tooltip (Radix) and the shortcut tip. The shared `TooltipTrigger` now marks its button (`data-tooltip-trigger`); while the shortcut tip (name + keys) shows for such a button, the other one is hidden (`html.erp-tip-own`). Buttons without a shortcut keep their own tooltip as before. (`components/ui/tooltip.jsx`, `components/shortcuts/ShortcutTipLayer.jsx`, `app/erp-theme.css`)
- **Tips past the screen edge:** a tip was centred on its button, so near the right edge half of it ran off screen. It is now measured after it appears and kept 6 px inside the window on both sides.
- **Box inside a cell (Journal lines Particulars / amounts):** the section field look (border + fill for every field in a PM section) also reached fields inside table cells. Inside a cell, fields now keep their table's own look (`revert-layer`), and searchable lists in such cells have no inner border or fill — the chevron stays, a light border shows on hover, the cell's focus mark shows where you are. Same for Credit / Debit Note tables.

**Checked (Journal → New, 1440 px):** CC Code / Vendor lists and Dr amount: border transparent, no fill; Copy-from tip shown alone at 1223–1413 px of 1440, other tooltip hidden; Print (disabled on a new record) shows none.

**Follow-up:** buttons without a shortcut (e.g. Split view) still used the old rounded tooltip with an arrow. The shared tooltip (`components/ui/tooltip.jsx`, "icon" variant used across the app) now has the shortcut-tip look — ink blue `#1c3a5e`, 3 px corners, 11.5 px text, no arrow — and stays 6 px inside the window (`collisionPadding`). Checked: Split view tooltip, right edge at 1434 of 1440 px. The light hover border on lists inside Journal cells was removed too.

---

## 23. Item Name & Note in one column — Order, Service Order, GRN, SRN, e-Reconcile

Same as Indent: the Note field sits under the item name in one **Item Name & Note** column (thin divider between them); the separate Note column is gone. Same fields, saving and validation.
- `resource/order/tabs/OrderItemsTab.jsx` (with indent) — TOTAL colSpan 7 → 6
- `resource/order/tabs/WithoutIndentItemsTable.jsx` (without indent; Note was near the end) — trailing span 2/3 → 1/2; the note's fixed 80 px width dropped
- `resource/service-order/tabs/ServiceOrderItemsTab.jsx` — TOTAL 7 → 6
- `resource/grn/GRNItemsTable.jsx`, `resource/srn/SRNItemsTable.jsx` — no total row
- `resource/brr-billing/tabs/BRRBillingDetailsTab.jsx` (e-Reconcile, GRN items) — Total 11 → 10; the SRN-items table had no Note column
- merged columns widened (260–320 px) so the item name keeps its room.
Keys: a read-only item name is skipped, Enter lands in the Note box; where both are fields the two-field cell marking applies.

**Checked:** all six parse / lint clean; header and total-row column counts recomputed from the original column order. **Not checked in the browser:** the browser pane was signed out (login page) — needs a sign-in to look at GRN 524, SRN 11 and e-Reconcile 412.

**Inner gap in read-only amount boxes (Payment Request: Requested / Deduction Amount):** `components/common/AmountInput.jsx` drew its read-only state as a bare `<input>` with no inner padding, so "500.00" touched the border, while other amounts (standard `<Input>`, px-2.5) had a gap. The read-only state now gets the same `px-2.5`, merged so a field that sets its own padding (table cells) keeps it. Applies to every read-only AmountInput (47 uses). `QtyInput` already used `<Input>` in both states. Not checked in the browser (pane signed out).

**Follow-up — compact merged cells (Order, Service Order, GRN, SRN, e-Reconcile):** the Note line now matches Indent's — 26 px min height, 12 px grey text, a thin divider with no extra gap; the read-only item name above it 28 px (was 34). The row is about 56 px instead of ~80 px. Not checked in the browser (pane signed out).

**Follow-up — tighter still:** the read-only lines in the merged cells no longer use the 30 px field height + 8 px padding: item name 24 px / 13 px text, Note 22 px / 12 px grey text, no vertical padding (full text: hover, or Alt+Z / the expand icon). `.expandable-field > p { font-size: inherit }` so the smaller size reaches the text (other boxes were already 14 px). Line ≈ 50 px; the other cells (Unit 34 px) now set the row height. Not checked in the browser (pane signed out).

---

## 24. Attachment preview for every image format

**Cause:** the attachment cards (`components/common/FileUpload.jsx`, `FileUploadInline.jsx`) trusted the file type the browser reports. For some files it is empty or generic — measured: a `.jfif` (JPEG under another name, common on Windows and for images saved from the web) arrives as `application/octet-stream`; `.jpg` / `.jpeg` from some apps and Windows setups do the same. Such files were refused ("File type not allowed") or got no thumbnail / preview, while PNG worked.

**Fix:**
- `fileTypeOf(file)` (exported from `FileUpload.jsx`): if the browser's type is missing or generic, the type comes from the extension; JPEG aliases (`image/pjpeg`, `image/jpg`, `.jfif`, `.jpe`) count as JPEG. Used for the allowed-types check, thumbnail, preview and icon in both cards.
- Saved files: `.jfif`, `.jpe`, `.bmp`, `.avif` are recognised from the URL too.
- `.bmp` and `.avif` (shown by every modern browser) added to the accepted image formats. HEIC / TIFF stay excluded — Chrome / Firefox cannot show them; a saved one shows the file icon.
- A thumbnail the browser cannot draw shows the file icon instead of a broken image.
- Backend: `upload_file_to_bunny` keeps the original extension and has no type list, so saving is unchanged.

**Checked** (temporary test page with the card as Indent uses it, nothing saved, removed afterwards): saved PNG / JPG / JPEG / .JPG / JFIF / GIF / BMP → thumbnail + preview; TIFF / HEIC → file icon. New uploads: JPEG, JFIF, BMP → thumbnail; JFIF preview window shows the image; HEIC → "File type not allowed". A large real JPG (5120×2880) attached by the user also showed its thumbnail.

---

## 25. Plant & Machinery forms on phones / tablets

| Page | What broke (measured at 340 px page width, phone) | Fix |
|---|---|---|
| P&M ID → New (`resource/machinery/PMIdForm.jsx`) | document rows (number + date + document): the date (≥ 214 px) did not fit and spilled under the "Reg. Doc / Insurance / PUC / Road Tax / Bill" label | number and date take the line, the document widget goes under them; these rows go side by side only from 1024 px (they need ~730 px — at 768 px they still ran 41 px past the page) |
| Log Book → New (`log-book/LogBookForm.jsx`) | 250 px labels on rows that never wrap → fields squeezed to ~25 px, date 165 px past the page | below 640 px: label above, field full width (all 8 rows) |
| Log Entry → New (`log-book/LogEntryForm.jsx`) | same (12 rows), date 157 px past the page | same |
| Batching Plant → New (`batching/BatchingPlantForm.jsx`) | same (shared FieldRow), dates 161 px past the page | FieldRow: label above, field full width below 640 px |

Wide screens unchanged (rows side by side as before).

**Checked** (temporary test page with each form in the real content box, create mode, nothing saved, removed afterwards): at 390 px window / 340 px page — no element past the page, no sideways scroll, no overlapping controls (except the intended year label / dropdown arrow inside fields); at 768, 1024 and 1440 px — no sideways scroll, rows side by side. P&M ID at 1440 px looks as before. Not checked on the real routes: the browser pane was signed out.

## 26. Traceability Workbench: audit and extension (all modules)

### What was wrong
- **The trace covered procurement and a partial sales chain.** Of the documents that link to other documents, 17 were not traced at all. Missing: Enquiry, Transit Request, Logistics Bill, DLR, Log Book, Batching Despatch, Asset Loan, Debit Note, Credit Note, Payment Request, Advance Adjustment, Bank Payout, Journal Entry, Journal Voucher (petty-cash vouchering), Budget, Sale Order Amendment and Uncertified Statement.
- **Sales documents and Contra showed as "Restricted" to every non-admin user.** The registry used permission page codes that do not exist (`og_sale_order`, `billing`, `sale_bill`, `sale_receipt`, `contra_entry`). They are fixed to the real codes in `project_guard.py`: `sale_order`, `sale_claim_bill`, `sale_certified_bill`, `sale`, `receipt`, `contra`.
- **Clicking a Claim Bill opened the Uncertified Statement page.** It now opens `sale-bill-claim/[id]`.
- **The sales money view stopped at invoiced vs received.** Claimed, certified, held (uncertified) and credit notes were missing, and credit notes were not deducted from what the client owes.
- **The procurement money view ignored debit notes and advances.** Advances paid through a Payment Request and not yet adjusted were invisible.
- **The trace showed nothing from accounting.** You could not see whether an approved document had actually posted a ledger voucher.
- **The UI only spoke about procurement.** This covered the intro, the search help and the guide. The link label "Invoice ↔ Certified" was used for every many-to-many link. The lifecycle map always drew all 13 stage columns, even for a sales-only trace.

### Backend (`erp_backend/app/modules/traceability`; originals kept in the session scratchpad)
- `registry.py`:
  - 17 new document types (`EXT_DOC_TYPES`).
  - 19 header links (`EXT_HEADER_LINKS`). Examples: Enquiry → Indent, Payment Request → BRR / Journal, Bill Payment → Payment Request, Bank Payout → Bill Payment, Credit Note → Sales Invoice, Journal Voucher → Journal Entry, recurring Journal → source Journal.
  - 6 register links (`EXT_ASSOC_LINKS`). Examples: Logistics Bill ↔ DC challans, Journal Voucher ↔ petty-cash dockets, Uncertified Statement ↔ Sale Order / Claim / Certified bills, hold release → Certified Bill.
  - 1 reference link: Journal Entry → the Sales Invoice, Purchase Bill or Receipt Billing it adjusts.
- `flow_service.py`:
  - New `_walk_ext` walker follows all of these links in both directions. Queries are batched: at most one `IN (…)` query per link per round, and only when the current frontier has documents of that type. Register queries read only the two link columns, with `DISTINCT` and `LIMIT`. The hand-written procurement rules are untouched.
  - **Sales money:** claimed and certified per order (a certified bill without an order takes its claim's order), held on the uncertified statement, credit notes, and receivable = approved invoices − approved credit notes − approved receipts.
  - **Purchase money:** debit notes, advance paid / adjusted / unadjusted per BRR, and net payable = outstanding − debit notes.
  - **Accounting:** each traced document lists the ledger vouchers it posted (voucher number, date, amount, reversed or reversal). This uses one query per document type through the unique index on `source_type, source_id`.
  - **New exceptions:** OVER_CLAIMED, CLAIM_NOT_CERTIFIED, CERTIFIED_NOT_INVOICED, UNCERTIFIED_HELD, ADVANCE_UNADJUSTED, DEBIT_NOTE, and NOT_POSTED (approved but no ledger voucher).
- Search, document detail and the type list were already generic over the registry, so they pick up the new types without changes.

### Frontend (`src/components/master/traceability`)
- `wbUtils.js`: Claim Bill route fixed. Added detail routes for 14 new types, icons for all new types, and plain names. `CHAINS` describes the procurement, sales and finance chains stage by stage. The register link label is now generic ("Through a register").
- Intro: the three numbered cards are replaced by a map of the three chains. Each stop is a stage and lists the documents traced there. The link legend folds away.
- Financials: each chain now has a **money ladder**. Every step is a bar on one scale, and the amount that has not reached that step is written beside it, so the first big gap is where money is stuck. New columns: claimed, certified, held and credit notes (sales); debit notes, advance paid and unadjusted (BRR). Narrow screens stack the bar under the label.
- Inspector: a new **Accounting** section lists the posted vouchers. Reversed and reversal vouchers are struck through. If none exist it says "Approved but not posted to the ledger".
- Lifecycle map: shows only the stages this trace reaches.
- Search: short names for every new type (`@claim`, `@jv`, `@dn`, `@cn`, `@payreq`, `@uncertified`, …). Guide copy updated.
- Documents with no page of their own (Enquiry, Bank Payout, Advance Adjustment, Sale Order Amendment) open in the inspector only.

### Scalability: indexes recommended (not created; schema changes are out of scope)
These link columns have no index, so each trace step that uses them scans the table. A migration should add plain b-tree indexes on:
`enquiry_master.indent_id`, `transit_requests.order_id`, `dc_master.transit_request_id`, `dlr_master.order_id`, `machinery_log_book.party_order_id`, `batching_plant_master.pw_order_id`, `debit_note_master.brr_id`, `bill_payment_receipt_master.journal_entry_id`, `petty_cash_journal_voucher.linked_journal_id`, `budget_master.sale_order_id`, `credit_note_master.sale_bill_id`, `logistics_bill_challans(lb_id)`, `logistics_bill_challans(dc_id)`, `petty_cash_journal_line(journal_voucher_id)`, `petty_cash_journal_line(docket_voucher_id)`, `uncertain_allocation_lines(ua_id)`, `uncertain_allocation_lines(og_sale_order_id)`, `uncertain_allocation_lines(billing_id)`, `uncertified_hold_release(ua_id)`, `uncertified_hold_release(certified_bill_id)`, `journal_entry_master(ref_bill_type, ref_bill_id)`.

### Checked / not checked
- Backend: all traceability modules import, and every link and display column exists on its model (38 types, 31 header links, 6 register links). **Not run against a database.** No local DB exists, and the app talks to the remote API, so the backend changes take effect only after they are deployed there.
- Frontend: ESLint is clean for the folder. The money ladder was checked on a temporary page with sample figures (desktop and 375 px), and the page was then removed. The real workbench was not checked with live data: that needs the backend deployed and a signed-in session.
- Nothing committed or pushed.

## 27. Traceability Workbench: indexes, search, project filter, layout, performance

### Index migration (written, not run)
`erp_backend/migrations/versions/a7d3e9c41f60_traceability_link_indexes.py`, revises the current head `f4c2a8e6b1d3`.
- **21 indexes, only on transaction tables that grow every day** and get filtered on every trace: BRB / Purchase Bill / Bill Payment / Debit Note links, Claim → Certified, Sales Invoice / Receipt Billing / Credit Note by order and invoice, uncertified-statement lines, DLR / Log Book / Batching by service order, DC by transit request, logistics-bill challans, journal reference bills, petty-cash voucher lines.
- **Skipped small master tables** (enquiry, transit request, budget, hold release, voucher header). There an index costs more on writes than it saves on reads.
- **Partial indexes** (`WHERE col IS NOT NULL`) on nullable links, so rows that don't use the link take no space.
- Built with `CREATE INDEX CONCURRENTLY IF NOT EXISTS` (same style as `7b2e9d41c3a8`), so tables stay writable and a re-run is harmless. The downgrade drops them the same way.
- Every table and column name was checked against the models.

### Search (`WorkbenchSearch.jsx`; previous version kept as `WorkbenchSearch.v1.jsx`)
- **One wide panel instead of a narrow dropdown plus a 38-option type dropdown.** The "Look in" rail lists all documents, items on indents, then the procurement, sales and finance chains with their types. While you type, each type shows how many matches it has.
- **Results line up in columns** (number, status, date, project and party) once the panel is wide enough, and stack on phones. The match is highlighted.
- **Nothing typed:** only your recent traces, plus a short how-to. No wall of 100+ "latest" rows.
- **All types:** up to 8 matches per type, with a "Show all" link that narrows to that type.
- **One type:** loads 20 at a time; older entries load as you scroll. The server gets `beforeId` (keyset on the primary key, never OFFSET), so page 50 costs the same as page 1.
- **Party search:** typing a party name now also finds that party's documents (for document types that store a party).
- **Keys:**
  - `/` from anywhere focuses the search
  - ↑ ↓ and PageUp / PageDown move through results
  - Enter traces the highlighted result
  - Alt+↑ / Alt+↓ changes the "Look in" type
  - `@type` picks a type (`@claim`, `@jv`, …)
  - Esc closes the panel
- **Failed search:** shows a "Try again" link instead of an empty list.
- **Phones:** the rail opens from the type button.

### Project filter (`ProjectFilter.jsx`, new)
- Replaces the native dropdown with a searchable list: type a project code or name, see your recently used projects first, use the keyboard, clear with one click.
- It filters the workbench only. It does not change the project selected for the rest of the app (the existing `ProjectSelectPopup` does that, so it was not reused).

### Layout and screens
- **Trace header:** one white bar showing the start document, a Lineage / Full flow switch, the issues button (opens Exceptions), Refresh and Copy link.
- **Stage rail:** replaces the row of colour chips. It shows the stages this trace reaches, in business order; a click jumps to the first document at that stage.
- **Document flow tree** (`FlowTree.jsx`; previous version kept as `FlowTree.v1.jsx`):
  - scrolls inside its own frame with a sticky header, so the page does not grow with the flow
  - at more than 120 rows it draws only the rows on screen (a 358-document test flow kept 27 to 38 rows in the page)
  - filter box (number, type, party, status) that keeps each match's parents
  - collapse all / expand all
  - keys: ↑ ↓ PageUp PageDown Home End, ← → to collapse / expand or go to the parent, Enter to open
- **Inspector:** a side panel from 1280 px up. Below that it slides in from the right when you click or press Enter on a row; arrow keys alone don't open it.
- **Exceptions** (`ExceptionsPanel.jsx`; previous version kept as `.v1.jsx`):
  - issues are grouped under their document, worst first; flow-wide notes come last
  - the repeated document-number prefix is removed from each message
  - severity filter as a segmented switch; no capitalised labels
- **Smart Guide:** hover tips no longer open over an open list. An element marked `data-guide-quiet="true"` suppresses them. This is a generic two-line change; Smart Guide is used on two pages.

### API calls
- **Document details:** one shared cache across the side and slide-in inspectors (300 entries), with in-flight de-duplication. Fetching waits 160 ms, so holding an arrow key through the tree fetches only the row you stop on. A failed load shows "Try again".
- **Traces:** the last 12 are kept for 2 minutes. Stepping back along the trail or switching Lineage / Full flow and back is instant. "Refresh" forces a fresh trace and fresh details.
- **Context** (projects and document types): fetched once per 10 minutes, not on every visit.

### Checked
- **Frontend lint:** clean for the traceability folder and Smart Guide.
- **Backend:** imports pass. The paged search SQL compiles for Postgres as `WHERE … AND id < :beforeId ORDER BY id DESC LIMIT 20`. Migration table and column names were checked against the models.
- **On a temporary page with sample data** (removed afterwards), at 1440 px, about 800 px and 375 px:
  - search grouping, party match, `@claim`, scroll paging (20 → 40, then "All 40 shown")
  - project picker
  - trace header and stage rail
  - slide-in inspector
  - exceptions grouping
  - 358-row windowing and the filter
  - no sideways page scroll at 375 px
- **Not checked:** the real workbench with live data. The backend changes and the migration must be deployed to the API server first, and the browser pane was not signed in.
- Nothing committed or pushed. The migration has not been run.

## 28. Traceability Workbench: "/" clash, Clear, feature list, flow-table columns

- **"/" opened the command palette instead of the search.** The app already binds `/` globally (`shortcuts.config.js` "search"): it focuses the page's search box marked `data-shortcut-focus="search"`, and opens the palette only when there is none. The workbench had its own `/` listener and no such mark, so both fired and the palette won. Fix: my listener is removed and the workbench search is marked as this page's search box, so the global `/` now focuses it. No other element on this page carries that mark (only `SearchSection` on list pages does).
- **Alt+↑ / Alt+↓ removed from the search.** Across the app Alt+↓ means "open this list" (selects, dates). Using it to switch the search type contradicted that. `@type` and the Look-in list cover type switching. The tree's own keys (arrows, Home / End, PageUp / PageDown, Enter) only act while the tree is focused, and the global shortcuts never bind them plainly, so there is no clash. Browser back / forward follows each trace and Clear, as before.
- **Clear:** a button next to the project filter, shown only when there is something to clear. It empties the search box and type, resets the project to all, closes the trace and returns to the start page. It goes through the router, so browser Back returns to the trace. The tree's filter and collapsed rows now reset for each new trace.
- **Start page:** eight short points under the title, each a feature and why it helps:
  - trace both ways
  - lineage or full flow
  - quantities
  - money ladder
  - exceptions
  - accounting vouchers
  - inspect and jump
  - share the exact trace
- **Flow table columns:**
  - **Cause of the breakage:** the Party / Project column was hidden with CSS below 2xl screens. The app-wide drag-to-resize still counted its header, so every column to the right got the wrong width and collapsed on drag.
  - **Fix:** every column is always rendered. The table uses a fixed layout with a column list (Document takes the leftover width, at least 300 px; the others are fixed). Each cell clips with "…" instead of spilling over, and the header and body have visible column separators.
  - **Checked by dragging:** Link from parent went 132 → 222 px and Document 300 → 240 px, with header and body widths identical. The shared DataTable used by Timeline already resized correctly.
- **Checked:** on temporary pages with sample data. Clear resets the type, the text and the project, then hides itself. The `/` path was checked in code only: the global shortcut layer runs in the signed-in layout, which the test page sits outside. Lint is clean. Nothing committed.
- **Leftover:** an empty folder `src/app/tmp-trace-tl/` remains. The safety check would not let me delete it while it was my working folder. It holds no page, so it serves nothing.

## 29. Traceability Workbench: start page header

- **Centred header is back.** In place of the old generic fork icon there is a small drawing specific to this page: one document in focus (filled PM blue) with the document it came from on the left and two that followed it branching to the right. That is exactly what a trace shows.
- **Motion:** the connecting lines draw in once when the page opens (about one second in all), and stay still for users who turn on reduced motion.
- **Text:** the title "Traceability Workbench" (21 px, ink `#1c3a5e`) with a one-paragraph explanation, and a "Press / to start searching" hint. The hint is hidden on phones, which have no "/" key.
- **Layout:** a soft divider separates the header from the eight feature points and the chain map below, which are unchanged.
- **Checked:** about 800 px and 375 px wide with no sideways scroll. The lines were confirmed fully drawn after the animation. Lint is clean, and the temporary page file was removed (its empty folder `src/app/tmp-trace-tl/` is still there). Nothing committed.

## 30. Tables: block selection now clears when you click outside

- **Bug:** a selected block (for example two Qty cells, with the Sum / Avg bar showing) was cleared only when the cursor moved into another field. A click on empty page space, a side panel, a heading or a card moves the focus nowhere, so no event cleared it. The block, the status bar and the copy outline stayed until the next click inside a field. The same happened after selecting whole lines by clicking Sl No.
- **Fix** (`components/erp-grid/gridKeyboard.js`, `handleGridMouseDown`): a left-click that is not on a table cell now clears the block and the copy outline. These clicks keep it:
  - the table's right-click menu and the selection status bar (they act on the block)
  - the selected table's own headings (column resize / sort)
  - a scrollbar of a scrolling area
  The clipboard is untouched, so anything copied can still be pasted. Clicks inside a table work as before (click, Shift+click, drag, Sl No).
- **Copy / paste / undo checked** on a temporary table with the app's real keyboard layer (FormKeyboard and GridTools), removed afterwards:
  - **Copy:** selecting 2 lines × 2 columns put `100.000⇥Use A` / `5.000⇥Use To E F` on the clipboard as tab-separated rows (Excel reads them as columns), marked the 4 copied cells, and showed "2 lines × 2 columns".
  - **Paste:** that block into line 3 filled Qty and Use To. The second line was reported "not pasted (this table cannot add more lines)" because the test table had no Add Line button.
  - **Undo:** ⌘Z restored line 3.
  - **Right-click menu:** Cut, Copy, Copy with headings, Paste, Fill down, Clear cells, line actions, Select line / all, Undo / Redo. The block stays selected while the menu is open.
  - **Outside clicks:** clicking empty space, or the side panel after a Sl No line selection, cleared the block and the status bar. Clicking a heading kept it.
- **Not checked:** the real ⌘C / Ctrl+C key in the browser pane. Its simulated key press does not fire the browser's copy command, so the copy and paste handlers were tested with real clipboard events instead. The Copy item in the right-click menu goes through the browser's clipboard permission, which the test pane does not grant. Lint is clean. Nothing committed.

## 31. Tables: Ctrl/⌘ + C, X, V from the keyboard

The right-click Copy worked but the keys did not. The menu writes to the clipboard directly; the keys only waited for the browser's copy event, which failed in three ways:

1. **A click on a cell with no field to type in** (plain text, read-only or disabled value, like Item Code or Qty on an edit screen) selected the cell, but the cursor stayed on the page body. The copy handler required the cursor inside the table, so it ignored the key. Ctrl+X, Ctrl+V and Esc never reached the table either.
2. **Safari sends no copy event** when no text is selected, which is always the case for a cell block.
3. **The key check used only the physical key position** (`e.code === "KeyC"`). On Dvorak, Colemak and other non-US layouts ⌘C is a different physical key, and some remote desktops and browsers leave that value empty. In the test pane it was empty, so nothing happened.

**Fix** (`components/erp-grid/gridKeyboard.js`):
- **Clicking a cell with no usable field** now gives the table itself keyboard focus. Clicks on a button, link or field inside the cell keep their own focus.
- **Ctrl/⌘ + C / X with a block selected** (or the table focused: a Sl No line, a field-less cell) now use the same path as the right-click menu. That writes to the clipboard directly, falling back to the copy event if the browser refuses.
- **Ctrl/⌘ + V with the table focused** uses the menu's paste. Inside a field, the field's own paste event still runs (`handleGridPaste`).
- **One cell with nothing highlighted:** ⌘C copies the whole cell, as in Excel. With part of the text highlighted, the browser's own copy of just that text is used.
- **Key matching:** C, X, V, D (fill down) and A (select all lines) are matched by the letter typed or the physical key. Alt+Shift+D stays on the physical key, because on a Mac Option changes the letter.
- **The copy event handler** also accepts a block whose cursor is on the page body.

**Checked with real key presses** on a temporary table mixing plain-text and editable cells (with the app's FormKeyboard), removed afterwards:
- **Plain-text block, ⌘C:** `312⇥SCREW DRIVER` / `309⇥Wash Basin Pipe`, 4 cells outlined, "Copied 2 lines × 2 columns". The pane refused direct clipboard access, so this also proved the copy-event fallback works.
- **Editable block, ⌘C:** `100.000⇥Use A` / `5.000⇥Use To E F`.
- **⌘X:** 4 cells emptied, "Cut 4 cells". **⌘Z:** values back.
- **Sl No line, ⌘C:** `2⇥309⇥Wash Basin Pipe⇥5.000⇥Use To E F`, 1 line × 5 columns.
- **Single cell:** nothing marked copies `100.000`; part marked leaves it to the browser.

**Not checked:** reading the clipboard for ⌘V when the table itself has focus. The test pane does not grant clipboard read. Paste inside a field was checked earlier (section 30). Lint is clean. Nothing committed.
