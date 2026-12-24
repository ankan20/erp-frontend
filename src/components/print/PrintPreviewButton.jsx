"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Eye } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const PrintPreview = dynamic(() => import("./PrintPreview"), { ssr: false }); // loaded on the first click

/** The eye in the page header: shows the document in a pop-up. Grey, like its neighbours, when there is none. */
export default function PrintPreviewButton({ preview, className }) {
  const [shown, setShown] = useState(null);
  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" data-shortcut="preview" aria-label="Preview" className={className} disabled={!preview} onClick={() => setShown(preview)}>
            <Eye size={26} strokeWidth={2.1} className="text-[#0E7490]" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" variant="icon">{preview ? "Preview here (Alt+V)" : "Preview not available"}</TooltipContent>
      </Tooltip>
      {shown && <PrintPreview preview={shown} onClose={() => setShown(null)} />}
    </>
  );
}
