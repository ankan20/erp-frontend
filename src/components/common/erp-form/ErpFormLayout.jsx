"use client";

// Entry-form layout shared by every module — the Project Management look:
//
//   ┌───────────────┐ ┌────────────────────────────────────────┐
//   │ PMSection     │ │ Items table (ErpTableShell)            │
//   │  label : val  │ │                                        │
//   │  label : val  │ │                                        │
//   └───────────────┘ └────────────────────────────────────────┘
//                                   [ Save as Draft ] [ Submit ] …
//
// Left panel beside the table when the page area is ≥ 900 px wide (container
// query on .erp-page — menu, split view and phones included); stacked below.
// Hide / show it with the button or Alt+P (data-shortcut="panel"); the choice
// is remembered per form (storageKey).
//
// Fields inside are the PM kit (components/project-management/common):
// PMSection, PMFormRow, PMInput, PMSelect, PMDateInput, PMTextarea —
// plus SearchableSelect / ExpandableTextField where a form needs them.

import { useEffect, useState } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { cn } from "@/lib/utils";

export const ERP_LABEL_WIDTH = "sm:w-[130px] sm:min-w-[130px]";

export default function ErpFormLayout({
  panel, // left panel content (PMSection blocks)
  children, // right side (items table…)
  actions, // buttons row under the form
  storageKey, // remember open / closed, e.g. "indent"
  panelWidth = "lg:w-[385px]",
  className = "",
}) {
  const key = storageKey ? `prax.panel.${storageKey}` : null;
  const [open, setOpen] = useState(true);

  // read the remembered choice after mount (the server has no localStorage)
  useEffect(() => {
    if (!key) return;
    const restore = () => {
      try {
        if (localStorage.getItem(key) === "closed") setOpen(false);
      } catch {
        /* private mode */
      }
    };
    restore();
  }, [key]);

  const toggle = () =>
    setOpen((o) => {
      if (key) {
        try {
          localStorage.setItem(key, o ? "closed" : "open");
        } catch {
          /* private mode */
        }
      }
      return !o;
    });

  return (
    <div className={cn("p-3", className)}>
      <button
        type="button"
        data-shortcut="panel"
        onClick={toggle}
        title={`${open ? "Hide" : "Show"} left panel (Alt+P)`}
        aria-expanded={open}
        className="mb-2 erp-split-toggle items-center gap-1 p-1 rounded text-gray-500 hover:bg-gray-100 transition"
      >
        {open ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
      </button>

      <div className="erp-split-row flex flex-col gap-3">
        {panel && (
          <div
            className={cn("w-full erp-split-panel space-y-2", !open && "erp-split-closed")}
            style={{ "--erp-panel-w": `${String(panelWidth).match(/\d+/)?.[0] || 385}px` }}
          >
            {panel}
          </div>
        )}
        <div className="w-full erp-split-main min-w-0 space-y-4">{children}</div>
      </div>

      {actions && <div className="flex flex-wrap justify-end gap-3 mt-6">{actions}</div>}
    </div>
  );
}
