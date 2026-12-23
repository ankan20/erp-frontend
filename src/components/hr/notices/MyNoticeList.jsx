"use client";

import { useState } from "react";
import { Btn, HrDialog, fmtDate } from "@/components/hr/common/HrKit";
import NoticeBody from "./NoticeBody";
import { markNoticeRead } from "./myNotices";

/** The user's circulars and notices: click to read, unread ones are bold. */
export default function MyNoticeList({ rows, empty, showKind = false }) {
  const [open, setOpen] = useState(null);
  const show = (n) => {
    setOpen(n);
    if (!n.read) markNoticeRead(n.id);
  };
  if (!rows.length) return <p className="text-sm text-gray-600 p-2">{empty}</p>;
  return (
    <>
      <ul className="divide-y divide-[#e3e3e3]">
        {rows.map((n) => (
          <li key={n.id}>
            <button type="button" onClick={() => show(n)} className="w-full text-left px-2 py-1.5 flex items-center gap-3 hover:bg-[#eef3fa] cursor-pointer">
              <span className="w-[90px] shrink-0 text-[12px] text-gray-600">{fmtDate(n.published_at)}</span>
              {showKind && <span className="w-[60px] shrink-0 text-[12px] text-gray-600">{n.kind}</span>}
              <span className={`flex-1 min-w-0 truncate text-sm text-black ${n.read ? "" : "font-semibold"}`}>{n.title}</span>
              {!n.read && <span className="text-[11px] font-semibold px-1.5 rounded-sm border border-[#d9a441] bg-[#fdf6e3] text-[#7a5b00]">New</span>}
            </button>
          </li>
        ))}
      </ul>
      <HrDialog open={!!open} onClose={() => setOpen(null)} title={open?.kind} width={680}
        footer={<Btn kind="plain" onClick={() => setOpen(null)}>Close</Btn>}>
        {open && <NoticeBody n={open} />}
      </HrDialog>
    </>
  );
}
