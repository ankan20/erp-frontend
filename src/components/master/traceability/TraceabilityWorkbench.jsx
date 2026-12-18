"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ChevronRight,
  Coins,
  LayoutGrid,
  ListTree,
  Link2,
  Loader2,
  RefreshCw,
  Rows3,
  Scale,
  TriangleAlert,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import ItemTraceModal from "@/components/resource/indent/item-trace/ItemTraceModal";
import WorkbenchSearch, { rememberTrace } from "./WorkbenchSearch";
import ProjectFilter from "./ProjectFilter";
import FlowTree from "./FlowTree";
import LifecycleMap from "./LifecycleMap";
import DocumentInspector, { clearDetailCache } from "./DocumentInspector";
import ReconciliationPanel from "./ReconciliationPanel";
import FinancialsPanel from "./FinancialsPanel";
import ExceptionsPanel, { countExceptions } from "./ExceptionsPanel";
import TimelinePanel from "./TimelinePanel";
import DocIcon from "./DocIcon";
import { CHAINS, DOC_LABEL, LINK_KIND, MODE_HELP, STAGE_STYLE, relatedKeys } from "./wbUtils";
import SmartGuide from "@/components/common/smart-guide/SmartGuide";
import { HINTS, TOUR, getNextStep } from "./guideContent";

const TYPES_WITH_IDS = /^[A-Z_]+$/;

// Traces just viewed, so stepping back along the trail or switching Lineage /
// Full flow and back does not ask the server again. "Refresh" always does.
const FLOW_CACHE = new Map();
const FLOW_TTL = 2 * 60_000;
const FLOW_MAX = 12;
// Projects and document types change rarely; one fetch per 10 minutes is enough.
let CTX_CACHE = null;
const CTX_TTL = 10 * 60_000;

function Skeleton() {
  const b = "animate-pulse rounded bg-gray-200/80";
  return (
    <div className="space-y-3 p-3" aria-busy="true">
      <div className={`${b} h-14`} />
      <div className="flex gap-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className={`${b} h-8 w-28`} />
        ))}
      </div>
      <div className="grid grid-cols-[1fr_360px] gap-3">
        <div className="space-y-1.5">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className={`${b} h-8`} style={{ marginLeft: (i % 4) * 20 }} />
          ))}
        </div>
        <div className={`${b} h-[320px]`} />
      </div>
    </div>
  );
}

// What the page does, and why it helps (start page).
const FEATURES = [
  ["Trace both ways", "Every document before and after the one you search, across purchase, sales and accounts. No opening module after module."],
  ["Lineage or full flow", "Lineage follows only this document's line; Full flow adds sister branches, like other orders from the same indent."],
  ["Quantities", "Indented, ordered, received, issued and billed per item, so short or excess supply shows at once."],
  ["Money ladder", "Claimed, certified, invoiced, received; billed, booked, paid. The gap at each step shows where money is stuck."],
  ["Exceptions", "Over-ordering, unbilled receipts, unpaid bills, uncertified claims and unposted vouchers are found for you."],
  ["Accounting vouchers", "See the ledger voucher each document posted, and spot approved documents that never posted."],
  ["Inspect and jump", "Open any document in its module, or start a new trace from it. The trail lets you step back."],
  ["Share the exact trace", "Copy link gives a colleague the same trace. Documents they cannot access show as restricted."],
];

/**
 * Empty state: the chains the workbench can follow, drawn as rails. Each stop is
 * a stage and lists the documents found there, so a user can see at a glance
 * which number to search and where it sits in the business.
 */
/**
 * The workbench's own mark: one document in focus, where it came from on the
 * left, and the two documents that followed it branching to the right. The
 * links draw in once when the page opens (not at all with reduced motion).
 */
