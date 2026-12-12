"use client";

import { Info } from "lucide-react";
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from "@/components/ui/tooltip";

// Small ⓘ beside a report row; hover / focus shows what the figure means.
export default function RowHint({ text }) {
  if (!text) return null;
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label="What is this?"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex align-middle ml-1 text-[#94a3b8] hover:text-[#1c3a5e] cursor-help"
          >
            <Info size={12} />
          </button>
        </TooltipTrigger>
        <TooltipContent variant="text" side="top" className="max-w-[340px] whitespace-normal text-[11px] leading-snug">
          {text}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
