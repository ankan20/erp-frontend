"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { isGuest, maskText } from "@/lib/guestMask";

// For GUEST users only: masks the company name, address, GSTIN, website,
// signatory, and every phone number / email shown anywhere in the app
// (screens, print pages, Save-as-PDF / Print), and hides the company logo.
// Mounted once in the root layout; does nothing for other roles.

const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "INPUT"]);

function maskNode(node) {
  if (node.nodeType === Node.TEXT_NODE) {
    const p = node.parentNode;
    if (!p || SKIP.has(p.nodeName) || p.isContentEditable) return;
    const v = node.nodeValue;
    const m = maskText(v);
    if (m !== v) node.nodeValue = m;
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE || SKIP.has(node.nodeName)) return;
  // read-only boxes show saved data (vendor phone, email…): mask those too
  if (node.nodeName === "INPUT" && (node.readOnly || node.disabled)) {
    const m = maskText(node.value);
    if (m !== node.value) node.value = m;
  }
  node.querySelectorAll?.("input[readonly], input:disabled").forEach((i) => {
    const m = maskText(i.value);
    if (m !== i.value) i.value = m;
  });
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  let t;
  while ((t = walker.nextNode())) maskNode(t);
}

export default function GuestMask() {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    if (!isGuest()) {
      root.removeAttribute("data-guest");
      return;
    }
    root.setAttribute("data-guest", "true");
    document.title = maskText(document.title);
    maskNode(document.body);

    const obs = new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === "characterData") maskNode(m.target);
        else m.addedNodes.forEach(maskNode);
      }
    });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => obs.disconnect();
  }, [pathname]);

  return null;
}
