"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Moon, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { misTaskApi, OVERTIME_ASK, TASKS_CHANGED } from "@/lib/misTasks";

const CHECK_MS = 60 * 1000;          // look at the clock every minute (no API call unless near office end)
const FETCH_GAP_MS = 4 * 60 * 1000;  // at most one "my running tasks" call every 4 min near office end
const HOURS_MS = 60 * 60 * 1000;     // re-read the working hours every hour
const dismissKey = () => `misOtDismiss:${new Date().toISOString().slice(0, 10)}`;
const readDismissed = () => { try { return JSON.parse(localStorage.getItem(dismissKey()) || "[]"); } catch { return []; } };
const addDismissed = (ids) => {
  try { localStorage.setItem(dismissKey(), JSON.stringify([...new Set([...readDismissed(), ...ids])])); } catch {}
};

/**
 * Task clock vs working hours (mounted once, app-wide):
 *  1. Start / resume after working hours → "Start this as overtime?" (asked through startClock()).
 *  2. Shortly before office end, if any of my tasks is still running → "Work left? Continue as
 *     overtime, or the clock stops at office end." Ignoring it = the server stops the clock.
 */
export default function TaskClockGuard() {
  const [ask, setAsk] = useState(null);         // { message, resolve }
  const [remind, setRemind] = useState(null);   // { end, tasks: [] }
  const [busy, setBusy] = useState(false);
  const hours = useRef({ at: 0, data: null });
  const lastFetch = useRef(0);

  // 1. start-after-hours question
  useEffect(() => {
    window.__misClockGuard = true;
    const onAsk = (e) => setAsk(e.detail);
    window.addEventListener(OVERTIME_ASK, onAsk);
    return () => { window.__misClockGuard = false; window.removeEventListener(OVERTIME_ASK, onAsk); };
  }, []);
  const answer = (yes) => { ask?.resolve?.(yes); setAsk(null); };

  // 2. end-of-day reminder
  const check = useCallback(async (force = false) => {
    if (document.visibilityState !== "visible") return;
    const now = Date.now();
    if (!hours.current.data || now - hours.current.at > HOURS_MS) {
      try {
        const r = await misTaskApi.workHours();
        hours.current = { at: now, data: r?.data || null };
      } catch { return; }
    }
    const h = hours.current.data;
    if (!h?.endTodayUtc) return;                                  // day off
    const end = new Date(h.endTodayUtc).getTime();
    const from = end - (Number(h.reminderMinutes) || 0) * 60 * 1000;
    if (now < from || now >= end) return;
    if (!force && now - lastFetch.current < FETCH_GAP_MS) return;
    lastFetch.current = now;
    try {
      const r = await misTaskApi.list({ scope: "mine", status: "In Progress", perPage: 20 });
      const dismissed = readDismissed();
      const tasks = (r?.data?.items || []).filter((t) => t.isRunning && !t.runOvertime && !dismissed.includes(t.id));
      setRemind(tasks.length ? { end: h.end, tasks } : null);
    } catch { /* try again next minute */ }
  }, []);

  useEffect(() => {
    check();
    const t = setInterval(() => check(), CHECK_MS);
    const onChange = () => { lastFetch.current = 0; };
    window.addEventListener(TASKS_CHANGED, onChange);
    return () => { clearInterval(t); window.removeEventListener(TASKS_CHANGED, onChange); };
  }, [check]);

  const continueOvertime = async () => {
    setBusy(true);
    try {
      for (const t of remind.tasks) await misTaskApi.overtime(t.id);
      toast.success("Overtime on — the clock keeps counting after working hours");
      setRemind(null);
    } catch (e) {
      toast.error(e?.message || "Could not start overtime");
    } finally {
      setBusy(false);
    }
  };
  const stopAtEnd = () => {
    addDismissed(remind.tasks.map((t) => t.id));
    setRemind(null);
  };

  const box = ask
    ? {
      title: "Outside working hours",
      body: <p>{ask.message}</p>,
      yes: ["Start as overtime", () => answer(true)],
      no: ["Not now", () => answer(false)],
    }
    : remind
      ? {
        title: `Working hours end at ${remind.end}`,
        body: (
          <>
            <p>{remind.tasks.length === 1 ? "This task is" : "These tasks are"} still running:</p>
            <ul className="mt-1.5 space-y-0.5">
              {remind.tasks.map((t) => (
                <li key={t.id} className="text-gray-800"><b>{t.taskCode}</b> {t.title}{t.projectCode ? ` · ${t.projectCode}` : ""}</li>
              ))}
            </ul>
            <p className="mt-2">Work left? Continue as overtime to keep the clock counting after hours. Otherwise the clock stops at {remind.end}.</p>
          </>
        ),
        yes: ["Continue as overtime", continueOvertime],
        no: [`Stop at ${remind.end}`, stopAtEnd],
      }
      : null;
  if (!box) return null;

  return (
    <div className="fixed inset-0 z-[9996] flex items-center justify-center bg-black/30 p-4" role="dialog" data-state="open" aria-modal="true"
      aria-labelledby="mis-clock-guard-title">
      <div className="w-full max-w-md rounded-lg border border-gray-300 bg-white shadow-xl">
        <div className="flex items-center gap-2 border-b border-gray-200 bg-[#f4f4f4] px-4 py-2.5">
          <Moon size={15} className="text-purple-700" />
          <h2 id="mis-clock-guard-title" className="text-sm font-semibold text-gray-800">{box.title}</h2>
        </div>
        <div className="px-4 py-3 text-sm text-gray-700">{box.body}</div>
        <div className="flex justify-end gap-2 border-t border-gray-200 px-4 py-2.5">
          <button onClick={box.no[1]} disabled={busy}
            className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">{box.no[0]}</button>
          <button onClick={box.yes[1]} disabled={busy} data-shortcut="submit"
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60">
            {busy && <Loader2 size={14} className="animate-spin" />}{box.yes[0]}
          </button>
        </div>
      </div>
    </div>
  );
}
