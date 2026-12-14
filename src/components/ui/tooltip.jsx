"use client"

import * as React from "react"
import { Tooltip as TooltipPrimitive } from "radix-ui"
import { cn } from "@/lib/utils"

// ── Colour variants ──────────────────────────────────────────────────────────
// "icon"  → dark navy, matches the navbar icon tooltips
// "text"  → dark slate, used for truncated text cells in tables / data areas
const VARIANTS = {
  // same look as the shortcut tips (app/erp-theme.css .erp-key-tip): ink blue,
  // small square corners, no arrow — one tooltip style across the app
  icon: {
    bubble: "bg-[#1c3a5e] rounded-[3px] px-[7px] py-1 text-[11.5px] leading-[1.2] font-normal shadow-[0_3px_10px_rgb(28_58_94/0.25)]",
    arrow:  null,
  },
  text: {
    bubble: "bg-[#3f4451] border border-[#525a6a]",
    arrow:  "fill-[#3f4451]",
  },
}

function TooltipProvider({ delayDuration = 300, ...props }) {
  return <TooltipPrimitive.Provider delayDuration={delayDuration} {...props} />
}

function Tooltip({ ...props }) {
  return <TooltipPrimitive.Root {...props} />
}

// data-tooltip-trigger: the shortcut tip layer shows ONE tip on such a button
// (name + keys) and hides this one meanwhile — no double tips
function TooltipTrigger({ ...props }) {
  return <TooltipPrimitive.Trigger data-tooltip-trigger="" {...props} />
}

// side    : "top" | "bottom" | "left" | "right" — caller decides per section
// variant : "icon" | "text" — caller decides the colour scheme
function TooltipContent({ className, sideOffset = 6, side = "top", variant = "icon", children, ...props }) {
  const v = VARIANTS[variant] ?? VARIANTS.icon
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        data-slot="tooltip-content"
        side={side}
        sideOffset={sideOffset}
        collisionPadding={6} // never touches the window edge (same as the shortcut tips)
        className={cn(
          "relative z-50 w-max max-w-[min(260px,90vw)] break-words leading-relaxed",
          "rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-white shadow-lg",
          v.bubble,
          "animate-in fade-in-0 zoom-in-95 duration-150",
          "data-[side=bottom]:slide-in-from-top-1 data-[side=top]:slide-in-from-bottom-1",
          "data-[side=left]:slide-in-from-right-1 data-[side=right]:slide-in-from-left-1",
          className
        )}
        {...props}
      >
        {children}
        {v.arrow ? <TooltipPrimitive.Arrow width={10} height={5} className={v.arrow} /> : null}
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  )
}

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider }
