"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Paperclip, Search, X } from "lucide-react";
import { searchMessages } from "@/lib/commApi";

/** Finds messages of one chat by words, dates or both. Results come 30 at a time while scrolling. */
export default function ChatSearch({ convId, onPick, onClose }) {
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState({ list: [], hasMore: false, state: "idle" }); // idle | busy | done | error
  const ticket = useRef(0);
  const moreBusy = useRef(false);
  const asked = !!(q.trim() || from || to);

  useEffect(() => {
    const mine = ++ticket.current;
    if (!asked) return;
    const t = setTimeout(async () => {
      setPage(p => ({ ...p, state: "busy" }));
      try {
        const r = await searchMessages(convId, { q: q.trim(), from, to });
        if (mine === ticket.current) setPage({ list: r?.messages || [], hasMore: !!r?.hasMore, state: "done" });
      } catch {
        if (mine === ticket.current) setPage({ list: [], hasMore: false, state: "error" });
      }
    }, 300);
    return () => clearTimeout(t);
  }, [convId, q, from, to, asked]);

  const onScroll = async (e) => {
    const el = e.currentTarget;
    if (!page.hasMore || moreBusy.current || el.scrollHeight - el.scrollTop - el.clientHeight > 300) return;
    moreBusy.current = true;
    const mine = ticket.current;
    try {
      const r = await searchMessages(convId, { q: q.trim(), from, to, beforeId: page.list[page.list.length - 1].id });
      if (mine === ticket.current) setPage(p => ({ ...p, list: [...p.list, ...(r?.messages || [])], hasMore: !!r?.hasMore }));
    } catch {}
    moreBusy.current = false;
  };

  const field = "h-8 rounded border border-gray-300 bg-white px-2 text-xs text-gray-800 outline-none focus:border-[#003b8e]";
  return (
    // over the messages, so the chat keeps its place underneath
    <div className="absolute inset-0 z-10 flex flex-col bg-[#f9fafb]">
      <div className="p-2 space-y-2 border-b border-gray-200">
        <div className="flex items-center gap-1.5">
          <Search size={14} className="text-gray-400 shrink-0" />
          <input autoFocus value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === "Escape" && onClose()}
            placeholder="Words or a file name" aria-label="Search in this chat" className={`${field} flex-1 min-w-0`} />
          <button title="Close search" onClick={onClose} className="p-1 rounded-full text-gray-500 hover:bg-gray-200"><X size={15} /></button>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-gray-500">
          <input type="date" aria-label="From date" value={from} max={to || undefined} onChange={e => setFrom(e.target.value)} className={`${field} flex-1 min-w-0`} />
          to
          <input type="date" aria-label="To date" value={to} min={from || undefined} onChange={e => setTo(e.target.value)} className={`${field} flex-1 min-w-0`} />
          {(from || to) && <button onClick={() => { setFrom(""); setTo(""); }} className="text-[#003b8e] hover:underline">All dates</button>}
        </div>
      </div>
      <div onScroll={onScroll} className="flex-1 overflow-y-auto">
        {!asked ? <Note>Type a word or choose dates. Click a result to see it in the chat.</Note>
          : page.state === "error" ? <Note>The search did not work. Please try again.</Note>
          : page.state !== "done" && !page.list.length ? <Loader2 size={16} className="animate-spin text-gray-400 mx-auto my-6" />
          : !page.list.length ? <Note>Nothing found. Try fewer words or other dates.</Note>
          : page.list.map(m => (
            <button key={m.id} onClick={() => onPick(m.id)} className="block w-full text-left px-3 py-2 border-b border-gray-200 hover:bg-gray-100">
              <span className="flex justify-between gap-2 text-[11px] text-gray-500">
                <b className="truncate">{m.isMine ? "You" : m.senderName}</b>
                <span className="shrink-0">{m.sentAt?.slice(8, 10)}-{m.sentAt?.slice(5, 7)}-{m.sentAt?.slice(0, 4)} {m.sentAt?.slice(11, 16)}</span>
              </span>
              {m.content && <span className="block text-xs text-gray-800 line-clamp-2 break-words"><Marked text={m.content} q={q} /></span>}
              {m.fileName && (
                <span className="flex items-center gap-1 text-[11px] text-gray-500"><Paperclip size={11} className="shrink-0" />
                  <span className="truncate"><Marked text={m.fileName} q={q} /></span></span>
              )}
            </button>
          ))}
        {asked && page.hasMore && <Loader2 size={14} className="animate-spin text-gray-400 mx-auto my-3" />}
      </div>
    </div>
  );
}

const Note = ({ children }) => <p className="text-center text-xs text-gray-500 px-6 py-8">{children}</p>;

function Marked({ text, q }) {
  const words = q.trim().split(/\s+/).filter(Boolean).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!words.length) return text;
  return text.split(new RegExp(`(${words.join("|")})`, "gi")).map((part, i) => (i % 2 ? <mark key={i} className="bg-yellow-200 text-inherit">{part}</mark> : part));
}