function TraceMark() {
  const doc = (x, y, focus) => (
    <g transform={`translate(${x} ${y})`}>
      <path
        d="M0 2.5A2.5 2.5 0 0 1 2.5 0H15l7 7v19.5a2.5 2.5 0 0 1-2.5 2.5h-17A2.5 2.5 0 0 1 0 26.5Z"
        fill={focus ? "#3b6ea5" : "#fff"}
        stroke={focus ? "#3b6ea5" : "#9fb6cc"}
        strokeWidth="1.5"
      />
      <path d="M15 0v5.5A1.5 1.5 0 0 0 16.5 7H22" fill="none" stroke={focus ? "#cfe0f1" : "#9fb6cc"} strokeWidth="1.5" />
      <path d="M5 14h12M5 19h12M5 24h8" stroke={focus ? "#fff" : "#c3d3e2"} strokeWidth="1.6" strokeLinecap="round" />
    </g>
  );
  return (
    <svg viewBox="0 0 166 66" className="wb-mark h-[60px] w-auto" role="img" aria-label="A document linked to the one before it and the ones after it">
      <g fill="none" stroke="#3b6ea5" strokeWidth="2" strokeLinecap="round">
        <path className="wb-mark-link" d="M27 33.5H71" />
        <path className="wb-mark-link wb-mark-link-2" d="M95 33.5c20 0 22-15.5 44-15.5" />
        <path className="wb-mark-link wb-mark-link-2" d="M95 33.5c20 0 22 15.5 44 15.5" />
      </g>
      {doc(4, 19, false)}
      {doc(72, 19, true)}
      {doc(140, 3.5, false)}
      {doc(140, 34.5, false)}
      <circle cx="71" cy="33.5" r="2.6" fill="#1c3a5e" />
      <circle cx="95" cy="33.5" r="2.6" fill="#1c3a5e" />
      <style>{`
        .wb-mark .wb-mark-link { stroke-dasharray: 60; stroke-dashoffset: 60; animation: wb-draw .55s ease-out .1s forwards; }
        .wb-mark .wb-mark-link-2 { animation-delay: .45s; }
        @keyframes wb-draw { to { stroke-dashoffset: 0; } }
        @media (prefers-reduced-motion: reduce) { .wb-mark .wb-mark-link { animation: none; stroke-dashoffset: 0; } }
      `}</style>
    </svg>
  );
}

