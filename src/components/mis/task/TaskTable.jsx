"use client";

// The task list: one line per task, coloured by priority, with Start / Finish / Assign Next on every line.
// Rows come from /mis/tasks (lists) or /mis/tasks/my-dashboard. In a team task the buttons move my own part.

import { useEffect, useState } from "react";
import { Check, Play, UserPlus } from "lucide-react";
import { toast } from "sonner";
import SearchableSelect from "@/components/common/SearchableSelect";
import { Btn, HrDialog, Notice } from "@/components/hr/common/HrKit";
import { CATEGORY_LABEL, PRIORITY_ROW, fmtDate, loadTeamUsers, misTaskApi, startClock } from "@/lib/misTasks";

const OPEN = ["To Do", "Pending", "In Progress", "On Hold"];
const cell = "border border-[#b5b5b5] px-2 py-1.5 align-middle";
const area = "w-full border border-[#8f8f8f] rounded-sm px-2 py-1 text-sm bg-white outline-none focus:border-blue-700";

/** My own work in this task: { status, waiting }, or null when somebody else does it. */
const myWork = (t, myId) => {
  if (t.planned) return null;
  if (t.isTeam) return t.myPartId ? { status: t.myPartStatus, waiting: t.myPartWaiting } : null;
  return t.ownerUserId === myId ? { status: t.status, waiting: false } : null;
};

/** Date with the time under it. iso = a moment in UTC; otherwise date + time as typed. */
function When({ iso, date, time, note, tone = "" }) {
  let d = date, h = time;
  if (iso) {
    const at = new Date(/Z|\+/.test(iso) ? iso : `${iso}Z`);
    const local = new Date(at.getTime() - at.getTimezoneOffset() * 60000).toISOString();
    d = local.slice(0, 10); h = local.slice(11, 16);
  }
  if (!d) return <span className="text-gray-500">Not set</span>;
  return (
    <div className={`leading-tight whitespace-nowrap ${tone}`}>
      <div>{fmtDate(d)}{h ? ` ${h}` : ""}</div>
      {note && <div className="text-[11px]">{note}</div>}
    </div>
  );
}

function RowButton({ icon: Icon, label, tone, disabled, title, onClick }) {
  return (
    <button type="button" disabled={disabled} title={title} onClick={onClick}
      className={`h-7 px-2 rounded-sm border text-[12px] text-black inline-flex items-center gap-1 whitespace-nowrap cursor-pointer
        disabled:cursor-not-allowed disabled:bg-[#efefef] disabled:border-[#c8c8c8] disabled:text-gray-400 ${tone}`}>
      <Icon size={13} aria-hidden /> {label}
    </button>
  );
}

function FinishDialog({ task, onClose, onDone }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (task.isTeam && !note.trim()) return toast.error("Write what you did");
    setBusy(true);
    try {
      if (task.isTeam) await misTaskApi.finishPart(task.id, task.myPartId, note.trim());
      else await misTaskApi.setStatus(task.id, "Done", note.trim());
      toast.success(task.isTeam ? "Your part is finished" : "Task finished");
      onDone();
    } catch (e) { toast.error(e?.message || "Could not finish the task"); setBusy(false); }
  };
  return (
    <HrDialog open keepOpen title="Finish task" width={480} onClose={onClose} footer={<>
      <Btn kind="plain" onClick={onClose}>Cancel</Btn>
      <Btn kind="approve" loading={busy} onClick={save}>Finish</Btn>
    </>}>
      <p className="text-[14px] font-semibold">{task.title}</p>
      <label className="block text-[13px] text-[#1c3a5e]">What did you do?{task.isTeam ? "" : " (optional)"}
        <textarea autoFocus rows={3} value={note} onChange={(e) => setNote(e.target.value)} className={`${area} text-black mt-1`} />
      </label>
      <p className="text-[12px] text-gray-600">{task.isTeam ? "The next person and the creator are told." : "The clock stops and the task is locked."}</p>
    </HrDialog>
  );
}

