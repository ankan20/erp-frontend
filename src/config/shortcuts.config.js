// Keyboard shortcuts — the single list of every shortcut in the ERP.
//
// The shortcut engine (components/shortcuts/ShortcutProvider.jsx), the quick
// help sheet and the guide page (/shortcuts) all read this file, so a key
// changed here changes everywhere.
//
// keys     : one or more key combinations. "Ctrl" also means "Cmd" on a Mac.
// target   : the `data-shortcut` name(s) of the button this shortcut presses,
//            first one found wins. The button's own disabled state and
//            confirmation dialog are respected — a shortcut never does more
//            than a mouse click on that button would.
// typing   : false = ignored while the cursor is inside a text box.
// nearest  : true = when the page has several such buttons, press the one in
//            the section the cursor is in, and leave the cursor where it is.
// example  : shown on the guide page.
// macControl: on a Mac use the real Control key (⌃), not Cmd — for keys whose
//            Cmd version belongs to the browser / system (Cmd+Q quits).
//
// Mac: "Ctrl" means Cmd (⌘) and "Alt" means Option (⌥) everywhere else; the key
// captions (components/shortcuts/Kbd.jsx) show the Mac symbols on a Mac.

// category : the four headings of the guide — global navigation, form shortcuts,
//            table / grid shortcuts and component navigation.
export const SHORTCUT_CATEGORIES = [
  { id: "nav", title: "Global navigation" },
  { id: "form", title: "Form shortcuts" },
  { id: "grid", title: "Table / grid shortcuts" },
  { id: "component", title: "Component navigation" },
];

export const SHORTCUT_GROUPS = [
  { id: "global", category: "nav", title: "Everywhere", note: "Work on every page." },
  { id: "list", category: "nav", title: "List pages", note: "Pages that show a table of records (Indent list, Order list…)." },
  { id: "record", category: "nav", title: "Opened record", note: "While viewing a saved record (detail page)." },
  {
    id: "deep",
    category: "nav",
    title: "360 view (vendor / ledger / item)",
    note: "The page that opens from “/v name” or “/i name” in the search box.",
  },
  { id: "form", category: "form", title: "Create / edit forms", note: "While filling a new entry or editing a draft." },
  {
    id: "fields",
    category: "form",
    title: "Moving between fields",
    note: "In every create / edit form (a screen with Save or Save Draft). Works like Tally: Enter takes you forward.",
  },
  { id: "approval", category: "form", title: "Approval", note: "On a record that is waiting for your approval." },
  {
    id: "grid",
    category: "grid",
    title: "Item tables (grid)",
    note: "Any table of line items you are filling (Indent items, Order items, Bill lines…). Works like Excel.",
  },
  {
    id: "grid-block",
    category: "grid",
    title: "Selecting, copying and pasting cells",
    note: "Copy to and from Excel keeps rows and columns. Amounts keep 2 decimals and quantities 3 — pasted values follow the same rules as typed ones.",
  },
  {
    id: "select",
    category: "component",
    title: "Searchable drop-downs (Item, Vendor, Ledger, Project…)",
    note: "The field looks like a text box: put the cursor in it and type.",
  },
  { id: "date", category: "component", title: "Date fields", note: "Any date box." },
  { id: "note", category: "component", title: "Note / description boxes", note: "Boxes with the ⤢ sign that open a bigger editor." },
  { id: "dialog", category: "component", title: "Pop-ups and confirmations", note: "Whenever a pop-up window is open." },
  {
    id: "picker",
    category: "component",
    title: "Item-selection pop-ups",
    note: "Select Order Items, Select Service Order Items, GRN / SRN items, Terms, Certified bills.",
  },
];

