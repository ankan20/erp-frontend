"use client";

// The two arrows of every page header: "Go to List" (house) and "Go Back" (left arrow). Where they lead: lib/pageTrail.

import Image from "next/image";
import { usePathname } from "next/navigation";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useLeaveGuard } from "@/hooks/useLeaveGuard";
import { goBack, listOrHome } from "@/lib/pageTrail";

function NavButton({ label, className, icon, alt, shortcut, go }) {
  const { leave, dialog } = useLeaveGuard();
  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" data-shortcut={shortcut} aria-label={label} className={className} onClick={() => leave(go)}>
            <Image src={icon} alt={alt} width={28} height={28} />
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" variant="icon">{label}</TooltipContent>
      </Tooltip>
      {dialog}
    </>
  );
}

export function ListButton({ className }) {
  const { href, isList } = listOrHome(usePathname());
  return (
    <NavButton label={isList ? "Go to List (Alt+L)" : "Go to Home (Alt+L)"} className={className}
      icon="/assets/icons/home1.png" alt="home" shortcut="home" go={(router) => router.push(href)} />
  );
}

export function BackButton({ className }) {
  return (
    <NavButton label="Go Back (Alt+←)" className={className}
      icon="/assets/icons/left-arrow1.png" alt="back" shortcut="back" go={goBack} />
  );
}
