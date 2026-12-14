"use client";

// Team Task block of the task detail panel: every member's part (start / done with a note),
// and for the creator: add members, edit a part, remove a member who has not started,
// send a Done part back, close the task early, cancel / restore.

import { useEffect, useState } from "react";
import {
  Ban, CheckCircle2, Pencil, Play, Plus, RotateCcw, Trash2, Undo2, Users, X,
} from "lucide-react";
import SearchableSelect from "@/components/common/SearchableSelect";
import { misTaskApi, PART_STYLE, fmtDateTime, loadTeamUsers } from "@/lib/misTasks";

const btn = "inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md border disabled:opacity-50";
const primary = `${btn} bg-blue-600 border-blue-600 text-white hover:bg-blue-700`;
const secondary = `${btn} bg-white border-gray-300 text-gray-700 hover:bg-gray-50`;
const small = "inline-flex items-center gap-1 px-2 py-1 text-xs rounded border disabled:opacity-50";
const area = "w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500";

/** Text for one member of the chain (activity rows of a team task). */
export const TEAM_ACTION_TEXT = {
  MEMBER_ADDED: (a) => <>added <b>{a.newValue}</b> to the team</>,
  MEMBER_REMOVED: (a) => <>removed <b>{a.oldValue}</b> from the team</>,
  PART_UPDATED: (a) => <>changed <b>{a.newValue}</b>’s part</>,
  PART_STARTED: () => <>started their part</>,
  PART_DONE: () => <>finished their part</>,
  PART_SENT_BACK: (a) => <>sent <b>{a.newValue}</b>’s part back</>,
  PART_CLOSED: (a) => <>closed <b>{a.newValue}</b>’s open part</>,
};

