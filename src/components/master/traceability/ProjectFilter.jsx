"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Building2, Check, ChevronDown, Search, X } from "lucide-react";
import { getLocalStorage, setLocalStorage } from "@/lib/localStorage";

const RECENT_KEY = "traceability-workbench-projects";

/**
 * Project filter for the workbench. A searchable list (code or name), the last
 * few projects used at the top, keyboard friendly. It only narrows the search:
 * it does not change the project selected for the rest of the app.
 */
export default function ProjectFilter({ projects = [], value, onChange, isGlobal }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState(0);
  const [recent, setRecent] = useState([]);
  const wrapRef = useRef(null);
  const inputRef = useRef(null);
  const rowRefs = useRef([]);

  const allLabel = isGlobal ? "All projects" : "All my projects";
  const current = projects.find((p) => p.code === value);

  const options = useMemo(() => {
    const t = q.trim().toLowerCase();
    const match = (p) => !t || p.code.toLowerCase().includes(t) || (p.name || "").toLowerCase().includes(t);
    const byCode = new Map(projects.map((p) => [p.code, p]));
    const rec = t ? [] : recent.map((c) => byCode.get(c)).filter(Boolean);
    const recSet = new Set(rec.map((p) => p.code));
    const rest = projects.filter((p) => match(p) && !recSet.has(p.code));
    const list = [];
    if (!t) list.push({ kind: "all" });
    rec.forEach((p, i) => list.push({ kind: "project", p, header: i === 0 ? "Recently used" : null }));
    rest.forEach((p, i) => list.push({ kind: "project", p, header: i === 0 && rec.length ? "All projects" : null }));
    return list;
  }, [projects, q, recent]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !wrapRef.current?.contains(e.target) && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  useEffect(() => {
    rowRefs.current[cursor]?.scrollIntoView({ block: "nearest" });
  }, [cursor]);

  const show = () => {
    setRecent(getLocalStorage(RECENT_KEY) || []);
    setQ("");
    setCursor(0);
    setOpen(true);
    setTimeout(() => inputRef.current?.focus(), 0);
  };
  const choose = (opt) => {
    const code = opt.kind === "all" ? "" : opt.p.code;
    if (code) setLocalStorage(RECENT_KEY, [code, ...(getLocalStorage(RECENT_KEY) || []).filter((c) => c !== code)].slice(0, 4));
    onChange(code);
    setOpen(false);
  };
  const onKey = (e) => {
    if (e.key === "Escape") return setOpen(false);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor((c) => Math.min(c + 1, options.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => Math.max(c - 1, 0));
    } else if (e.key === "Enter" && options[cursor]) {
      e.preventDefault();
      choose(options[cursor]);
    }
  };

  return (
    <div ref={wrapRef} className="relative w-full shrink-0 sm:w-auto" data-guide="project" data-guide-quiet={open ? "true" : undefined}>
      <div
        className={`flex h-[38px] items-center rounded-[5px] border bg-white ${open ? "border-[#3b6ea5] ring-2 ring-[#3b6ea5]/15" : "border-[#8fa3b8] hover:border-[#6f8aa6]"}`}
      >
        <button
          type="button"
          onClick={() => (open ? setOpen(false) : show())}
          className="flex h-full min-w-0 flex-1 items-center gap-2 pl-2.5 pr-2 text-left text-[13px]"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={`Project: ${current ? current.code : allLabel}`}
        >
          <Building2 className="h-4 w-4 shrink-0 text-[#3b6ea5]" />
          <span className="min-w-0 flex-1 truncate sm:max-w-[13rem]">
            {current ? (
              <>
                <span className="font-semibold text-[#1c3a5e]">{current.code}</span>
                {current.name && <span className="text-gray-500"> {current.name}</span>}
              </>
            ) : (
              <span className="text-gray-700">{allLabel}</span>
            )}
          </span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-gray-500" />
        </button>
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="mr-1.5 rounded p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            aria-label="Clear project filter"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-[42px] z-40 sm:left-auto sm:w-[22rem] overflow-hidden rounded-[6px] border border-[#b9cadb] bg-white shadow-[0_12px_32px_-8px_rgba(28,58,94,0.28)]">
          <div className="relative border-b border-[#e3eaf1]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setCursor(0);
              }}
              onKeyDown={onKey}
              placeholder={`Find among ${projects.length} projects`}
              className="h-9 w-full bg-transparent pl-8 pr-3 text-[13px] outline-none"
              aria-label="Find project"
              role="combobox"
              aria-expanded
              aria-controls="wb-project-list"
            />
          </div>
          <div id="wb-project-list" role="listbox" className="max-h-[320px] overflow-y-auto py-1">
            {options.length === 0 && <p className="px-3 py-3 text-[12px] text-gray-500">No project matches “{q}”.</p>}
            {options.map((o, i) => {
              const selected = o.kind === "all" ? !value : value === o.p.code;
              const header = o.header;
              return (
                <div key={o.kind === "all" ? "__all" : o.p.code}>
                  {header && <div className="px-3 pb-0.5 pt-2 text-[11px] font-semibold text-gray-500">{header}</div>}
                  <button
                    ref={(el) => (rowRefs.current[i] = el)}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onMouseMove={() => cursor !== i && setCursor(i)}
                    onClick={() => choose(o)}
                    className={`flex w-full items-center gap-2 border-l-2 px-3 py-1.5 text-left text-[13px] ${cursor === i ? "border-[#3b6ea5] bg-[#eaf2fb]" : "border-transparent"}`}
                  >
                    {o.kind === "all" ? (
                      <span className="flex-1 font-medium text-gray-800">{allLabel}</span>
                    ) : (
                      <span className="min-w-0 flex-1 truncate">
                        <span className="inline-block w-16 font-semibold text-[#1c3a5e]">{o.p.code}</span>
                        <span className="text-gray-600">{o.p.name}</span>
                      </span>
                    )}
                    {selected && <Check className="h-4 w-4 shrink-0 text-[#3b6ea5]" />}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
