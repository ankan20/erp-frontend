"use client";

// Page guide — opened with F1 (or the Guide button in the top bar).
// Shows the guide for the page that is open: overview, steps, fields,
// statuses & approvals, FAQ (page + common) and the shortcuts for this kind
// of page. Words come from src/config/guides; see _schema.js.

import { useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen, ListOrdered, FileText, GitBranch, HelpCircle, Keyboard,
  ThumbsUp, ThumbsDown, PlayCircle, Search, ChevronRight, Video,
} from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { getGuideForPath } from "@/config/guides";
import { SHORTCUT_GROUPS, SHORTCUTS } from "@/config/shortcuts.config";
import { API_ENDPOINTS } from "@/config/api.config";
import { apiRequest } from "@/lib/apiClient";
import { startTour, useTourAvailable } from "@/lib/guideTourBus";
import Kbd from "@/components/shortcuts/Kbd";

const KIND_GROUPS = {
  list: ["list", "global"],
  form: ["form", "dialog", "global"],
  record: ["record", "approval", "global"],
};

const has = (a) => Array.isArray(a) && a.length > 0;
const norm = (s) => String(s || "").toLowerCase();

// ── feedback ────────────────────────────────────────────────────────────────

const sentKey = (guideId, item) => `guide-fb:${guideId}:${item}`;
const alreadySent = (guideId, item) => {
  try { return sessionStorage.getItem(sentKey(guideId, item)) === "1"; } catch { return false; }
};