function Intro() {
  return (
    <div className="mx-auto max-w-5xl px-1 py-8">
      <header className="flex flex-col items-center text-center">
        <TraceMark />
        <h2 className="mt-3 text-[21px] font-semibold tracking-[-0.01em] text-[#1c3a5e]">Traceability Workbench</h2>
        <p className="mt-1.5 max-w-[60ch] text-[13px] leading-relaxed text-gray-600">
          Search any document number or item above. You get every document before and after it, the quantities and
          money at each step, what is still pending, and the accounting vouchers it posted.
        </p>
        <p className="mt-2.5 hidden items-center gap-1.5 text-[12px] text-gray-500 sm:inline-flex">
          Press
          <kbd className="rounded-[4px] border border-[#b9cadb] bg-white px-1.5 text-[11px] font-medium text-[#1c3a5e] shadow-[0_1px_0_#b9cadb]">/</kbd>
          to start searching
        </p>
      </header>
      <div aria-hidden className="mx-auto mt-6 h-px max-w-3xl bg-gradient-to-r from-transparent via-[#c9d8e6] to-transparent" />

      <section aria-label="What this page does" className="mt-6 grid gap-x-6 gap-y-2.5 sm:grid-cols-2" data-guide="intro-features">
        {FEATURES.map(([title, benefit]) => (
          <div key={title} className="border-l-2 border-[#c9d8e6] pl-3">
            <div className="text-[12.5px] font-semibold text-[#1c3a5e]">{title}</div>
            <div className="text-[12px] leading-snug text-gray-600">{benefit}</div>
          </div>
        ))}
      </section>

      <div className="mt-6 space-y-5" data-guide="intro-steps">
        {CHAINS.map((chain) => (
          <section key={chain.key} aria-label={chain.name}>
            <div className="flex items-baseline gap-2">
              <h3 className="text-[13px] font-semibold text-[#1c3a5e]">{chain.name}</h3>
              <span className="text-[11.5px] text-gray-500">{chain.blurb}</span>
            </div>
            <ol className="mt-2 flex flex-wrap items-stretch gap-y-3">
              {chain.stages.map((st, i) => {
                const style = STAGE_STYLE[st.key] || {};
                return (
                  <li key={st.key} className="flex items-stretch">
                    <div className="relative min-w-[8.5rem] bg-[#f3f7fb] py-1.5 pl-3 pr-2.5">
                      <span aria-hidden className={`absolute inset-y-0 left-0 w-[3px] ${style.dot || "bg-[#3b6ea5]"}`} />
                      <div className="text-[11.5px] font-semibold text-[#1c3a5e]">{st.name}</div>
                      <ul className="mt-1 space-y-0.5">
                        {st.docs.map((dt) => (
                          <li key={dt} className="flex items-center gap-1.5 text-[11.5px] text-gray-700">
                            <DocIcon docType={dt} className="h-3 w-3 shrink-0 text-[#3b6ea5]" />
                            {DOC_LABEL[dt] || dt}
                          </li>
                        ))}
                      </ul>
                    </div>
                    {i < chain.stages.length - 1 && (
                      <span aria-hidden className="flex w-5 items-center justify-center text-[#9fb3c8]">
                        <ChevronRight className="h-4 w-4" />
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>

      <details className="mt-6 rounded-md border border-gray-200 bg-white p-3 text-[12px] text-gray-600" data-guide="intro-links">
        <summary className="cursor-pointer font-semibold text-gray-700">How links are shown</summary>
        <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
          {Object.values(LINK_KIND).map((k) => (
            <div key={k.label} className="flex items-start gap-2">
              <span className={`mt-[1px] shrink-0 rounded border px-1.5 text-[10px] font-semibold ${k.cls}`}>{k.label}</span>
              <span>{k.help}</span>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}

export default function TraceabilityWorkbench() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const qType = (params.get("type") || "").toUpperCase();
  const qId = Number(params.get("id")) || null;
  const qMode = (params.get("mode") || "LINEAGE").toUpperCase() === "FULL" ? "FULL" : "LINEAGE";

  const [ctx, setCtx] = useState(null);
  const [ctxError, setCtxError] = useState("");
  const [projectCode, setProjectCode] = useState("");
  const [flow, setFlow] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedKey, setSelectedKey] = useState(null);
  const [focusBranch, setFocusBranch] = useState(true);
  const [tab, setTab] = useState("flow");
  const [trail, setTrail] = useState([]);
  const [trackRow, setTrackRow] = useState(null);
  const [searchState, setSearchState] = useState({});
  const [resetSignal, setResetSignal] = useState(0);
  // below 1280px the inspector slides in from the right instead of sitting under the tree
  const [isWide, setIsWide] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1280px)");
    const on = () => {
      setIsWide(mq.matches);
      if (mq.matches) setDrawerOpen(false);
    };
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  // ── context (projects + searchable document types) ─────────────
  useEffect(() => {
    if (CTX_CACHE && Date.now() - CTX_CACHE.at < CTX_TTL) {
      setCtx(CTX_CACHE.data);
      return;
    }
    apiRequest({ url: API_ENDPOINTS.MASTER.TRACEABILITY.CONTEXT })
      .then((res) => {
        CTX_CACHE = { at: Date.now(), data: res?.data || null };
        setCtx(CTX_CACHE.data);
      })
      .catch((e) => setCtxError(e?.message || "Could not load the workbench. Check your connection and reload."));
  }, []);

  const navigate = useCallback(
    (type, id, mode = qMode) => {
      router.push(`${pathname}?type=${type}&id=${id}&mode=${mode}`);
    },
    [router, pathname, qMode],
  );

  // ── load the flow whenever the URL changes (deep-linkable) ─────
  const load = useCallback(async (force = false) => {
    if (!qType || !qId || !TYPES_WITH_IDS.test(qType)) {
      setFlow(null);
      return;
    }
    const cacheKey = `${qType}|${qId}|${qMode}`;
    const hit = !force && FLOW_CACHE.get(cacheKey);
    if (!hit || Date.now() - hit.at >= FLOW_TTL) setLoading(true);
    setError("");
    try {
      let data;
      if (hit && Date.now() - hit.at < FLOW_TTL) {
        data = hit.data;
      } else {
        const res = await apiRequest({
          url: API_ENDPOINTS.MASTER.TRACEABILITY.FLOW,
          params: { type: qType, id: qId, mode: qMode },
        });
        data = res?.data;
        FLOW_CACHE.delete(cacheKey);
        FLOW_CACHE.set(cacheKey, { at: Date.now(), data });
        if (FLOW_CACHE.size > FLOW_MAX) FLOW_CACHE.delete(FLOW_CACHE.keys().next().value);
      }
      setFlow(data);
      setSelectedKey(data?.start?.key || null);
      const start = data?.nodes?.find((n) => n.isStart);
      if (start) {
        const label = qType === "INDENT_ITEM" && data.start.item
          ? `${start.docNo} · ${data.start.item.itemName || data.start.item.itemCode}`
          : start.docNo;
        setTrail((t) => {
          const entry = { type: qType, id: qId, label, typeLabel: qType === "INDENT_ITEM" ? "Indent Item" : start.typeLabel };
          const idx = t.findIndex((x) => x.type === qType && x.id === qId);
          return idx >= 0 ? t.slice(0, idx + 1) : [...t, entry].slice(-8);
        });
        rememberTrace({
          docType: qType, docId: qId, docNo: start.docNo, typeLabel: qType === "INDENT_ITEM" ? "Indent Item" : start.typeLabel,
          date: start.date, status: start.status, projectCode: start.projectCode, party: start.party, stage: start.stage,
          itemName: data.start.item?.itemName, itemCode: data.start.item?.itemCode, qty: data.start.item?.qty, unit: data.start.item?.unit,
        });
      }
    } catch (e) {
      setFlow(null);
      setError(e?.message || "Failed to trace document");
    } finally {
      setLoading(false);
    }
  }, [qType, qId, qMode]);

  useEffect(() => {
    load();
  }, [load]);

  const nodesByKey = useMemo(() => Object.fromEntries((flow?.nodes || []).map((n) => [n.key, n])), [flow]);
  const selected = selectedKey ? nodesByKey[selectedKey] : null;
  const related = useMemo(
    () => (focusBranch && selectedKey && flow ? relatedKeys(selectedKey, flow.edges) : null),
    [focusBranch, selectedKey, flow],
  );
  const counts = countExceptions(flow?.exceptions);
  const stageCounts = useMemo(() => {
    const c = {};
    for (const n of flow?.nodes || []) c[n.stage] = (c[n.stage] || 0) + 1;
    return c;
  }, [flow]);

  // pick a document; open=true when the user clicked / pressed Enter on it (not arrow keys)
  const pickNode = (key, opts) => {
    setSelectedKey(key);
    if (opts?.open && !isWide) setDrawerOpen(true);
  };
  const selectDoc = (key) => {
    if (!nodesByKey[key]) {
      toast.info("That document is not part of this view.");
      return;
    }
    setSelectedKey(key);
    if (tab !== "flow" && tab !== "map") setTab("flow");
    if (!isWide) setDrawerOpen(true);
  };
  const reachedStages = (flow?.stages || []).filter((s) => stageCounts[s.key]);

  // back to the start page: no trace, empty search, all projects
  const clearAll = () => {
    setResetSignal((n) => n + 1);
    setProjectCode("");
    setTrail([]);
    setSelectedKey(null);
    setDrawerOpen(false);
    setTab("flow");
    if (qType || qId) router.push(pathname);
  };
  const canClear = !!(qType || qId || projectCode || searchState?.text || searchState?.type);

  const copyLink = () => {
    navigator.clipboard?.writeText(window.location.href).then(
      () => toast.success("Link copied"),
      () => toast.error("Could not copy link"),
    );
  };

  if (ctxError) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 p-10 text-center text-sm text-gray-600">
        <AlertCircle className="h-8 w-8 text-red-400" /> {ctxError}
      </div>
    );
  }

  const startNode = flow?.nodes?.find((n) => n.isStart);
  const noAccess = ctx && !ctx.isGlobal && !ctx.projects.length;

  // what the Smart Guide reads to decide the next step
  const guideContext = {
    ready: !!ctx,
    ctxError,
    noAccess,
    isGlobal: !!ctx?.isGlobal,
    loading,
    error,
    hasFlow: !!flow,
    mode: qMode,
    tab,
    projectCode,
    search: searchState,
    start: startNode ? { docNo: startNode.docNo, typeLabel: startNode.typeLabel } : null,
    selected: selected
      ? { docNo: selected.docNo, typeLabel: selected.typeLabel, isStart: !!selected.isStart, restricted: !!selected.restricted }
      : null,
    counts,
    nodeCount: flow?.nodes?.length || 0,
    trailLength: trail.length,
  };
  const guideActions = {
    setTab,
    switchMode: (m) => qType && qId && navigate(qType, qId, m),
    focusSearch: () => document.querySelector('[data-guide="search-input"]')?.focus(),
  };

  return (
    <TooltipProvider>
      <div className="flex min-h-0 flex-1 flex-col gap-2 p-3">
        {/* ── search bar ─────────────────────────────────────────── */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <WorkbenchSearch
            docTypes={ctx?.docTypes || []}
            projectCode={projectCode}
            onPick={(r) => navigate(r.docType, r.docId, qMode)}
            onStateChange={setSearchState}
            resetSignal={resetSignal}
          />
          <ProjectFilter
            projects={ctx?.projects || []}
            value={projectCode}
            onChange={setProjectCode}
            isGlobal={!!ctx?.isGlobal}
          />
          {canClear && (
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-[5px] border border-[#8fa3b8] bg-white px-3 text-[12.5px] font-medium text-[#1c3a5e] hover:bg-[#eef4fa]"
              title="Clear the search, the project filter and the trace, and go back to the start page"
            >
              <X className="h-3.5 w-3.5" /> Clear
            </button>
          )}
        </div>

        {/* ── drill-down trail ───────────────────────────────────── */}
        {trail.length > 1 && (
          <div className="flex flex-wrap items-center gap-1 text-[12px]" data-guide="trail">
            <span className="text-gray-500">Trail:</span>
            {trail.map((t, i) => (
              <span key={`${t.type}:${t.id}`} className="inline-flex items-center gap-1">
                {i > 0 && <ChevronRight className="h-3 w-3 text-gray-400" />}
                <button
                  type="button"
                  disabled={t.type === qType && t.id === qId}
                  onClick={() => navigate(t.type, t.id)}
                  className={`rounded px-1.5 py-0.5 ${t.type === qType && t.id === qId ? "bg-[#144664] font-semibold text-white" : "text-[#144664] hover:bg-[#e8f2ff]"}`}
                  title={t.typeLabel}
                >
                  {t.label}
                </button>
              </span>
            ))}
          </div>
        )}

        {noAccess ? (
          <div className="py-16 text-center text-[13px] text-gray-600">
            You are not assigned to any project, so there are no documents you can trace.
          </div>
        ) : loading ? (
          <Skeleton />
        ) : error ? (
          <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <AlertCircle className="h-10 w-10 text-red-400" />
            <p className="max-w-md text-sm text-gray-600">{error}</p>
            <button type="button" onClick={() => load(true)} className="inline-flex items-center gap-1.5 rounded-sm border border-[#6d9dc5] bg-[#9fc5e8] px-4 py-1 text-sm font-medium hover:brightness-95">
              <RefreshCw className="h-3.5 w-3.5" /> Retry
            </button>
          </div>
        ) : !flow ? (
          <Intro />
        ) : (
          <>
            {/* ── trace summary ──────────────────────────────────── */}
            <section className="rounded-[6px] border border-[#c9d8e6] bg-white" aria-label="Trace summary">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2">
                <div className="flex min-w-0 basis-full items-center gap-2.5 sm:basis-auto sm:flex-1" data-guide="summary">
                  {startNode && (
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[7px] text-white ${(STAGE_STYLE[startNode.stage] || STAGE_STYLE.FINANCE).dot}`}>
                      <DocIcon node={startNode} className="h-[18px] w-[18px]" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="text-[11.5px] text-gray-500">Tracing {flow.start.requestedType === "INDENT_ITEM" ? "indent item" : startNode?.typeLabel}</div>
                    <div className="break-all text-[16px] font-semibold leading-tight text-[#1c3a5e] sm:truncate sm:break-normal">
                      {startNode?.docNo}
                      {flow.start.item && <span className="font-normal text-gray-600">, {flow.start.item.itemName || flow.start.item.itemCode}</span>}
                    </div>
                  </div>
                </div>

                <div className="inline-flex shrink-0 rounded-[5px] border border-[#b9cadb] bg-[#f3f7fb] p-0.5 text-[12px]" data-guide="mode" role="group" aria-label="What to include">
                  {["LINEAGE", "FULL"].map((m) => (
                    <button
                      key={m}
                      type="button"
                      title={MODE_HELP[m]}
                      aria-pressed={m === qMode}
                      onClick={() => m !== qMode && navigate(qType, qId, m)}
                      className={`rounded-[4px] px-3 py-1 font-medium ${m === qMode ? "bg-[#1c3a5e] text-white shadow-sm" : "text-[#1c3a5e] hover:bg-white"}`}
                    >
                      {m === "LINEAGE" ? "Lineage" : "Full flow"}
                    </button>
                  ))}
                </div>

                <div className="flex shrink-0 items-center gap-1.5" data-guide="badges">
                  <button
                    type="button"
                    onClick={() => setTab("exc")}
                    className={`inline-flex items-center gap-1.5 rounded-[4px] px-2 py-1 text-[12px] font-medium ${
                      counts.error ? "bg-red-50 text-red-700 hover:bg-red-100" : counts.warning ? "bg-amber-50 text-amber-800 hover:bg-amber-100" : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                    }`}
                  >
                    <TriangleAlert className="h-3.5 w-3.5" />
                    {counts.error === 0 && counts.warning === 0
                      ? "No issues"
                      : [counts.error && `${counts.error} mismatch${counts.error > 1 ? "es" : ""}`, counts.warning && `${counts.warning} pending`].filter(Boolean).join(", ")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearDetailCache();
                      load(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-[4px] px-2 py-1 text-[12px] font-medium text-[#1c3a5e] hover:bg-[#eef4fa]"
                    title="Fetch this trace again (after documents were changed)"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Refresh
                  </button>
                  <button type="button" data-guide="copy-link" onClick={copyLink} className="inline-flex items-center gap-1 rounded-[4px] px-2 py-1 text-[12px] font-medium text-[#1c3a5e] hover:bg-[#eef4fa]" title="Copy a link to this trace">
                    <Link2 className="h-3.5 w-3.5" /> Copy link
                  </button>
                </div>
              </div>

              {/* stage rail: stages this trace reaches, in business order; a click jumps to the first document there */}
              <ol className="flex items-stretch overflow-x-auto border-t border-[#e3eaf1] bg-[#f7fafd] px-2 text-[12px]" data-guide="stages" aria-label="Stages reached">
                {reachedStages.map((st, i) => {
                  const style = STAGE_STYLE[st.key] || STAGE_STYLE.FINANCE;
                  const firstKey = flow.nodes.find((n) => n.stage === st.key)?.key;
                  const active = selected?.stage === st.key;
                  return (
                    <li key={st.key} className="flex shrink-0 items-center">
                      {i > 0 && <ChevronRight aria-hidden className="h-3.5 w-3.5 text-[#b9cadb]" />}
                      <button
                        type="button"
                        onClick={() => {
                          setTab("flow");
                          if (firstKey) setSelectedKey(firstKey);
                        }}
                        className={`my-1 inline-flex items-center gap-1.5 rounded-[4px] px-2 py-1 ${active ? "bg-white font-semibold text-[#1c3a5e] shadow-[0_0_0_1px_#c9d8e6]" : "text-gray-700 hover:bg-white"}`}
                      >
                        <span aria-hidden className={`h-2 w-2 rounded-full ${style.dot}`} />
                        {st.label}
                        <span className="tabular-nums text-gray-500">{stageCounts[st.key]}</span>
                      </button>
                    </li>
                  );
                })}
                <li className="ml-auto hidden shrink-0 items-center pl-3 text-[11px] text-gray-500 2xl:flex">{MODE_HELP[qMode]}</li>
              </ol>
            </section>

            {/* ── main area ─────────────────────────────────────── */}
            <div className="grid min-h-0 flex-1 items-start gap-3 xl:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_380px]">
              <div className="min-w-0">
                <Tabs value={tab} onValueChange={setTab}>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="max-w-full overflow-x-auto">
                    <TabsList className="h-9">
                      <TabsTrigger value="flow" data-guide="tab-flow" className="px-3"><ListTree /> Document Flow</TabsTrigger>
                      <TabsTrigger value="map" data-guide="tab-map" className="px-3"><LayoutGrid /> Lifecycle Map</TabsTrigger>
                      <TabsTrigger value="qty" data-guide="tab-qty" className="px-3"><Scale /> Quantities</TabsTrigger>
                      <TabsTrigger value="fin" data-guide="tab-fin" className="px-3"><Coins /> Financials</TabsTrigger>
                      <TabsTrigger value="exc" data-guide="tab-exc" className="px-3">
                        <TriangleAlert /> Exceptions
                        {counts.error + counts.warning > 0 && (
                          <span className={`rounded-full px-1.5 text-[10px] font-semibold text-white ${counts.error ? "bg-red-500" : "bg-amber-500"}`}>
                            {counts.error + counts.warning}
                          </span>
                        )}
                      </TabsTrigger>
                      <TabsTrigger value="time" data-guide="tab-time" className="px-3"><Rows3 /> Timeline</TabsTrigger>
                    </TabsList>
                    </div>
                    {(tab === "flow" || tab === "map") && (
                      <label className="ml-auto inline-flex cursor-pointer items-center gap-1.5 text-[12px] text-gray-700" data-guide="highlight">
                        <input type="checkbox" checked={focusBranch} onChange={(e) => setFocusBranch(e.target.checked)} />
                        Highlight branch of selected document
                      </label>
                    )}
                  </div>

                  <TabsContent value="flow" className="mt-2" data-guide="flow-tree">
                    <FlowTree key={`${flow.start.key}|${flow.mode}`} nodes={flow.nodes} edges={flow.edges} selectedKey={selectedKey} related={related} onSelect={pickNode} />
                  </TabsContent>
                  <TabsContent value="map" className="mt-2" data-guide="lifecycle-map">
                    <LifecycleMap stages={flow.stages} nodes={flow.nodes} selectedKey={selectedKey} related={related} onSelect={(k) => pickNode(k, { open: true })} />
                  </TabsContent>
                  <TabsContent value="qty" className="mt-2" data-guide="qty-panel">
                    <ReconciliationPanel recon={flow.reconciliation} onDoc={selectDoc} />
                  </TabsContent>
                  <TabsContent value="fin" className="mt-2" data-guide="fin-panel">
                    <FinancialsPanel fin={flow.financials} salesFin={flow.salesFinancials} onDoc={selectDoc} />
                  </TabsContent>
                  <TabsContent value="exc" className="mt-2" data-guide="exc-panel">
                    <ExceptionsPanel exceptions={flow.exceptions} nodesByKey={nodesByKey} onDoc={selectDoc} />
                  </TabsContent>
                  <TabsContent value="time" className="mt-2" data-guide="time-panel">
                    <TimelinePanel nodes={flow.nodes} stages={flow.stages} onDoc={selectDoc} />
                  </TabsContent>
                </Tabs>
              </div>

              {isWide ? (
                <aside data-guide="inspector" className="sticky top-2 max-h-[calc(100dvh-1rem)] min-h-[420px] overflow-hidden rounded-[6px] border border-[#c9d8e6] bg-white">
                  <DocumentInspector
                    node={selected}
                    edges={flow.edges}
                    nodesByKey={nodesByKey}
                    onSelect={setSelectedKey}
                    isStart={!!selected?.isStart && qType !== "INDENT_ITEM"}
                    onTraceFrom={(type, id) => {
                      setDrawerOpen(false);
                      navigate(type, id);
                    }}
                    onTrackItem={(l) => setTrackRow({ indentItemId: l.lineId, itemName: l.itemName, itemCode: l.itemCode, unit: l.unit })}
                  />
                </aside>
              ) : (
                <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
                  <SheetContent side="right" className="w-[min(26rem,100vw)] gap-0 p-0 data-[side=right]:sm:max-w-[26rem]">
                    <SheetTitle className="sr-only">{selected ? `${selected.typeLabel} ${selected.docNo || ""}` : "Document"}</SheetTitle>
                    <div className="flex min-h-0 flex-1 flex-col pt-9">
                      <DocumentInspector
                    node={selected}
                    edges={flow.edges}
                    nodesByKey={nodesByKey}
                    onSelect={setSelectedKey}
                    isStart={!!selected?.isStart && qType !== "INDENT_ITEM"}
                    onTraceFrom={(type, id) => {
                      setDrawerOpen(false);
                      navigate(type, id);
                    }}
                    onTrackItem={(l) => setTrackRow({ indentItemId: l.lineId, itemName: l.itemName, itemCode: l.itemCode, unit: l.unit })}
                  />
                    </div>
                  </SheetContent>
                </Sheet>
              )}
            </div>
          </>
        )}
      </div>

      <SmartGuide
        id="traceability-workbench"
        hints={HINTS}
        tour={TOUR}
        nextStep={getNextStep}
        context={guideContext}
        actions={guideActions}
      />

      <ItemTraceModal
        open={!!trackRow}
        onClose={() => setTrackRow(null)}
        indentItemId={trackRow?.indentItemId}
        fallbackItem={trackRow}
      />
    </TooltipProvider>
  );
}
