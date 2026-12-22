"use client";

// Task given by a superior, inside the task panel: accept it, see whether it clashes with work already
// planned, ask for another time or let the system find one. The superior decides waiting requests here.

import { useEffect, useState } from "react";
import { Btn, Notice } from "@/components/hr/common/HrKit";
import { misTaskApi, fmtDateTime, fmtSchedule } from "@/lib/misTasks";

const field = "border border-[#8f8f8f] rounded-sm px-2 h-[30px] text-sm bg-white outline-none focus:border-blue-700";
const at = (iso) => (iso ? iso.slice(11, 16) : "");
const onDay = (iso) => (iso ? `${iso.slice(8, 10)}-${iso.slice(5, 7)}` : "");

/** Work a new time collides with. */
export function Clashes({ check }) {
  return (
    <Notice tone="warn">
      <b>Clash with the schedule.</b> {check.reason}.
      {check.clashes.length > 0 && (
        <ul className="list-disc pl-5">
          {check.clashes.slice(0, 5).map((c, i) => (
            <li key={i}>{c.taskCode ? `${c.taskCode} ` : ""}{c.title}{c.from ? ` (${onDay(c.from)} ${at(c.from)}${c.to ? ` to ${at(c.to)}` : ""})` : c.to ? ` (due ${onDay(c.to)})` : ""}</li>
          ))}
          {check.clashes.length > 5 && <li>and {check.clashes.length - 5} more</li>}
        </ul>
      )}
    </Notice>
  );
}

export function Decide({ request, busy, onDecide }) {
  const [note, setNote] = useState("");
  return (
    <div className="space-y-2">
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (needed to reject)" aria-label="Decision note" className={`${field} w-full`} />
      <div className="flex gap-2">
        <Btn kind="approve" disabled={busy} onClick={() => onDecide(request, true, note.trim())}>Approve</Btn>
        <Btn kind="danger" disabled={busy || !note.trim()} onClick={() => onDecide(request, false, note.trim())}>Reject</Btn>
      </div>
    </div>
  );
}

export default function OrgTaskPanel({ task, myId, busy, run }) {
  const mine = task.ownerUserId === myId;
  const live = ["To Do", "In Progress", "On Hold"].includes(task.status);
  const [check, setCheck] = useState(null);
  const [asking, setAsking] = useState(false);
  const [form, setForm] = useState({ startDate: task.startDate || "", startTime: task.startTime || "", dueDate: task.dueDate || "", dueTime: task.dueTime || "", reason: "" });
  const pending = task.pendingReschedule;
  const wanted = mine && live && !pending;
  useEffect(() => {
    if (!wanted) return undefined;
    let alive = true;
    misTaskApi.check(task.id).then((r) => alive && setCheck(r?.data || null)).catch(() => {});
    return () => { alive = false; };
  }, [wanted, task.id, task.updatedAt]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const clash = wanted && check?.conflict;
  const s = check?.suggestion;
  const past = (task.reschedules || []).filter((r) => r.status !== "Pending");

  return (
    <div className="border border-[#b5b5b5] bg-white">
      <div className="bg-[#d6e6f2] border-b border-[#b5b5b5] px-3 py-1 flex items-center text-[13px]">
        <span>Given by <b>{task.assignedByName}</b></span>
        <b className={`ml-auto px-2 border border-gray-600 ${task.acceptStatus === "Accepted" ? "bg-[#c6efce] text-[#006100]" : "bg-[#fff2cc] text-[#7f6000]"}`}>
          {task.acceptStatus === "Pending" ? "Not accepted yet" : task.acceptStatus || "Assigned"}
        </b>
      </div>
      <div className="p-3 space-y-2">
        {clash && <Clashes check={check} />}
        {pending && (
          <Notice tone="warn">
            <b>{pending.requestedByName}</b> asks for another time{pending.kind === "auto" ? " (first free time found by the system)" : ""}:{" "}
            <b>{fmtSchedule(pending.newSchedule)}</b><br />Now: {fmtSchedule(pending.oldSchedule)}<br />“{pending.reason}”
          </Notice>
        )}
        {pending && task.canDecideReschedule && (
          <Decide request={pending} busy={busy} onDecide={(r, ok, note) => run(() => misTaskApi.decideReschedule(r.id, ok, note), ok ? "New time approved" : "Request rejected")} />
        )}
        {pending && !task.canDecideReschedule && <p className="text-[12px] text-gray-600">Waiting for the superior&apos;s decision.</p>}

        {mine && live && !asking && (
          <div className="flex flex-wrap gap-2">
            {task.acceptStatus === "Pending" && <Btn kind="approve" disabled={busy} onClick={() => run(() => misTaskApi.accept(task.id), "Task accepted")}>Accept</Btn>}
            {task.canReschedule && <Btn kind="draft" disabled={busy} onClick={() => setAsking(true)}>Request Rescheduling</Btn>}
            {clash && s && (
              <Btn disabled={busy} onClick={() => run(() => misTaskApi.autoReschedule(task.id), check.needsApproval ? "Sent for approval" : "Moved to a free time")}>Automatic Rescheduling</Btn>
            )}
          </div>
        )}
        {clash && !asking && (
          <p className="text-[12px] text-gray-700">
            {s ? <>First free time: <b>{fmtSchedule(s)}</b>. {check.needsApproval ? "It ends after the due date, so your superior must approve it." : "It is still on time, so it is moved at once and your superior is told."}</>
              : "No free time was found in the next 45 days. Ask for another time."}
          </p>
        )}

        {asking && (
          <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); run(async () => { await misTaskApi.askReschedule(task.id, form); setAsking(false); }, "Request sent to your superior"); }}>
            {[["Start", "startDate", "startTime"], ["Due", "dueDate", "dueTime"]].map(([l, d, t]) => (
              <div key={d} className="flex items-center gap-2 text-sm">
                <span className="w-10">{l}</span>
                <input type="date" aria-label={`New ${l.toLowerCase()} date`} value={form[d]} onChange={set(d)} className={field} />
                <input type="time" aria-label={`New ${l.toLowerCase()} time`} value={form[t]} onChange={set(t)} className={field} />
              </div>
            ))}
            <input value={form.reason} onChange={set("reason")} placeholder="Why must the time change?" aria-label="Reason" className={`${field} w-full`} />
            <div className="flex gap-2">
              <Btn type="submit" kind="submit" disabled={busy || !form.reason.trim() || !(form.startDate || form.dueDate)}>Send Request</Btn>
              <Btn kind="plain" onClick={() => setAsking(false)}>Back</Btn>
            </div>
          </form>
        )}

        {past.length > 0 && (
          <table className="w-full border-collapse text-[12px]">
            <thead className="bg-[#d9d9d9]"><tr>{["Asked", "New time", "Result"].map((h) => <th key={h} className="border border-[#b5b5b5] px-1.5 py-0.5 text-left">{h}</th>)}</tr></thead>
            <tbody>
              {past.map((r) => (
                <tr key={r.id} className="align-top">
                  <td className="border border-[#b5b5b5] px-1.5 py-0.5">{r.requestedByName}<br />{fmtDateTime(r.createdAt)}</td>
                  <td className="border border-[#b5b5b5] px-1.5 py-0.5">{fmtSchedule(r.newSchedule)}</td>
                  <td className="border border-[#b5b5b5] px-1.5 py-0.5"><b>{r.status === "Applied" ? "Moved automatically" : r.status}</b>{r.decidedByName ? ` by ${r.decidedByName}` : ""}{r.decisionNote ? `: ${r.decisionNote}` : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