export const SHORTCUTS = [
  // ── Everywhere ────────────────────────────────────────────────────────────
  {
    id: "palette",
    group: "global",
    keys: ["Ctrl+K"],
    label: "Search / command box",
    description:
      "Opens one box to find a page, start a new entry, a vendor / ledger, an item, or a document by its number.",
    example: "Press Ctrl+K, type “indent”, press Enter → Indent list opens. Type “new indent” → new Indent form.",
  },
  {
    id: "go",
    group: "global",
    keys: ["G"],
    typing: false,
    label: "Go to a page (G + page code)",
    description: "Press G, then the two-letter page code. A small hint box shows the codes while you type.",
    example: "G then I N → Indent list.  G then G R → GRN list.  G then S L → Sale bills.",
  },
  {
    id: "new",
    group: "global",
    keys: ["N"],
    typing: false,
    label: "New entry (N + page code)",
    description: "Press N, then the two-letter page code, to open the create form of that page.",
    example: "N then I N → new Indent.  N then P R → new Material Order.  N then J E → new Journal.",
  },
  {
    id: "tcode",
    group: "global",
    keys: ["Ctrl+/"],
    label: "Jump to the T-code box",
    description: "Puts the cursor in the T. Code box at the top. Type a code and press Enter.",
    example: "Ctrl+/ then type IN01 and Enter → Indent list.  IN02 → new Indent.",
  },
  {
    id: "guide",
    group: "global",
    keys: ["F1"],
    label: "Open the guide for this page",
    description: "Opens the guide for the page you are on: overview, steps, fields, statuses, FAQ and shortcuts. Press F1 again to close it.",
    example: "On the Indent list press F1 → the Indent guide opens. Works even while typing in a field.",
  },
  {
    id: "help",
    group: "global",
    keys: ["?"],
    label: "Show shortcut help",
    description: "Opens the quick list of shortcuts. The full guide is on the Keyboard Shortcuts page.",
    example: "Press ? (Shift + /) when the cursor is not in a text box.",
  },
  {
    id: "sidebar",
    group: "global",
    keys: ["Alt+M"],
    target: ["sidebar"],
    label: "Open / close the side menu",
    description: "Expands or collapses the left menu.",
    example: "Alt+M → menu opens. Alt+M again → menu closes.",
  },
  {
    id: "quick-task",
    group: "global",
    keys: ["Alt+Q"],
    target: ["quick-task"],
    label: "My tasks (quick add)",
    description: "Opens the round task button at the bottom right: add a task, tick tasks done, open the full list.",
    example: "Alt+Q, type “Call vendor”, press Enter → task added.",
  },

  // ── List pages ────────────────────────────────────────────────────────────
  {
    id: "create",
    group: "list",
    keys: ["Alt+N"],
    target: ["create"],
    label: "Create new",
    description: "Presses the Create / New button of the list you are on.",
    example: "On the Indent list press Alt+N → new Indent form opens.",
  },
  {
    id: "search",
    group: "list",
    keys: ["/"],
    typing: false,
    label: "Search in this list",
    description: "Puts the cursor in the “Contain Search” box. Type and press Enter to filter.",
    example: "Press /, type “cement”, press Enter → only rows containing cement stay.",
  },
  {
    id: "rows",
    group: "list",
    keys: ["↑", "↓", "Enter"],
    display: true,
    label: "Move in the table and open a row",
    description: "Arrow keys move the highlighted row. Enter opens the highlighted record.",
    example: "Press ↓ three times, then Enter → the third record opens.",
  },

  // ── Forms ─────────────────────────────────────────────────────────────────
  {
    id: "save",
    group: "form",
    keys: ["Ctrl+S"],
    target: ["draft", "save"],
    label: "Save as draft / Save",
    description: "Presses Save as Draft. On forms without a draft (masters) it presses Save.",
    example: "Fill the Indent form, press Ctrl+S → “Save Draft?” appears, press Ctrl+Enter to confirm.",
  },
  {
    id: "submit",
    group: "form",
    keys: ["Ctrl+Enter"],
    target: ["confirm", "submit", "save", "primary"],
    label: "Submit / confirm",
    description:
      "Presses Submit on the form. If a confirmation pop-up is open, it presses its Continue / Confirm button instead.",
    example: "Open a draft Indent, press Ctrl+Enter → “Submit Indent?” appears, press Ctrl+Enter again → submitted.",
  },
  {
    id: "edit",
    group: "form",
    keys: ["F2"],
    target: ["edit"],
    label: "Edit / cancel edit",
    description: "Presses the Edit button. Press again to cancel editing.",
    example: "Open a draft, press F2 → fields become editable.",
  },

  {
    id: "addRow",
    group: "form",
    keys: ["Alt+I"],
    target: ["add-row"],
    nearest: true,
    label: "Add a row (line item)",
    description:
      "Presses Add Row of the item table you are working in. The cursor stays where it is; press Tab to reach the new row.",
    example: "While filling Indent items press Alt+I → a new empty row is added.",
  },

  {
    id: "panel",
    group: "global",
    keys: ["Alt+P"],
    target: ["panel"],
    label: "Hide / show the left panel",
    description:
      "On every page with a details panel beside a table (Indent, Order, GRN, GIN, SRN, BRR, Sale Order, Bills, Vouchers, Notes, Challans…): hides the panel so the table gets the full width; press again to bring it back. Also the small panel button (hover shows Alt+P). When the page is narrow (phone, split view, menu open on a small screen) the panel sits above the table instead and this key has nothing to hide.",
    example: "Order with many columns: Alt+P → the table uses the whole width; Alt+P again → panel back.",
  },
  {
    id: "suggest",
    group: "form",
    keys: ["Ctrl+Q"],
    // Mac: Cmd+Q quits the browser and cannot be blocked, so this one is the
    // real Control key there (⌃Q)
    macControl: true,
    target: ["suggest"],
    nearest: true,
    label: "History / suggestions for this row",
    description:
      "Opens the history of the item or line the cursor is in: earlier rates, vendors, quantities received or billed, stock. Also works while approving. Same as the clock icon in the row.",
    example: "In a Purchase Order, click in the Rate box of a row and press Ctrl+Q → the last 10 approved orders of that item.",
  },

  // ── Opened record ─────────────────────────────────────────────────────────
  {
    id: "delete",
    group: "record",
    keys: ["Alt+Delete"],
    target: ["delete"],
    label: "Delete / delete request",
    description: "Presses the Delete button. Nothing is deleted until you confirm in the pop-up.",
    example: "Open an Indent, press Alt+Delete → the delete pop-up opens.",
  },
  {
    id: "history",
    group: "record",
    keys: ["Alt+H"],
    target: ["history"],
    label: "View history",
    description: "Opens the approval history / timeline of the record.",
    example: "Open an Order, press Alt+H → history panel opens. Esc closes it.",
  },
  {
    id: "print",
    group: "record",
    keys: ["Ctrl+P"],
    target: ["print"],
    passThrough: true,
    label: "Print",
    description: "Presses the Print button of the record. On pages without it, the browser print opens.",
    example: "Open a Sale Bill, press Ctrl+P → the bill print view opens.",
  },
  {
    id: "download",
    group: "record",
    keys: ["Ctrl+Shift+S"],
    target: ["download"],
    label: "Download",
    description: "Presses the Download button of the record.",
    example: "Open a GRN, press Ctrl+Shift+S → the file downloads.",
  },
  {
    id: "preview",
    group: "record",
    keys: ["Alt+V"],
    target: ["preview"],
    label: "Preview the document",
    description: "Presses the eye button: shows the document in a pop-up on this page, with the same download and print options. Press it again to close.",
    example: "Open an Indent, press Alt+V → its print page opens in a pop-up.",
  },
  {
    id: "copy",
    group: "record",
    keys: ["Alt+C"],
    target: ["copy", "copy-from"],
    label: "Copy record / copy from",
    description:
      "On a saved record: opens a new entry filled with the same details. On a new form: opens “Copy from…” to pick an earlier record.",
    example: "Open an old Indent, press Alt+C → new Indent with the same items.",
  },
  {
    id: "list",
    group: "record",
    keys: ["Alt+L"],
    target: ["home"],
    label: "Go to the list",
    description: "Goes to the list of the record you are in. On a list, goes to your home page.",
    example: "Inside an Indent press Alt+L → Indent list.",
  },
  {
    id: "back",
    group: "record",
    keys: ["Alt+ArrowLeft"],
    keyLabels: ["Alt+←"],
    typing: false,
    target: ["back"],
    passThrough: true,
    label: "Go back",
    description: "Goes to the page you came from. If you opened the page from a link, goes one step up in its module.",
    example: "Opened a GRN from an Order? Alt+← takes you back to that Order.",
  },

  // ── Approval ──────────────────────────────────────────────────────────────
  {
    id: "approve",
    group: "approval",
    keys: ["Alt+A"],
    approval: "approve",
    label: "Approve",
    description: "Opens the approval pop-up with Approve selected. Nothing is approved until you confirm.",
    example: "Alt+A → press 1 to pick the first comment → Ctrl+Enter → Ctrl+Enter again to confirm.",
  },
  {
    id: "reback",
    group: "approval",
    keys: ["Alt+B"],
    approval: "reback",
    label: "Reback (send back)",
    description: "Opens the approval pop-up with Reback selected.",
    example: "Alt+B → press 2 (“Requires clarification”) → Ctrl+Enter → Ctrl+Enter.",
  },
  {
    id: "reject",
    group: "approval",
    keys: ["Alt+X"],
    approval: "reject",
    label: "Reject",
    description: "Opens the approval pop-up with Reject selected.",
    example: "Alt+X → press 1 → Ctrl+Enter → Ctrl+Enter.",
  },
  {
    id: "option",
    group: "approval",
    keys: ["1 – 9"],
    display: true,
    label: "Pick a ready-made comment",
    description: "In the approval pop-up, number keys choose a comment from the list. The last number is “Other” (type your own).",
    example: "After Alt+A press 1 → “Verified and approved” is selected.",
  },

  // ── Pop-ups ───────────────────────────────────────────────────────────────
  {
    id: "confirm",
    group: "dialog",
    keys: ["Ctrl+Enter"],
    display: true,
    label: "Confirm / Continue",
    description: "Presses the main button of the pop-up (Continue, Confirm, Save).",
    example: "“Save Draft?” pop-up → Ctrl+Enter = Continue.",
  },
  {
    id: "close",
    group: "dialog",
    keys: ["Esc"],
    display: true,
    label: "Close / cancel",
    description: "Closes the pop-up without doing anything.",
    example: "Opened the delete pop-up by mistake? Press Esc.",
  },
  {
    id: "previewZoom",
    group: "dialog",
    keys: ["Ctrl+＋", "Ctrl+−", "Ctrl+0"],
    display: true,
    label: "Zoom the document preview",
    description: "In the document preview (eye button): bigger, smaller, back to 100%. Ctrl with the mouse wheel does the same.",
    example: "Alt+V on an Order, then Ctrl and + → the document gets bigger.",
  },

  // ── Moving between fields (components/shortcuts/FormKeyboard.jsx) ─────────
  {
    id: "fieldNext",
    group: "fields",
    keys: ["Enter"],
    display: true,
    label: "Next field",
    description:
      "Moves to the next field you can fill, skipping read-only ones. On the last field the cursor goes to the Save Draft / Save button — Enter there saves (the confirmation still opens).",
    example: "Indent: type the date, Enter → Project, Enter → Remarks… Enter on the last field → Save Draft button.",
  },
  {
    id: "fieldPrev",
    group: "fields",
    keys: ["Shift+Enter"],
    display: true,
    label: "Previous field",
    description: "Goes back one field.",
    example: "Typed a wrong vendor? Shift+Enter returns to the Vendor field.",
  },
  {
    id: "fieldSections",
    group: "fields",
    keys: ["Ctrl+↑", "Ctrl+↓", "Ctrl+Home", "Ctrl+End"],
    display: true,
    label: "Jump between sections",
    description:
      "Ctrl+↑ / Ctrl+↓ go to the first field of the previous / next section of the form (Category, Party, Order…); Ctrl+Home / Ctrl+End to the first / last field. In item tables these keys keep their table meaning.",
    example: "In Shipping To, Ctrl+↑ → first field of Category.",
  },
  {
    id: "fieldTabWrap",
    group: "fields",
    keys: ["Tab", "Shift+Tab"],
    keyLabels: ["Tab"],
    display: true,
    label: "Tab stays in the form",
    description:
      "Tab after the last button goes back to the first field (Shift+Tab the other way), so the cursor never leaves the form for the page header, side menu or browser bar.",
    example: "Tab from Submit → first field of the form.",
  },
  {
    id: "fieldEditKeys",
    group: "fields",
    keys: ["F2", "Ctrl+A", "Ctrl+Backspace", "Shift+Home", "Shift+End"],
    display: true,
    label: "Edit a value without retyping",
    description:
      "Arriving in a field with Enter / Tab selects its value (typing replaces it, like Tally). F2 keeps the value and puts the cursor at the end. Ctrl+A selects all, Ctrl+Backspace / Ctrl+Delete delete one word (⌥⌫ on a Mac), Shift+Home / Shift+End select to the start / end, Ctrl+Z undoes your typing.",
    example: "Rate 450 → F2 → type 0 → 4500.",
  },
  {
    id: "fieldTab",
    group: "fields",
    keys: ["Tab", "Shift+Tab"],
    display: true,
    label: "Next / previous (also buttons)",
    description: "Like Enter, but also stops on buttons and icons (history, attach, delete row).",
    example: "Tab from Qty reaches the history (clock) button of the row.",
  },
  {
    id: "fieldUndo",
    group: "fields",
    keys: ["Esc"],
    display: true,
    label: "Undo the change of this field",
    description: "Puts back the value the field had when you entered it. In a pop-up, Esc closes the pop-up instead.",
    example: "Changed the rate from 450 to 4500 by mistake → Esc → 450 again.",
  },
  {
    id: "fieldHistory",
    group: "fields",
    keys: ["Ctrl+Z", "Ctrl+Y"],
    keyLabels: ["Ctrl+Z", "Ctrl+Y", "Ctrl+Shift+Z"],
    display: true,
    label: "Undo / redo changes",
    description:
      "Takes back the last finished change on this screen — a typed value, a drop-down pick, a saved note, or a whole paste / fill / clear in a table — one step at a time, and goes to that field. Ctrl+Y (or Ctrl+Shift+Z) redoes it. While you are still typing in a field, Ctrl+Z first undoes your typing as usual.",
    example: "Picked the wrong vendor and moved on → Ctrl+Z → old vendor back, cursor in the Vendor field.",
  },
  {
    id: "fieldHints",
    group: "fields",
    keys: ["?"],
    display: true,
    label: "Key hints bar",
    description:
      "A slim bar at the bottom shows the keys for the field you are in (form, table, drop-down, date). Hide it with its ✕; switch it back on in the quick help (?).",
    example: "Click a Qty cell → the bar shows Enter, ↑ ↓, Ctrl+D, Alt+R…",
  },
  {
    id: "fieldLongText",
    group: "fields",
    keys: ["Alt+Z"],
    display: true,
    label: "See / edit long text",
    description:
      "Any field or table cell whose text does not fit shows “…” and keeps its size. Hover it (or put the cursor in it) to see the full text; Alt+Z opens it in a window — editable in edit mode (Ctrl+Enter saves), read-only in view mode.",
    example: "Long item description in a table: click the cell, Alt+Z → full text, Esc closes.",
  },
  {
    id: "fieldFirstFocus",
    group: "fields",
    keys: ["—"],
    display: true,
    label: "Cursor starts in the first field",
    description: "On a new-entry screen the cursor is already in the first field, so you can start typing at once.",
    example: "N then I N → new Indent opens with the cursor in its first field.",
  },
  {
    id: "fieldError",
    group: "fields",
    keys: ["Ctrl+S", "Ctrl+Enter"],
    display: true,
    label: "Jump to the missing field",
    description: "If saving stops because something is missing or wrong, the cursor goes to the first such field.",
    example: "Ctrl+S with no vendor chosen → message, cursor in the Vendor field.",
  },

  // ── Item tables (components/erp-grid/gridKeyboard.js) ─────────────────────
  {
    id: "gridEnter",
    group: "grid",
    keys: ["Enter", "Shift+Enter"],
    display: true,
    label: "Next / previous cell",
    description:
      "Moves along the line, then to the next line. Enter after the last cell of a filled last line adds a new line (same as Add Row). On an empty last line the cursor leaves the table.",
    example: "Item → Enter → Qty → Enter → Use To → Enter → new line opens with the cursor on Item.",
  },
  {
    id: "gridUpDown",
    group: "grid",
    keys: ["↑", "↓"],
    display: true,
    label: "Same column, line above / below",
    description: "Read-only cells and total rows are skipped.",
    example: "In Qty of line 3, ↓ → Qty of line 4.",
  },
  {
    id: "gridLeftRight",
    group: "grid",
    keys: ["←", "→"],
    display: true,
    label: "Cell to the left / right",
    description: "Moves when the cursor is at the start / end of the text (or the whole value is selected); otherwise it moves inside the text.",
    example: "Just arrived in Qty (value selected) → → goes to Rate.",
  },
  {
    id: "gridPage",
    group: "grid",
    keys: ["PageUp", "PageDown"],
    display: true,
    label: "10 lines up / down",
    description: "Same column, ten lines at a time (long Bills, BOQs).",
    example: "In Qty of line 2, PageDown → Qty of line 12.",
  },
  {
    id: "gridMenu",
    group: "grid",
    keys: ["Shift+F10"],
    display: true,
    label: "Table menu",
    description:
      "Cut, Copy, Copy with headings, Paste, Fill down, Clear, Add / Duplicate / Remove line, Select line, Select all, Undo, Redo — with ↑ ↓ and Enter. Right-click opens the same menu; Shift + right-click opens the browser's own menu.",
    example: "Select Qty of lines 1–3, Shift+F10, ↓ to Fill down, Enter.",
  },
  {
    id: "gridDuplicate",
    group: "grid",
    keys: ["Alt+Shift+D"],
    display: true,
    label: "Duplicate the line",
    description: "Copies every value of the line into a new line at the end; the cursor goes to the new line. Ctrl+Z undoes the values.",
    example: "Same item for two locations: Alt+Shift+D, then change Use To.",
  },
  {
    id: "gridSelectAll",
    group: "grid-block",
    keys: ["Ctrl+A"],
    display: true,
    label: "Select the whole table (press twice)",
    description: "First press selects the text of the cell; the second press selects all lines — then Ctrl+C copies the whole table for Excel.",
  },
  {
    id: "gridStatus",
    group: "grid-block",
    keys: ["Shift+↓"],
    display: true,
    label: "Totals of the selection",
    description:
      "Selecting two or more cells shows a status bar at the bottom: lines × columns, and Sum / Avg / Min / Max of the numbers (item codes such as 001 are not counted).",
    example: "Shift+↓ over Qty of 3 lines → Sum 39.75 · Avg 13.25 · Min 7.50 · Max 20.25.",
  },
  {
    id: "gridEdges",
    group: "grid",
    keys: ["Ctrl+↑", "Ctrl+↓", "Ctrl+Home", "Ctrl+End"],
    display: true,
    label: "First / last line, first / last cell",
    description: "Jumps to the first or last line in the same column, or to the very first / last cell of the table.",
    example: "Ctrl+↓ in Qty → Qty of the last line.",
  },
  {
    id: "gridAddRow",
    group: "grid",
    keys: ["Alt+I"],
    display: true,
    label: "Add a line",
    description: "Adds a line to the table you are in (same as Add Row).",
    example: "Alt+I → empty line at the bottom.",
  },
  {
    id: "gridRemoveRow",
    group: "grid",
    keys: ["Alt+R"],
    display: true,
    label: "Remove this line",
    description: "Presses the delete (bin) button of the line the cursor is in. The cursor stays on the same line number.",
    example: "Cursor anywhere in line 4, Alt+R → line 4 removed.",
  },
  {
    id: "gridEdit",
    group: "grid",
    keys: ["F2"],
    display: true,
    label: "Edit the cell",
    description: "Puts the cursor at the end of the value to change it (in a table F2 does not cancel the form edit).",
    example: "In Rate 450, F2 then type 0 → 4500.",
  },
  {
    id: "gridEsc",
    group: "grid",
    keys: ["Esc"],
    display: true,
    label: "Undo the cell change",
    description: "Puts back the value the cell had when you entered it.",
    example: "Typed 1000 instead of 100 → Esc → 100.",
  },
  {
    id: "gridSelect",
    group: "grid-block",
    keys: ["Shift+↑", "Shift+↓", "Shift+←", "Shift+→"],
    display: true,
    label: "Select a block of cells",
    description: "Marks cells in blue. Also: drag over cells with the mouse, Shift+click a cell, or click the Sl No cell to select the whole line (Shift+click another Sl No for several lines).",
    example: "In Qty of line 1, Shift+↓ ↓ → Qty of lines 1–3 selected.",
  },
  {
    id: "gridCopy",
    group: "grid-block",
    keys: ["Ctrl+C", "Ctrl+X"],
    display: true,
    label: "Copy / cut cells",
    description: "Copies the selected block as rows and columns (paste into Excel, or back into a table). A dashed outline marks what was copied until you paste or press Esc. Cut also empties the cells you can edit.",
    example: "Select lines 1–5 by their Sl No, Ctrl+C, open Excel, Ctrl+V.",
  },
  {
    id: "gridPaste",
    group: "grid-block",
    keys: ["Ctrl+V"],
    display: true,
    label: "Paste rows and columns",
    description:
      "Pastes from Excel or another table starting at the cursor. Columns copied from Excel go into the editable columns from there to the right (read-only columns are skipped); new lines are added when needed. Items / vendors are matched by name or code. One value pasted on a selected block fills every cell.",
    example: "Copy “Item | Qty” for 20 lines in Excel, click Item of line 1, Ctrl+V → 20 lines filled.",
  },
  {
    id: "gridFill",
    group: "grid-block",
    keys: ["Ctrl+D"],
    display: true,
    label: "Fill down",
    description: "Copies the top value of the selected block into the cells below it. With one cell selected, copies the value of the line above.",
    example: "Use To of line 1 = Store; select Use To of lines 1–8, Ctrl+D → all Store.",
  },
  {
    id: "gridClear",
    group: "grid-block",
    keys: ["Delete"],
    display: true,
    label: "Clear the selected cells",
    description: "Empties the editable cells of the block (read-only cells stay).",
    example: "Select Qty of lines 2–4, Delete.",
  },
  {
    id: "gridUndo",
    group: "grid-block",
    keys: ["Ctrl+Z", "Ctrl+Y"],
    display: true,
    label: "Undo paste / fill / clear",
    description: "A paste, fill down, cut or clear is one undo step: Ctrl+Z puts every cell back (Ctrl+Y redoes). While typing in a cell, Ctrl+Z undoes your typing as usual.",
    example: "Pasted into the wrong lines → Ctrl+Z.",
  },

  // ── Searchable drop-downs (components/common/SearchCombobox.jsx) ──────────
  {
    id: "selectType",
    group: "select",
    keys: ["type"],
    display: true,
    label: "Find while typing",
    description:
      "Start typing in the field: matching entries appear under it, best matches first, matched letters in bold. Several words narrow it down and can be in any order.",
    example: "Item field: type “cem 53” → Cement OPC 53 Grade.",
  },
  {
    id: "selectPick",
    group: "select",
    keys: ["↑", "↓", "Enter"],
    display: true,
    label: "Choose and move on",
    description: "Arrow keys move in the list (PgUp / PgDn jump 8). Enter takes the highlighted entry and goes to the next field. Tab also takes it after typing.",
    example: "Type “shar”, ↓, Enter → Sharma Traders chosen, cursor in the next field.",
  },
  {
    id: "selectOpen",
    group: "select",
    keys: ["F4", "Alt+↓", "↓"],
    display: true,
    label: "Show the full list",
    description:
      "F4 (as in SAP / Excel) or Alt+↓ opens the list of any drop-down the cursor is in — searchable, normal or simple; F4 again closes it. Works inside item tables too (↓ alone moves to the next line there). F4 does nothing outside a drop-down. With the mouse: the first click puts the cursor in the field like a text box, a second click or the ▾ shows the list.",
    example: "Cost Head: F4 → list opens, ↓ ↓ Enter → picked, cursor moves on.",
  },
  {
    id: "selectEsc",
    group: "select",
    keys: ["Esc"],
    display: true,
    label: "Close the list, keep the old value",
    description: "Closes only the list — the pop-up the field sits in stays open.",
    example: "Typed in the Vendor field by mistake → Esc → old vendor back.",
  },
  {
    id: "selectCreate",
    group: "select",
    keys: ["Alt+N"],
    display: true,
    label: "Create a new master",
    description: "Where the field offers “Create new …” at the bottom of the list, Alt+N opens it with the name you typed.",
    example: "Type a name that is not in the list → Alt+N.",
  },

  // ── Date fields ───────────────────────────────────────────────────────────
  {
    id: "dateToday",
    group: "date",
    keys: ["T"],
    display: true,
    label: "Today",
    description: "Fills today's date (or the nearest allowed date).",
    example: "Bill Date: press T.",
  },
  {
    id: "datePlusMinus",
    group: "date",
    keys: ["＋", "−"],
    display: true,
    label: "Next / previous day",
    description: "Moves the date one day forward or back (the = key also works for +).",
    example: "Date is today, press − → yesterday.",
  },
  {
    id: "dateType",
    group: "date",
    keys: ["0 – 9", "↑", "↓"],
    display: true,
    label: "Type the date / change a part",
    description: "Type day, month, year; the year starts as the current year. ↑ / ↓ change the part the cursor is on, ← / → move between parts.",
    example: "Type 1 5 0 3 → 15/03/current year.",
  },
  {
    id: "dateCalendarF4",
    group: "date",
    keys: ["F4"],
    display: true,
    label: "Open the calendar (F4)",
    description: "Same as Alt+↓ on a date box.",
    example: "Delivery Date: F4.",
  },
  {
    id: "dateCalendar",
    group: "date",
    keys: ["Alt+↓"],
    display: true,
    label: "Open the calendar",
    description: "Shows the calendar to pick a date with the mouse or arrow keys.",
    example: "Alt+↓ in Delivery Date.",
  },

  // ── Note boxes (components/common/ExpandableTextField.jsx) ────────────────
  {
    id: "noteOpen",
    group: "note",
    keys: ["type", "F2", "click"],
    display: true,
    label: "Type straight into the box",
    description:
      "Typing, F2 or a click edits the text right in the box. The box (and its table line) grows taller with the text, long words wrap. Enter saves and goes to the next field, Shift+Enter or Alt+Enter starts a new line, Esc cancels, Tab saves and moves on, leaving the box saves. While typing, Alt+Z or the ⤢ button opens the big editor with what you typed.",
    example: "Remarks: type “Urgent – site stopped”, Enter → saved, cursor in the next field.",
  },
  {
    id: "noteBig",
    group: "note",
    keys: ["Alt+Z", "Alt+↓", "double-click"],
    display: true,
    label: "Open the big editor",
    description: "For long text: opens the full-size editor (also the ⤢ button in the box). In view mode it shows the text read-only.",
    example: "Order Message: Alt+Z → full editor, Ctrl+Enter saves.",
  },
  {
    id: "noteSave",
    group: "note",
    keys: ["Ctrl+Enter", "Esc"],
    display: true,
    label: "Save / close the editor",
    description: "Ctrl+Enter saves the text into the box; Esc closes without changing it. The cursor returns to the box.",
    example: "Type the note, Ctrl+Enter, then Enter to continue to the next field.",
  },

  // ── Item-selection pop-ups ────────────────────────────────────────────────
  {
    id: "pickerKeys",
    group: "picker",
    keys: ["↓", "Space", "Enter", "Ctrl+Enter"],
    display: true,
    label: "Pick items from the keyboard",
    description:
      "The cursor starts in Search: type to filter, ↓ goes into the list. ↑ ↓ move between lines (the line you are on is marked dark blue, ticked lines light blue), Space ticks / unticks, Enter goes to the quantity, Ctrl+Enter adds the selected items. Esc closes without adding.",
    example: "Search “cement”, ↓, Space, Enter, type 25, Ctrl+Enter → added to the order.",
  },

  // ── 360 view ──────────────────────────────────────────────────────────────
  {
    id: "deepOpen",
    group: "deep",
    keys: ["Ctrl+K"],
    display: true,
    label: "Find a vendor, ledger or item",
    description: "In the search box type /v and a name (vendor / ledger) or /i and a name (item), then Enter.",
    example: "Ctrl+K → “/v sharma” → Enter → everything about Sharma Traders.",
  },
  {
    id: "deepTabs",
    group: "deep",
    keys: ["←", "→"],
    display: true,
    label: "Previous / next tab",
    description: "Moves between Ledger, Orders, GRN, Bills, Payments…",
    example: "Press → twice to go from Ledger to GRN.",
  },
  {
    id: "deepTabNumber",
    group: "deep",
    keys: ["1 – 9"],
    display: true,
    label: "Jump to a tab by its number",
    description: "Each tab shows a small number. Press that number.",
    example: "Press 1 → Ledger.",
  },
  {
    id: "deepRows",
    group: "deep",
    keys: ["↑", "↓", "Enter"],
    display: true,
    label: "Move in the table and open a document",
    description: "Arrow keys move the highlighted row. Enter opens that document.",
    example: "↓ ↓ Enter → the second order of this vendor opens. Alt+← brings you back.",
  },
];

