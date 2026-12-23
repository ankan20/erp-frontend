"use client";

import { RICH_CLASS } from "@/components/issue-tracker/RichTextEditor";
import { fmtDate } from "@/components/hr/common/HrKit";

/** One circular / notice as people read it. The server sends the text already cleaned. */
export default function NoticeBody({ n }) {
  return (
    <article>
      <p className="text-[12px] text-gray-600">{[n.kind, n.ref_no, n.published_at && fmtDate(n.published_at)].filter(Boolean).join(" · ")}</p>
      <h3 className="text-[16px] font-semibold text-black mb-2">{n.title}</h3>
      <div className={RICH_CLASS} dangerouslySetInnerHTML={{ __html: n.body || "" }} />
    </article>
  );
}