function Feedback({ guideId, route, item, compact = false }) {
  const [state, setState] = useState(() => (alreadySent(guideId, item) ? "done" : "ask")); // ask | why | done
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);

  const send = async (helpful, text) => {
    setBusy(true);
    try {
      await apiRequest({
        url: API_ENDPOINTS.GUIDE.FEEDBACK,
        method: "POST",
        data: { guideId, route, item, helpful, comment: text || null },
      });
    } catch {
      /* feedback is best effort: never bother the user with an error */
    }
    try { sessionStorage.setItem(sentKey(guideId, item), "1"); } catch { /* ignore */ }
    setBusy(false);
    setState("done");
  };

  if (state === "done") {
    return <p className={`text-[11.5px] text-emerald-700 ${compact ? "" : "mt-4"}`}>Thanks for the feedback.</p>;
  }
  if (state === "why") {
    return (
      <div className={`space-y-1.5 ${compact ? "mt-2" : "mt-4"}`}>
        <label className="block text-[12px] text-gray-700" htmlFor={`fb-${item}`}>What was missing or unclear? (optional)</label>
        <textarea
          id={`fb-${item}`}
          rows={2}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          className="w-full rounded-sm border border-[#b8c7da] px-2 py-1 text-[12.5px] focus:outline-none focus:ring-1 focus:ring-[#4d8ea3]"
        />
        <div className="flex gap-2">
          <button type="button" disabled={busy} onClick={() => send(false, comment.trim())}
            className="cursor-pointer rounded-sm border border-[#4d8ea3] bg-[#7fc3d4] px-2.5 py-0.5 text-[12px] font-medium hover:bg-[#6bb3c6] disabled:opacity-60">
            Send
          </button>
          <button type="button" disabled={busy} onClick={() => send(false, "")}
            className="cursor-pointer text-[12px] text-gray-500 hover:text-gray-800">
            Skip
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className={`flex items-center gap-2 text-[11.5px] text-gray-500 ${compact ? "mt-1.5" : "mt-4 border-t border-[#e3eaf1] pt-3"}`}>
      <span>{compact ? "Helpful?" : "Was this helpful?"}</span>
      <button type="button" disabled={busy} onClick={() => send(true)} aria-label="Yes, helpful"
        className="cursor-pointer rounded p-1 hover:bg-emerald-50 hover:text-emerald-700">
        <ThumbsUp className="h-3.5 w-3.5" />
      </button>
      <button type="button" disabled={busy} onClick={() => setState("why")} aria-label="No, not helpful"
        className="cursor-pointer rounded p-1 hover:bg-red-50 hover:text-red-700">
        <ThumbsDown className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

// ── pieces ──────────────────────────────────────────────────────────────────

const Body = ({ text }) => (
  <p className="mt-0.5 whitespace-pre-line text-[13px] leading-relaxed text-gray-700">{text}</p>
);

function Flow({ flow }) {
  if (!flow || !has(flow.steps)) return null;
  return (
    <div className="mt-3 rounded-md border border-[#d8e1ea] bg-[#f6f9fc] p-2.5">
      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#144664]">Where this page fits</p>
      <div className="flex flex-wrap items-center gap-1">
        {flow.steps.map((s, i) => (
          <span key={s} className="flex items-center gap-1">
            {i > 0 && <ChevronRight className="h-3 w-3 text-gray-400" />}
            <span className={`rounded px-1.5 py-0.5 text-[12px] ${i === flow.current
              ? "bg-[#144664] font-semibold text-white"
              : "border border-[#c9d6e3] bg-white text-gray-700"}`}>
              {s}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

function Sections({ items, nameKey = "title", numbered = false }) {
  return (
    <ol className="space-y-3">
      {items.map((s, i) => (
        <li key={`${s[nameKey]}-${i}`} className="flex gap-2.5">
          {numbered && (
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#144664] text-[11px] font-semibold text-white">
              {i + 1}
            </span>
          )}
          <div className="min-w-0">
            <h4 className="text-[13px] font-semibold text-gray-900">{s[nameKey]}</h4>
            <Body text={s.body} />
          </div>
        </li>
      ))}
    </ol>
  );
}

function Faq({ guide, route, query }) {
  const [open, setOpen] = useState(null);
  const q = norm(query);
  const match = (f) => !q || norm(f.q).includes(q) || norm(f.a).includes(q);
  const page = (guide.faq || []).filter(match);
  const common = (guide.commonFaq || []).filter(match);

  const list = (items, prefix, guideId) =>
    items.map((f) => {
      const key = `${prefix}:${f.q}`;
      const isOpen = open === key || !!q;
      return (
        <li key={key} className="rounded-md border border-[#d8e1ea] bg-white">
          <button type="button" onClick={() => setOpen(isOpen && !q ? null : key)} aria-expanded={isOpen}
            className="flex w-full cursor-pointer items-start gap-2 px-2.5 py-2 text-left text-[13px] font-medium text-gray-900 hover:bg-[#f6f9fc]">
            <ChevronRight className={`mt-0.5 h-3.5 w-3.5 shrink-0 text-[#144664] transition-transform ${isOpen ? "rotate-90" : ""}`} />
            {f.q}
          </button>
          {isOpen && (
            <div className="border-t border-[#eef2f6] px-2.5 pb-2 pl-8">
              <Body text={f.a} />
              <Feedback key={`${guideId}:${f.q}`} compact guideId={guideId} route={route} item={`faq:${f.q}`} />
            </div>
          )}
        </li>
      );
    });

  if (!page.length && !common.length) {
    return <p className="text-[13px] text-gray-500">No question matches “{query}”.</p>;
  }
  return (
    <div className="space-y-4">
      {page.length > 0 && (
        <section>
          <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#144664]">This page</h4>
          <ul className="space-y-1.5">{list(page, "page", guide.id)}</ul>
        </section>
      )}
      {common.length > 0 && (
        <section>
          <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#144664]">Everywhere in the ERP</h4>
          <ul className="space-y-1.5">{list(common, "common", "_common")}</ul>
        </section>
      )}
    </div>
  );
}

function Shortcuts({ kind, onAll }) {
  const groups = KIND_GROUPS[kind] || ["global"];
  return (
    <div className="space-y-4">
      {groups.map((gid) => {
        const group = SHORTCUT_GROUPS.find((g) => g.id === gid);
        const rows = SHORTCUTS.filter((s) => s.group === gid);
        if (!group || !rows.length) return null;
        return (
          <section key={gid}>
            <h4 className="mb-1 border-b border-[#d8e1ea] pb-1 text-[11px] font-semibold uppercase tracking-wide text-[#144664]">{group.title}</h4>
            <ul>
              {rows.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-[3px] text-[12.5px]">
                  <span className="text-gray-800">{s.label}</span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    {(s.keyLabels || s.keys).map((k, i) => (
                      <span key={k} className="flex items-center gap-1.5">
                        {i > 0 && <span className="text-[11px] text-gray-400">or</span>}
                        <Kbd combo={k} />
                      </span>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <button type="button" onClick={onAll} className="cursor-pointer text-[12.5px] font-medium text-[#1d6d8a] hover:underline">
        All shortcuts with examples →
      </button>
    </div>
  );
}

// ── panel ───────────────────────────────────────────────────────────────────

const TABS = [
  { id: "overview", label: "Overview", icon: BookOpen },
  { id: "steps", label: "Steps", icon: ListOrdered },
  { id: "fields", label: "Fields", icon: FileText },
  { id: "statuses", label: "Status", icon: GitBranch },
  { id: "faq", label: "FAQ", icon: HelpCircle },
  { id: "shortcuts", label: "Shortcuts", icon: Keyboard },
];

export default function GuidePanel({ open, onClose }) {
  const pathname = usePathname();
  const router = useRouter();
  const guide = useMemo(() => getGuideForPath(pathname), [pathname]);
  const tourAvailable = useTourAvailable();
  const [tab, setTab] = useState("overview");
  const [query, setQuery] = useState("");

  const tabs = TABS.filter((t) => {
    if (t.id === "steps") return has(guide.steps);
    if (t.id === "fields") return has(guide.fields);
    if (t.id === "statuses") return has(guide.statuses);
    return true;
  });
  const active = tabs.some((t) => t.id === tab) ? tab : "overview";

  // new page → start at the overview again (adjust state while rendering, no effect needed)
  const [shownId, setShownId] = useState(guide.id);
  if (shownId !== guide.id) {
    setShownId(guide.id);
    setTab("overview");
    setQuery("");
  }

  const onSearch = (v) => {
    setQuery(v);
    if (v) setTab("faq");
  };

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-xl" data-sync-ignore aria-label="Page guide">
        <SheetHeader className="border-b border-[#d8e1ea] bg-[#144664] px-4 py-3 text-white">
          {guide.module && <p className="text-[11px] uppercase tracking-wide text-white/70">{guide.module}</p>}
          <SheetTitle className="flex items-center gap-2 pr-8 text-[16px] text-white">
            <BookOpen className="h-4 w-4 text-amber-300" /> {guide.title}
          </SheetTitle>
          <SheetDescription className="sr-only">Guide and frequently asked questions for this page</SheetDescription>
        </SheetHeader>

        <div className="border-b border-[#d8e1ea] px-4 pt-3">
          <div className="relative mb-2">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => onSearch(e.target.value)}
              placeholder="Search questions…"
              aria-label="Search questions"
              className="w-full rounded-sm border border-[#b8c7da] py-1 pl-7 pr-2 text-[12.5px] focus:outline-none focus:ring-1 focus:ring-[#4d8ea3]"
            />
          </div>
          <div role="tablist" className="-mb-px flex flex-wrap gap-x-1">
            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active === id}
                onClick={() => setTab(id)}
                className={`flex shrink-0 cursor-pointer items-center gap-1 border-b-2 px-2 py-1.5 text-[12.5px] ${active === id
                  ? "border-[#144664] font-semibold text-[#144664]"
                  : "border-transparent text-gray-600 hover:text-gray-900"}`}
              >
                <Icon className="h-3.5 w-3.5" /> {label}
              </button>
            ))}
          </div>
        </div>

        <div role="tabpanel" className="flex-1 overflow-y-auto px-4 py-4">
          {active === "overview" && (
            <>
              <Body text={guide.overview} />
              <Flow flow={guide.flow} />
              {guide.generic && (
                <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-2 text-[12px] text-amber-900">
                  A detailed guide for this page is being written. Meanwhile, see the FAQ and Shortcuts tabs.
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                {tourAvailable && (
                  <button type="button" onClick={() => { onClose(); setTimeout(startTour, 150); }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#4d8ea3] bg-[#7fc3d4] px-3 py-1 text-[12.5px] font-medium hover:bg-[#6bb3c6]">
                    <PlayCircle className="h-4 w-4" /> Start page tour
                  </button>
                )}
                {guide.video && (
                  <a href={guide.video} target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-sm border border-[#b8c7da] bg-white px-3 py-1 text-[12.5px] font-medium text-[#144664] hover:bg-[#eef4fa]">
                    <Video className="h-4 w-4" /> Watch demo video
                  </a>
                )}
              </div>
              {has(guide.tips) && (
                <div className="mt-4">
                  <Sections items={guide.tips} />
                </div>
              )}
              <Feedback key={`${guide.id}:overview`} guideId={guide.id} route={pathname} item="overview" />
            </>
          )}
          {active === "steps" && (
            <>
              <Sections items={guide.steps} numbered />
              <Feedback key={`${guide.id}:steps`} guideId={guide.id} route={pathname} item="steps" />
            </>
          )}
          {active === "fields" && (
            <>
              <Sections items={guide.fields} nameKey="name" />
              <Feedback key={`${guide.id}:fields`} guideId={guide.id} route={pathname} item="fields" />
            </>
          )}
          {active === "statuses" && (
            <>
              <Sections items={guide.statuses} nameKey="name" />
              <Feedback key={`${guide.id}:statuses`} guideId={guide.id} route={pathname} item="statuses" />
            </>
          )}
          {active === "faq" && <Faq guide={guide} route={pathname} query={query} />}
          {active === "shortcuts" && (
            <Shortcuts kind={guide.kind} onAll={() => { onClose(); router.push("/shortcuts"); }} />
          )}
        </div>

        <div className="border-t border-[#d8e1ea] px-4 py-2 text-[11.5px] text-gray-500">
          <Kbd combo="F1" /> opens / closes this guide · <Kbd combo="Esc" /> closes · <Kbd combo="?" /> quick shortcut list
        </div>
      </SheetContent>
    </Sheet>
  );
}