// Shortcut text shown in button tooltips, e.g. shortcutHint("save") → "Ctrl+S"
export const shortcutHint = (id) => {
  const s = SHORTCUTS.find((x) => x.id === id);
  if (!s) return "";
  return (s.keyLabels || s.keys)[0];
};

// Master search inside the command box: "/v sharma" finds vendors / ledgers,
// "/i cement" finds items… Enter opens the 360 view of that record.
// Add "> tab name" to land on a tab: "/v sharma > ledger".
// `kind` is the record type of the backend (search/deep_service.py SUBJECTS).
// `mixed: true` = also searched when no prefix is typed.
export const MASTER_PREFIXES = [
  { prefix: "v", kind: "vendor", label: "Vendor / Ledger", hint: "name, code, GSTIN, PAN or phone", mixed: true },
  { prefix: "l", kind: "vendor", label: "Ledger (same as /v)", hint: "name, code, GSTIN, PAN or phone" },
  { prefix: "i", kind: "item", label: "Item", hint: "name, item code or HSN", mixed: true },
  { prefix: "a", kind: "asset", label: "Asset", hint: "asset name or code" },
  { prefix: "p", kind: "project", label: "Project", hint: "project name, code or client", mixed: true },
  { prefix: "b", kind: "bank", label: "Bank / Cash account", hint: "bank name, holder, code or account number" },
  { prefix: "cc", kind: "cc", label: "Cost Centre", hint: "cost centre name or code" },
  { prefix: "e", kind: "employee", label: "Employee", hint: "name, employee code, mobile or department" },
];

