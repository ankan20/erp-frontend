"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Btn, HrDialog } from "@/components/hr/common/HrKit";
import { misTaskApi, fmtDateTime, fmtSchedule } from "@/lib/misTasks";
import { Decide } from "./OrgTaskPanel";

/** Requests for another time that wait for my decision. */
export default function RescheduleRequestsDialog({ open, onClose, onOpenTask, onChanged }) {
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => misTaskApi.rescheduleRequests().then((r) => setRows(r?.data || [])).catch(() => setRows([])), []);
  useEffect(() => { if (open) load(); }, [open, load]);
  const decide = async (r, ok, note) => {
    setBusy(true);
    try {
      await misTaskApi.decideReschedule(r.id, ok, note);
      toast.success(ok ? "New time approved" : "Request rejected");
      await load();
      onChanged?.();
    } catch (e) { toast.error(e?.message || "Could not decide"); } finally { setBusy(false); }
  };
  return (
    <HrDialog open={open} onClose={onClose} title="Requests for another time" width={620} footer={<Btn kind="plain" onClick={onClose}>Close</Btn>}>
      {!rows ? <p className="text-sm">Loading…</p> : !rows.length ? <p className="text-sm">Nothing is waiting for you.</p> : rows.map((r) => (
        <div key={r.id} className="border border-[#b5b5b5] p-2 space-y-1.5 text-[13px]">
          <button type="button" className="font-semibold text-blue-700 hover:underline text-left" onClick={() => onOpenTask(r.taskId)}>{r.taskCode} · {r.taskTitle}</button>
          <p><b>{r.requestedByName}</b> ({fmtDateTime(r.createdAt)}): “{r.reason}”</p>
          <p>Now: {fmtSchedule(r.oldSchedule)}<br />Asked: <b>{fmtSchedule(r.newSchedule)}</b></p>
          <Decide request={r} busy={busy} onDecide={decide} />
        </div>
      ))}
    </HrDialog>
  );
}
