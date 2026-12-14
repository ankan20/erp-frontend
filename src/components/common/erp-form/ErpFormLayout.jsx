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
// Left panel: fixed width on large screens, full width (stacked) below lg.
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
        className="mb-2 hidden lg:inline-flex items-center gap-1 p-1 rounded text-gray-500 hover:bg-gray-100 transition"
      >
        {open ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
      </button>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
        {panel && (
          <div className={cn("w-full lg:shrink-0 space-y-2", panelWidth, !open && "lg:hidden")}>{panel}</div>
        )}
        <div className="w-full lg:flex-1 min-w-0 space-y-4">{children}</div>
      </div>

      {actions && <div className="flex flex-wrap justify-end gap-3 mt-6">{actions}</div>}
    </div>
  );
}
