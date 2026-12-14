// ─────────────────────────────────────────────────────────────────────────────
//  PAGE GUIDE (F1) — how to write a guide
//
//  One file per module in this folder (purchase.js, sales.js, …), each
//  exporting an array of guides. Add the file to MODULE_GUIDES in index.js.
//  All words live here, so anyone can change the text without touching
//  page code. Keep sentences short and plain.
//
//  A guide:
//  {
//    id:       "purchase.indent"          unique, used for feedback
//    module:   "Purchase"                 shown above the title
//    title:    "Indent"
//    routes:   ["/project-management/indent",          exact page
//               "/project-management/indent/[id]",     dynamic segment
//               "/project-management/indent/*"]        the page and everything under it
//              The most specific match wins (exact before [x] before *).
//    overview: "What this page is for, who uses it."   (string, \n = new line)
//    flow:     { steps: ["Indent", "PO", "GRN", "Bill"], current: 0 }
//              where this page sits in the business flow (optional)
//    steps:    [{ title, body }]           step-by-step how to do the main job
//    fields:   [{ name, body }]            what each field means / what is checked
//    statuses: [{ name, body }]            statuses and approvals
//    faq:      [{ q, a }]                  page FAQs (the common FAQs are added after)
//    tips:     [{ title, body }]           extra notes shown on Overview
//    video:    "https://…"                 demo video link (Phase 4, optional)
//  }
//
//  Empty sections are hidden. Pages with no guide still get a basic one
//  built from the breadcrumbs, the common FAQs and the shortcut list.
// ─────────────────────────────────────────────────────────────────────────────

export {};
