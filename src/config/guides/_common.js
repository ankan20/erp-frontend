// Common guide text: shown on every page under the page's own FAQ, and used
// for pages that have no guide yet. See _schema.js for the format.

export const COMMON_FAQ = [
  {
    q: "How do I open this guide?",
    a: "Press F1 on any page, or click the Guide button at the top right. Press Esc to close it. Press ? for the quick list of keyboard shortcuts.",
  },
  {
    q: "Why can't I edit a record after it is approved?",
    a: "Approved records are locked so the numbers stay correct. If a change is needed, open the record and use \"Reback request\" with a reason. The final approver of that module, or an admin, accepts or declines it. When accepted, the record goes back to the person who created it.",
  },
  {
    q: "How do I delete a record?",
    a: "Open the record and press Alt+Delete (or use Delete in the action menu). Depending on the record, this deletes it or raises a delete request that is checked before anything is removed. A record used by a later document cannot be removed until that document is dealt with. Posted accounting entries are cancelled with a reversing entry so the books stay complete.",
  },
  {
    q: "I cannot see a page, or the Create / Edit button is missing.",
    a: "Pages and buttons follow your permissions, and many permissions are given per project. Ask your admin to give you access to this page in the right project.",
  },
  {
    q: "What is the difference between Save as draft and Submit?",
    a: "Save as draft (Ctrl+S) keeps your work and you can still change it. Submit (Ctrl+Enter) sends it for approval; after that it can only be changed if an approver sends it back.",
  },
  {
    q: "Where can I see who changed a record?",
    a: "Open the record and press Alt+H (View history). It lists every step: who created, submitted, approved or sent it back, and when.",
  },
];

// Basic help by page kind, for pages without a guide of their own.
export const KIND_HELP = {
  list: {
    overview: "This page lists records. Search, filter and open a record from here, or create a new one.",
    steps: [
      { title: "Find a record", body: "Press / and type to search the list. Use the filters above the table to narrow it down." },
      { title: "Open a record", body: "Click a row, or move with ↑ ↓ and press Enter." },
      { title: "Create a new one", body: "Press Alt+N or click Create. You need edit permission for this page." },
    ],
  },
  form: {
    overview: "This page creates or edits a record. Fill the form, save it as a draft, then submit it for approval.",
    steps: [
      { title: "Fill the header", body: "Start with the fields at the top (project, party, date). Fields marked * are required." },
      { title: "Add line items", body: "Press Alt+I to add a row. In a row, Ctrl+Q shows earlier history for that item." },
      { title: "Save or submit", body: "Ctrl+S saves a draft you can change later. Ctrl+Enter submits it for approval." },
    ],
  },
  record: {
    overview: "This page shows one saved record: its details, status and approval history.",
    steps: [
      { title: "Check the status", body: "The status at the top shows where the record is: Draft, waiting for approval, approved or rejected." },
      { title: "Act on it", body: "F2 to edit (when editing is allowed), Alt+H for history, Alt+V to see the document here, Ctrl+P to print. If it is waiting for your approval: Alt+A approve, Alt+B send back, Alt+X reject." },
    ],
  },
};
