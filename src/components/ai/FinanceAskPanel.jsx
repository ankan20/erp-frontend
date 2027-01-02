"use client";

import { useState } from "react";
import { Sparkles, X } from "lucide-react";
import { useIsInsidePane } from "@/components/split-view/splitStore";
import FinanceAsk from "./FinanceAsk";

/** "Ask AI" button and side panel, on every Finance page (finance-management/layout.jsx). */
export default function FinanceAskPanel() {
  const inPane = useIsInsidePane();
  const [opened, setOpened] = useState(false); // stays mounted after the first opening: keeps the last answer
  const [open, setOpen] = useState(false);
  if (inPane) return null;

  return (
    <div className="print:hidden">
      {!open && (
        <button type="button" onClick={() => { setOpened(true); setOpen(true); }}
          className="fixed bottom-14 right-4 z-40 flex items-center gap-1.5 rounded-full bg-[#144664] px-3.5 py-2 text-[12.5px] font-medium text-white shadow-lg hover:bg-[#0f3850]">
          <Sparkles size={14} /> Ask AI
        </button>
      )}
      {opened && (
        <aside hidden={!open} aria-label="Ask about finance"
          onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}
          className={`${open ? "flex" : "hidden"} fixed inset-y-0 right-0 z-[60] w-full flex-col border-l border-gray-300 bg-white shadow-2xl sm:w-[520px]`}>
          <div className="flex items-center justify-between border-b border-gray-200 bg-[#f0f6ff] px-4 py-3">
            <span className="flex items-center gap-2 text-[14px] font-semibold text-[#144664]"><Sparkles size={15} /> Ask about finance</span>
            <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="text-gray-500 hover:text-gray-800"><X size={17} /></button>
          </div>
          <div className="flex-1 overflow-y-auto p-4"><FinanceAsk autoFocus={open} /></div>
          <p className="border-t border-gray-200 px-4 py-2 text-[11px] text-gray-500">
            AI only reads your question. The figures come from the ERP, for the projects you have permission to see.
          </p>
        </aside>
      )}
    </div>
  );
}