function NextDialog({ task, work, myId, onClose, onDone }) {
  const started = work.status === "In Progress" || work.status === "On Hold";
  const [people, setPeople] = useState(null);
  const [userId, setUserId] = useState("");
  const [part, setPart] = useState("");
  const [finish, setFinish] = useState(started);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    loadTeamUsers(task.projectCode).then((l) => alive && setPeople(l.filter((u) => u.value !== String(myId))))
      .catch(() => alive && setPeople([]));
    return () => { alive = false; };
  }, [task.projectCode, myId]);
  const save = async () => {
    if (!userId) return toast.error("Choose the next person");
    if (finish && !note.trim()) return toast.error("Write what you did");
    setBusy(true);
    try {
      const r = await misTaskApi.assignNext(task.id, { userId: Number(userId), part: part.trim() || null, finish, note: note.trim() });
      toast.success(r?.message || "Assigned");
      onDone();
    } catch (e) { toast.error(e?.message || "Could not assign the next person"); setBusy(false); }
  };
  return (
    <HrDialog open keepOpen title="Assign next person" width={520} onClose={onClose} footer={<>
      <Btn kind="plain" onClick={onClose}>Cancel</Btn>
      <Btn kind="submit" loading={busy} onClick={save}>{finish ? "Finish & Hand Over" : "Assign Next"}</Btn>
    </>}>
      <p className="text-[14px] font-semibold">{task.title}</p>
      <div className="text-[13px] text-[#1c3a5e]">Next person
        <SearchableSelect options={people || []} loading={!people} value={userId} onChange={(v) => setUserId(v ?? "")} placeholder="Choose the person" aria-label="Next person" />
        <span className="text-[12px] text-gray-600">{task.projectCode ? "People of this site." : "Anyone in the company."}</span>
      </div>
      <label className="block text-[13px] text-[#1c3a5e]">What should they do? (optional)
        <input value={part} onChange={(e) => setPart(e.target.value)} maxLength={2000} className={`${area} text-black`} />
      </label>
      {started ? (
        <label className="flex items-center gap-2 text-[13px]">
          <input type="checkbox" checked={finish} onChange={(e) => setFinish(e.target.checked)} /> My part is finished, hand over now
        </label>
      ) : <Notice>You have not started yet. They are told when it is their turn, after you finish.</Notice>}
      {started && (finish ? (
        <label className="block text-[13px] text-[#1c3a5e]">What did you do?
          <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} className={`${area} text-black`} />
        </label>
      ) : <p className="text-[12px] text-gray-600">You keep working. They are told when you finish.</p>)}
    </HrDialog>
  );
}

function Status({ t, work }) {
  const s = work?.status || t.status;
  if (t.planned) return <span className="text-gray-600">Planned</span>;
  if (work?.waiting) return <span className="text-gray-700">Waiting for {t.withName || "others"}</span>;
  if (t.acceptStatus === "Pending" && s === "To Do" && !t.isTeam) return <b className="text-[#7f6000]">{work ? "New, not started" : "Not accepted yet"}</b>;
  const shown = s === "Pending" || s === "To Do" ? "Not started" : s !== "Done" ? s : t.isTeam && (t.taskStatus || t.status) !== "Done" ? "My part finished" : "Finished";
  return <span className={s === "In Progress" ? "font-semibold text-[#1f3864]" : s === "Done" ? "font-semibold text-[#006100]" : ""}>{shown}</span>;
}