// Record types that have a 360 view
export const DEEP_SEARCH_KINDS = [...new Set(MASTER_PREFIXES.map((p) => p.kind))];

// Where the 360 view of a master record lives
export const deepSearchRoute = (kind, id, tab) =>
  `/deep-search/${kind}/${id}${tab ? `?tab=${encodeURIComponent(tab)}` : ""}`;

// Document-number search inside the command box: "/o PO-12" searches only orders.
// `type` is the document type of the traceability search API.
export const DOC_PREFIXES = [
  { prefix: "n", type: "INDENT", label: "Indent" },
  { prefix: "o", type: "ORDER", label: "Material Order" },
  { prefix: "w", type: "PW_ORDER", label: "Service Order" },
  { prefix: "g", type: "GRN", label: "GRN" },
  { prefix: "gi", type: "GIN", label: "GIN" },
  { prefix: "s", type: "SRN", label: "SRN" },
  { prefix: "dc", type: "DC",              label: "Delivery Challan" },
  { prefix: "tn", type: "TRANSIT_REQUEST", label: "Transit Request"  },
  { prefix: "lb", type: "LOGISTICS_BILL",  label: "Logistics Bill"   },
  { prefix: "br", type: "BRR", label: "Bill Receive Register" },
  { prefix: "pb", type: "PURCHASE_BILL", label: "Purchase Bill" },
  { prefix: "pv", type: "BILL_PAYMENT", label: "Bill Payment" },
  { prefix: "so", type: "OG_SALE_ORDER", label: "Sale Order" },
  { prefix: "cl", type: "CLAIM_BILL", label: "Sale Bill - Claim" },
  { prefix: "cf", type: "CERTIFIED_BILL", label: "Sale Bill - Certified" },
  { prefix: "sb", type: "SALE_BILL", label: "Sale Bill" },
  { prefix: "rc", type: "SALE_RECEIPT", label: "Sale Receipt" },
  { prefix: "ct", type: "CONTRA_ENTRY", label: "Contra Entry" },
  { prefix: "pc", type: "PETTY_CASH_VOUCHER", label: "Petty Cash Voucher" },
];
