import { useEffect } from "react";

/**
 * While a pop-up is open, the snow and the event-day decorations ([data-decor]) go behind it (globals.css).
 *
 * This was one CSS rule, body:has(<pop-up>) [data-decor]. With a decoration on the page the browser then had to
 * restyle everything whenever anything was added anywhere: a menu, a drop-down, a tooltip. Here only the
 * decorations themselves are marked. Runs before the next paint, so a pop-up never shows with snow over it.
 */
const POPUP = '.erp-page .fixed.inset-0:not([class*="lg:"]), [data-slot$="-overlay"], [aria-modal="true"]';
const MARK = "data-decor-under";

let users = 0;
let watcher = null;

function look() {
  const under = !!document.querySelector(POPUP);
  for (const el of document.querySelectorAll("[data-decor]")) if (el.hasAttribute(MARK) !== under) el.toggleAttribute(MARK, under);
}

export function useDecorDepth(on) {
  useEffect(() => {
    if (!on) return;
    if (!users++) {
      watcher = new MutationObserver(look);
      watcher.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "aria-modal", "data-decor"] });
    }
    look();
    return () => {
      if (--users) return;
      watcher.disconnect();
      watcher = null;
    };
  }, [on]);
}