/** readOnly = somebody else's list: no buttons. */
export default function TaskTable({ rows, myId, openId, onOpen, readOnly = false, empty = "No tasks here" }) {
  const [dialog, setDialog] = useState(null);         // { kind, task, work }
  const [busy, setBusy] = useState(null);
  const close = () => setDialog(null);

  const start = async (t) => {
    setBusy(t.id);
    try {
      const r = t.isTeam ? await misTaskApi.startPart(t.id, t.myPartId) : await startClock(t.id);
      if (r) toast.success("Started");
    } catch (e) { toast.error(e?.message || "Could not start"); }
    setBusy(null);
  };

  const heads = ["Site Name", "Task Description", "Assigned By", "Task Type", "Start Date & Time", "Completion Date & Time", "Status", ...(readOnly ? [] : ["Action"])];
  return (
    <div className="bg-white">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1080px] border-collapse text-[13px]">
          <thead className="bg-[#d9d9d9]"><tr>{heads.map((h) => <th key={h} className="border border-[#b5b5b5] px-2 py-1.5 text-left font-semibold whitespace-nowrap">{h}</th>)}</tr></thead>
          <tbody>
            {!rows.length && <tr><td colSpan={heads.length} className={`${cell} py-8 text-center text-gray-600`}>{empty}</td></tr>}
            {rows.map((t, i) => {
              const work = myWork(t, myId);
              const s = work?.status || t.status;
              const over = s === "Done" || s === "Closed" || t.status === "Done" || t.status === "Cancelled";
              const colour = PRIORITY_ROW[t.priority] || PRIORITY_ROW.Scheduled;
              const started = s === "In Progress" || s === "On Hold";
              const turn = work?.waiting ? `It is with ${t.withName || "someone else"} now` : undefined;
              const doneAt = t.isTeam && t.myPartCompletedAt && s === "Done" ? t.myPartCompletedAt : t.completedAt;
              return (
                <tr key={t.id ? `t${t.id}` : `p${t.seriesId}-${i}`} tabIndex={t.id ? 0 : undefined}
                  onClick={() => t.id && onOpen(t.id)} onKeyDown={(e) => e.key === "Enter" && e.target === e.currentTarget && t.id && onOpen(t.id)}
                  className={`${t.id ? "cursor-pointer hover:brightness-95" : ""} ${over ? "bg-white text-gray-600" : colour.row} ${t.id && t.id === openId ? "outline-2 -outline-offset-2 outline-[#4d8ea3]" : ""}`}>
                  <td className={`${cell} border-l-[6px] ${colour.edge}`}>
                    {t.projectName || t.projectCode || "Company"}
                    {t.projectName && <div className="text-[11px] text-gray-600">{t.projectCode}</div>}
                  </td>
                  <td className={`${cell} min-w-[240px] max-w-[440px]`}>
                    <div className={`font-semibold text-[14px] break-words ${t.status === "Cancelled" ? "line-through" : "text-black"}`}>{t.title}</div>
                    {(t.part || t.description) && <div className="text-[12px] text-gray-700 line-clamp-2 break-words">{t.part ? `My part: ${t.part}` : t.description}</div>}
                  </td>
                  <td className={cell}>{t.category === "solo" ? "Self" : t.assignedByName || "-"}</td>
                  <td className={cell}>{CATEGORY_LABEL[t.category]}{t.taskType && <div className="text-[11px] text-gray-600">{t.taskType}</div>}</td>
                  <td className={cell}>{t.startedAt ? <When iso={t.startedAt} note="Started" /> : <When date={t.startDate} time={t.startTime} note="Planned" />}</td>
                  <td className={cell}>{s === "Done" && doneAt ? <When iso={doneAt} note="Finished" tone="text-[#006100]" />
                    : <When date={t.dueDate} time={t.dueTime} note={t.isOverdue ? "Overdue" : "Due"} tone={t.isOverdue ? "text-red-700 font-semibold" : ""} />}</td>
                  <td className={cell}><Status t={t} work={work} /></td>
                  {!readOnly && (
                    <td className={`${cell} w-[270px]`} onClick={(e) => e.stopPropagation()}>
                      {!work ? <span className="text-[12px] text-gray-600">{t.planned ? "Comes on its day" : over ? "-" : t.isTeam ? "With the team" : `With ${t.ownerName || "someone else"}`}</span>
                        : over || !OPEN.includes(s) ? <span className="text-[12px] text-gray-600">-</span> : (
                          <div className="flex gap-1.5">
                            <RowButton icon={Play} label={s === "On Hold" ? "Resume" : "Start"} tone="bg-[#a9d18e] border-[#6a9a4b]"
                              disabled={s === "In Progress" || !!turn || busy === t.id} title={turn || (s === "In Progress" ? "Already started" : "Start the work")} onClick={() => start(t)} />
                            <RowButton icon={Check} label="Finish" tone="bg-[#7fc3d4] border-[#4d8ea3]" disabled={!started}
                              title={started ? "The work is finished" : turn || "Press Start first"} onClick={() => setDialog({ kind: "finish", task: t })} />
                            <RowButton icon={UserPlus} label="Assign Next" tone="bg-[#f4d47c] border-[#b38f2a]"
                              title="Give the work to the next person" onClick={() => setDialog({ kind: "next", task: t, work })} />
                          </div>
                        )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-4 border border-t-0 border-[#b5b5b5] px-2 py-1 text-[12px] text-gray-700">
        <span>Priority:</span>
        {Object.entries(PRIORITY_ROW).map(([p, c]) => (
          <span key={p} className="inline-flex items-center gap-1.5"><i className={`inline-block w-7 h-3.5 border border-[#b5b5b5] border-l-[6px] ${c.edge} ${c.row}`} aria-hidden />{p}</span>
        ))}
      </div>
      {dialog?.kind === "finish" && <FinishDialog task={dialog.task} onClose={close} onDone={close} />}
      {dialog?.kind === "next" && <NextDialog task={dialog.task} work={dialog.work} myId={myId} onClose={close} onDone={close} />}
    </div>
  );
}
