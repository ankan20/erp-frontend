"use client";

import { useState } from "react";
import { Btn, HrDialog } from "@/components/hr/common/HrKit";
import NoticeBody from "./NoticeBody";
import { markNoticeRead, useMyNotices } from "./myNotices";

const LATER = "noticesLater"; // "read later" lasts until the browser tab is closed or the next login

const laterIds = () => {
  try { return JSON.parse(sessionStorage.getItem(LATER) || "[]"); } catch { return []; }
};

/** New circulars and notices, one after another, until each is marked as read. */
export default function NoticePopup() {
  const rows = useMyNotices({ unread: true });
  const [later, setLater] = useState(laterIds);
  const [busy, setBusy] = useState(false);
  const waiting = (rows || []).filter((n) => !later.includes(n.id));
  const n = waiting[0];
  if (!n) return null;

  const readLater = () => {
    const ids = [...later, ...waiting.map((x) => x.id)];
    sessionStorage.setItem(LATER, JSON.stringify(ids));
    setLater(ids);
  };
  const done = async () => {
    setBusy(true);
    await markNoticeRead(n.id);
    setLater((ids) => [...ids, n.id]);
    setBusy(false);
  };

  return (
    <HrDialog
      open
      width={680}
      onClose={readLater}
      title={`New ${n.kind.toLowerCase()}${waiting.length > 1 ? ` (1 of ${waiting.length})` : ""}`}
      footer={
        <>
          <Btn kind="plain" onClick={readLater}>Read later</Btn>
          <Btn loading={busy} onClick={done}>I have read it</Btn>
        </>
      }
    >
      <NoticeBody n={n} />
    </HrDialog>
  );
}
