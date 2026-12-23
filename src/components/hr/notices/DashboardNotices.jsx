"use client";

import { LEGACY } from "@/components/profile/DashboardOverview";
import MyNoticeList from "./MyNoticeList";
import { useMyNotices } from "./myNotices";

/** Latest circulars and notices on the user's dashboard; hidden when there are none. */
export default function DashboardNotices() {
  const rows = useMyNotices();
  if (!rows?.length) return null;
  const unread = rows.filter((n) => !n.read).length;
  return (
    <section className={LEGACY.panel}>
      <div className={`${LEGACY.bar} px-2.5 py-1 min-h-[30px] flex items-center justify-between`}>
        <h3 className="text-[12px] font-bold tracking-wide">Circulars &amp; Notices</h3>
        {unread > 0 && <span className="text-[12px]">{unread} new</span>}
      </div>
      <div className="max-h-[190px] overflow-y-auto">
        <MyNoticeList rows={rows} showKind />
      </div>
    </section>
  );
}