export default function TeamTaskPanel({ task, busy, run, confirm }) {
  const [note, setNote] = useState("");          // my "what I did"
  const [finishing, setFinishing] = useState(false);
  const [backFor, setBackFor] = useState(null);  // member id being sent back
  const [reason, setReason] = useState("");
  const [editFor, setEditFor] = useState(null);  // member id whose part is edited
  const [partText, setPartText] = useState("");
  const [adding, setAdding] = useState(false);
  const [users, setUsers] = useState([]);
  const [newUser, setNewUser] = useState("");
  const [newPart, setNewPart] = useState("");

  const members = task.members || [];
  const done = members.filter((m) => m.status === "Done").length;
  const manage = !!task.canManageTeam;
  const locked = !!task.isLocked;
  const live = !locked && task.status !== "Cancelled";

  useEffect(() => {
    if (!adding || users.length) return;
    loadTeamUsers().then(setUsers).catch(() => setUsers([]));
  }, [adding, users.length]);

  const reset = () => {
    setNote(""); setFinishing(false); setBackFor(null); setReason("");
    setEditFor(null); setPartText(""); setAdding(false); setNewUser(""); setNewPart("");
  };
  const act = (fn, ok) => run(async () => { await fn(); reset(); }, ok);
  const taken = new Set(members.map((m) => String(m.userId)));

  return (
    <div className="rounded-lg border border-indigo-200 bg-indigo-50/30 p-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold text-indigo-800 uppercase tracking-wide inline-flex items-center gap-1.5">
          <Users size={13} /> Team · {done}/{members.length} parts done
        </p>
        <div className="h-1.5 w-28 rounded bg-indigo-100 overflow-hidden" aria-hidden>
          <div className="h-full bg-emerald-500" style={{ width: `${members.length ? (done * 100) / members.length : 0}%` }} />
        </div>
      </div>

      <ul className="space-y-2">
        {members.map((m) => {
          const mine = m.id === task.myPartId;
          return (
            <li key={m.id} className={`rounded-md border bg-white p-2.5 space-y-1.5 ${mine ? "border-blue-300" : "border-gray-200"}`}>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-gray-800 truncate">
                  {m.userName}{m.empCode ? <span className="font-normal text-gray-500"> ({m.empCode})</span> : null}
                  {mine && <span className="ml-1 text-[10px] text-blue-600">you</span>}
                </span>
                <span className={`ml-auto text-[11px] px-2 py-0.5 rounded-full border font-medium whitespace-nowrap ${PART_STYLE[m.status] || ""}`}>{m.status}</span>
              </div>

              {editFor === m.id ? (
                <div className="space-y-1.5">
                  <textarea rows={2} value={partText} onChange={(e) => setPartText(e.target.value)} className={area} aria-label="Part" />
                  <div className="flex gap-2">
                    <button data-shortcut="save" className={primary} disabled={busy} onClick={() => act(() => misTaskApi.editPart(task.id, m.id, partText), "Part updated")}>Save</button>
                    <button className={secondary} onClick={() => setEditFor(null)}>Cancel</button>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-gray-700 whitespace-pre-wrap">{m.part || <span className="text-gray-400">No part written</span>}</p>
              )}

              <div className="text-[11px] text-gray-500 flex flex-wrap gap-x-3">
                {m.startedAt && <span>Started {fmtDateTime(m.startedAt)}</span>}
                {m.completedAt && <span>Done {fmtDateTime(m.completedAt)}</span>}
                {m.reworkCount > 0 && <span className="text-purple-700">Sent back ×{m.reworkCount}</span>}
              </div>
              {m.completionNote && m.status === "Done" && (
                <p className="text-sm text-gray-800 bg-emerald-50 border border-emerald-100 rounded px-2.5 py-1.5 whitespace-pre-wrap">{m.completionNote}</p>
              )}

              {/* my own part */}
              {mine && live && m.status === "Pending" && (
                <button className={primary} disabled={busy} onClick={() => act(() => misTaskApi.startPart(task.id, m.id), "Your part is started")}>
                  <Play size={14} /> Start my part
                </button>
              )}
              {mine && live && m.status === "In Progress" && (
                finishing ? (
                  <div className="space-y-1.5">
                    <textarea autoFocus rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What did you do?" className={area} />
                    <div className="flex gap-2">
                      <button className={primary} disabled={busy || !note.trim()} onClick={() => act(() => misTaskApi.finishPart(task.id, m.id, note.trim()), "Your part is done")}>
                        <CheckCircle2 size={14} /> Mark my part done
                      </button>
                      <button className={secondary} onClick={() => setFinishing(false)}>Cancel</button>
                    </div>
                  </div>
                ) : (
                  <button className={primary} disabled={busy} onClick={() => setFinishing(true)}><CheckCircle2 size={14} /> Done…</button>
                )
              )}

              {/* creator */}
              {manage && live && backFor !== m.id && editFor !== m.id && (
                <div className="flex flex-wrap gap-1.5">
                  {m.status !== "Done" && m.status !== "Closed" && (
                    <button className={`${small} border-gray-300 text-gray-600 hover:bg-gray-50`} onClick={() => { setEditFor(m.id); setPartText(m.part || ""); }}>
                      <Pencil size={11} /> Edit part
                    </button>
                  )}
                  {m.status === "Done" && (
                    <button className={`${small} border-purple-300 text-purple-700 hover:bg-purple-50`} onClick={() => { setBackFor(m.id); setReason(""); }}>
                      <Undo2 size={11} /> Send back
                    </button>
                  )}
                  {m.status === "Pending" && members.length > 1 && (
                    <button className={`${small} border-red-200 text-red-600 hover:bg-red-50`} disabled={busy}
                      onClick={() => confirm({
                        title: `Remove ${m.userName}?`, description: "They have not started; their part is dropped.",
                        confirmLabel: "Remove", variant: "destructive",
                        onConfirm: () => act(() => misTaskApi.removeMember(task.id, m.id), "Member removed"),
                      })}>
                      <Trash2 size={11} /> Remove
                    </button>
                  )}
                </div>
              )}
              {backFor === m.id && (
                <div className="space-y-1.5">
                  <textarea autoFocus rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What must be redone?" className={area} />
                  <div className="flex gap-2">
                    <button className={primary} disabled={busy || !reason.trim()} onClick={() => act(() => misTaskApi.sendBackPart(task.id, m.id, reason.trim()), "Part sent back")}>
                      <Undo2 size={14} /> Send back
                    </button>
                    <button className={secondary} onClick={() => setBackFor(null)}>Cancel</button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {manage && live && (
        adding ? (
          <div className="rounded-md border border-dashed border-indigo-300 bg-white p-2.5 space-y-1.5">
            <SearchableSelect options={users.filter((u) => !taken.has(u.value))} value={newUser}
              onChange={(v) => setNewUser(v ?? "")} placeholder="Pick a person" />
            <input value={newPart} onChange={(e) => setNewPart(e.target.value)} className={area} placeholder="Their part" aria-label="New member part" />
            <div className="flex gap-2">
              <button className={primary} disabled={busy || !newUser}
                onClick={() => act(() => misTaskApi.addMembers(task.id, [{ userId: Number(newUser), part: newPart.trim() || null }]), "Member added")}>
                <Plus size={14} /> Add
              </button>
              <button className={secondary} onClick={() => setAdding(false)}><X size={14} /> Cancel</button>
            </div>
          </div>
        ) : (
          <button className={secondary} onClick={() => setAdding(true)}><Plus size={14} /> Add member</button>
        )
      )}

      {/* whole task (creator) */}
      {task.canEdit && (
        <div className="flex flex-wrap gap-2 pt-1 border-t border-indigo-100">
          {live && done > 0 && done < members.length && (
            <button className={secondary} disabled={busy} onClick={() => confirm({
              title: `Close ${task.taskCode} now?`,
              description: "Parts still open are marked Closed and the task is locked as Done.",
              confirmLabel: "Close task",
              onConfirm: () => run(() => misTaskApi.setStatus(task.id, "Done"), "Team task closed"),
            })}>
              <CheckCircle2 size={14} /> Close task
            </button>
          )}
          {live && (
            <button className={secondary} disabled={busy} onClick={() => confirm({
              title: `Cancel ${task.taskCode}?`, description: "Members can no longer move their parts. It can be restored.",
              confirmLabel: "Cancel task", variant: "destructive",
              onConfirm: () => run(() => misTaskApi.setStatus(task.id, "Cancelled"), "Cancelled"),
            })}>
              <Ban size={14} /> Cancel
            </button>
          )}
          {task.status === "Cancelled" && (
            <button className={secondary} disabled={busy} onClick={() => run(() => misTaskApi.setStatus(task.id, "To Do"), "Restored")}>
              <RotateCcw size={14} /> Restore
            </button>
          )}
        </div>
      )}
      {!task.myPartId && !task.canEdit && <p className="text-[11px] text-gray-500">You can follow this task; only members move their own parts.</p>}
    </div>
  );
}
