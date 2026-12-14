// Page guide registry (F1). Format: see _schema.js.
//
// getGuideForPath(pathname) → the guide for that page, or a basic one built
// from the breadcrumbs when the page has no guide yet (guide.generic = true).

import { getBreadcrumbs } from "@/lib/breadcrumbs";
import { COMMON_FAQ, KIND_HELP } from "./_common";
import { MIS_GUIDES } from "./mis";
import { PURCHASE_GUIDES } from "./purchase";
import { PAYMENT_GUIDES } from "./payments";
import { SALES_GUIDES } from "./sales";

// add each module's guides here
const MODULE_GUIDES = [...MIS_GUIDES, ...PURCHASE_GUIDES, ...PAYMENT_GUIDES, ...SALES_GUIDES];

// ── route matching ───────────────────────────────────────────────────────────

const escape = (s) => s.replace(/[.+^${}()|\\]/g, "\\$&");

/** "/a/[id]" → regex; "/a/*" matches "/a" and everything under it. Lower rank = more specific. */
function compile(pattern) {
  const wild = pattern.endsWith("/*");
  const base = wild ? pattern.slice(0, -2) : pattern;
  const body = escape(base).replace(/\\?\[[^\]]*\\?\]/g, "[^/]+");
  const regex = new RegExp(wild ? `^${body}(?:/.*)?$` : `^${body}$`);
  const rank = wild ? 2 : pattern.includes("[") ? 1 : 0;
  return { regex, rank, length: base.length };
}

const COMPILED = MODULE_GUIDES.flatMap((guide) =>
  (guide.routes || []).map((pattern) => ({ guide, ...compile(pattern) })),
);

const cleanPath = (p) => (p || "/").split("?")[0].split("#")[0].replace(/\/+$/, "") || "/";

export function findGuide(pathname) {
  const path = cleanPath(pathname);
  const hits = COMPILED.filter((c) => c.regex.test(path)).sort(
    (a, b) => a.rank - b.rank || b.length - a.length,
  );
  return hits[0]?.guide || null;
}

/** list | form | record, guessed from the URL */
export function pageKind(pathname) {
  const last = cleanPath(pathname).split("/").pop() || "";
  if (["new", "edit", "create"].includes(last)) return "form";
  if (/^\d+$/.test(last) || /^[0-9a-f-]{16,}$/i.test(last)) return "record";
  return "list";
}

export function getGuideForPath(pathname) {
  const found = findGuide(pathname);
  if (found) return { ...found, kind: pageKind(pathname), commonFaq: COMMON_FAQ };

  const crumbs = getBreadcrumbs(cleanPath(pathname));
  const kind = pageKind(pathname);
  const help = KIND_HELP[kind];
  return {
    id: `_generic:${crumbs.join(" / ") || cleanPath(pathname)}`,
    generic: true,
    kind,
    module: crumbs.slice(0, -1).join(" › "),
    title: crumbs[crumbs.length - 1] || "This page",
    overview: help.overview,
    steps: help.steps,
    commonFaq: COMMON_FAQ,
  };
}

export { COMMON_FAQ };
