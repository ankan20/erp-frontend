"use client";

// Promise Schedule: milestone dates promised to the client. The first promise
// never changes; each new date needs a reason and is kept as history.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { EdoxMark } from "@/components/common/EdoxLoader";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { getPageActions } from "@/components/common/PageActionButtons";
import { getPageAccess } from "@/helper/getPageAccess";
import { apiRequest } from "@/lib/apiClient";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import {
  PLAN, useProjectCode, todayIST, STATE_STYLE, Pill, Btn, longDay, qty, inputCls, thCls, tdCls,
} from "@/lib/planning";
import { serverDateTime } from "@/lib/serverTime";

const STATES = ["Overdue", "Due soon", "Open", "Achieved late", "Achieved on time"];
const EMPTY = { title: "", promisedDate: "", clientRef: "", description: "", activityKeys: [] };

function Field({ label, children }) {
  return (
    <label className="block space-y-1">
      <span className="block text-[11px] font-semibold uppercase text-gray-500">{label}</span>
      {children}
    </label>
  );
}

export default function Page() {
  const router = useRouter();
  const access = getPageAccess({ pageCode: "promise_schedule", pageType: "EDIT" });
  const canEdit = access.mode === "edit";
  const projectCode = useProjectCode();
  const [list, setList] = useState([]);
  const [counts, setCounts] = useState({});
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [acts, setActs] = useState([]);
  const [form, setForm] = useState(null);       // new milestone
  const [open, setOpen] = useState(null);       // detail
  const [rev, setRev] = useState({ newDate: "", reason: "" });
  const [actual, setActual] = useState("");

  const load = async () => {
    if (!projectCode) return;
    try {
      const r = await apiRequest({ url: `${PLAN.PROMISE.LIST}?projectCode=${projectCode}` });
      setList(r.data.items || []);
      setCounts(r.data.counts || {});
    } catch (e) {
      toast.error(e.message || "Could not load the promise schedule");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    if (projectCode) {
      apiRequest({ url: `${PLAN.L1.CURRENT}?projectCode=${projectCode}` })
        .then((r) => setActs(r.data || [])).catch(() => {});
    }
  }, [projectCode]); // eslint-disable-line react-hooks/exhaustive-deps

  const call = async (fn, after) => {
    setBusy(true);
    try {
      const r = await fn();
      toast.success(r.message || "Saved");
      await after?.(r);
    } catch (e) {
      toast.error(e.message || "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const openDetail = async (id) => {
    try {
      const r = await apiRequest({ url: `${PLAN.PROMISE.GET_BY_ID}${id}` });
      setOpen(r.data);
      setRev({ newDate: "", reason: "" });
      setActual(r.data.actualDate || "");
    } catch (e) {
      toast.error(e.message || "Could not open");
    }
  };

  const refreshOpen = async (r) => { setOpen(r.data); await load(); };

  if (!access.allowed) return <PageNotAvailable />;

  const shown = filter ? list.filter((m) => m.state === filter) : list;

  return (
    <HeaderWrapper header={<PageHeader actions={getPageActions({ router })} />}>
      <div className="space-y-3 p-3">
        <div className="flex flex-wrap items-center gap-2 rounded border border-gray-200 bg-white p-2">
          <button type="button" onClick={() => setFilter("")}
            className={`rounded px-2 py-1 text-[12px] font-semibold ${!filter ? "bg-gray-800 text-white" : "bg-gray-100"}`}>
            All {list.length}
          </button>
          {STATES.map((s) => (
            <button key={s} type="button" onClick={() => setFilter(filter === s ? "" : s)}
              className={`rounded px-2 py-1 text-[12px] font-semibold ${filter === s ? "ring-2 ring-gray-800" : ""} ${STATE_STYLE[s]}`}>
              {s} {counts[s] || 0}
            </button>
          ))}
          {canEdit && <div className="ml-auto"><Btn onClick={() => setForm({ ...EMPTY })}>+ New milestone</Btn></div>}
        </div>

        {loading ? (
          <div className="flex h-[200px] items-center justify-center"><EdoxMark size={28} /></div>
        ) : (
          <div className="overflow-auto rounded border border-gray-200 bg-white">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={thCls}>No</th>
                  <th className={thCls}>Milestone</th>
                  <th className={thCls}>Client ref</th>
                  <th className={thCls}>First promised</th>
                  <th className={thCls}>Promised now</th>
                  <th className={`${thCls} text-right`}>Slip (days)</th>
                  <th className={thCls}>Actual</th>
                  <th className={thCls}>State</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((m) => (
                  <tr key={m.id} className="cursor-pointer hover:bg-blue-50/50" onClick={() => openDetail(m.id)}>
                    <td className={`${tdCls} whitespace-nowrap`}>{m.milestoneNo}</td>
                    <td className={`${tdCls} min-w-[220px] font-medium`}>{m.title}</td>
                    <td className={tdCls}>{m.clientRef}</td>
                    <td className={`${tdCls} whitespace-nowrap`}>{longDay(m.promisedDate)}</td>
                    <td className={`${tdCls} whitespace-nowrap`}>{longDay(m.revisedDate)}
                      {m.revisionCount > 0 && <span className="ml-1 text-[11px] text-gray-500">({m.revisionCount}×)</span>}</td>
                    <td className={`${tdCls} text-right tabular-nums ${m.slipDays > 0 ? "text-red-600" : ""}`}>{m.slipDays || ""}</td>
                    <td className={`${tdCls} whitespace-nowrap`}>{m.actualDate ? longDay(m.actualDate) : ""}</td>
                    <td className={tdCls}><Pill text={m.state} cls={STATE_STYLE[m.state]} /></td>
                  </tr>
                ))}
                {!shown.length && (
                  <tr><td colSpan={8} className="p-6 text-center text-[13px] text-gray-500">No milestones yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* new milestone */}
      <Sheet open={!!form} onOpenChange={(o) => !o && setForm(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-[480px]">
          <SheetHeader>
            <SheetTitle>New milestone</SheetTitle>
            <SheetDescription>A date promised to the client.</SheetDescription>
          </SheetHeader>
          {form && (
            <div className="space-y-3 p-4">
              <Field label="Milestone *"><input className={inputCls} value={form.title} maxLength={300}
                onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
              <Field label="Promised date *"><input type="date" className={inputCls} value={form.promisedDate}
                onChange={(e) => setForm({ ...form, promisedDate: e.target.value })} /></Field>
              <Field label="Client reference (letter / MoM)"><input className={inputCls} value={form.clientRef}
                onChange={(e) => setForm({ ...form, clientRef: e.target.value })} /></Field>
              <Field label="Details"><textarea className={`${inputCls} h-[70px] py-1`} value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
              <Field label="Linked L1 activities (optional)">
                <div className="max-h-[200px] space-y-1 overflow-auto rounded border p-2">
                  {acts.map((a) => (
                    <label key={a.activityKey} className="flex items-center gap-2 text-[12px]">
                      <input type="checkbox" checked={form.activityKeys.includes(a.activityKey)}
                        onChange={(e) => setForm({ ...form, activityKeys: e.target.checked
                          ? [...form.activityKeys, a.activityKey] : form.activityKeys.filter((k) => k !== a.activityKey) })} />
                      {a.itemName}
                    </label>
                  ))}
                  {!acts.length && <div className="text-[12px] text-gray-500">No Approved L1 Schedule yet.</div>}
                </div>
              </Field>
              <div className="flex justify-end gap-2">
                <Btn kind="ghost" onClick={() => setForm(null)}>Cancel</Btn>
                <Btn disabled={busy || !form.title.trim() || !form.promisedDate}
                  onClick={() => call(() => apiRequest({ url: PLAN.PROMISE.CREATE, method: "POST", data: { ...form, projectCode } }),
                    async () => { setForm(null); await load(); })}>Save</Btn>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* detail */}
      <Sheet open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-[520px]">
          {open && (
            <>
              <SheetHeader>
                <SheetTitle>{open.milestoneNo} · {open.title}</SheetTitle>
                <SheetDescription><Pill text={open.state} cls={STATE_STYLE[open.state]} /></SheetDescription>
              </SheetHeader>
              <div className="space-y-4 p-4 text-[13px]">
                <div className="grid grid-cols-2 gap-2">
                  <div><div className="text-[11px] text-gray-500">First promised</div><b>{longDay(open.promisedDate)}</b></div>
                  <div><div className="text-[11px] text-gray-500">Promised now</div><b>{longDay(open.revisedDate)}</b>
                    {open.slipDays > 0 && <span className="ml-1 text-red-600">(+{open.slipDays} d)</span>}</div>
                  <div><div className="text-[11px] text-gray-500">Actual</div>{open.actualDate ? longDay(open.actualDate) : "—"}</div>
                  <div><div className="text-[11px] text-gray-500">Client ref</div>{open.clientRef || "—"}</div>
                </div>
                {open.description && <p className="whitespace-pre-wrap text-gray-700">{open.description}</p>}

                {open.activities?.length > 0 && (
                  <div>
                    <div className="mb-1 text-[11px] font-semibold uppercase text-gray-500">Linked activities</div>
                    {open.activities.map((a) => (
                      <div key={a.activityKey} className="flex justify-between border-b py-1">
                        <span>{a.itemName}</span>
                        <span className="tabular-nums text-gray-600">{qty(a.doneQty)} / {qty(a.plannedQty)} {a.unit}</span>
                      </div>
                    ))}
                  </div>
                )}

                {canEdit && !open.actualDate && (
                  <div className="space-y-2 rounded border border-gray-200 p-3">
                    <div className="text-[11px] font-semibold uppercase text-gray-500">Change the promised date</div>
                    <input type="date" className={inputCls} value={rev.newDate} onChange={(e) => setRev({ ...rev, newDate: e.target.value })} aria-label="New date" />
                    <textarea className={`${inputCls} h-[56px] py-1`} placeholder="Reason (required)" value={rev.reason}
                      onChange={(e) => setRev({ ...rev, reason: e.target.value })} aria-label="Reason" />
                    <div className="flex justify-end">
                      <Btn disabled={busy || !rev.newDate || !rev.reason.trim()}
                        onClick={() => call(() => apiRequest({ url: `${PLAN.PROMISE.REVISE_DATE}${open.id}`, method: "POST", data: rev }),
                          async (r) => { setRev({ newDate: "", reason: "" }); await refreshOpen(r); })}>Revise date</Btn>
                    </div>
                  </div>
                )}

                {canEdit && (
                  <div className="space-y-2 rounded border border-gray-200 p-3">
                    <div className="text-[11px] font-semibold uppercase text-gray-500">Achieved on</div>
                    <div className="flex gap-2">
                      <input type="date" className={inputCls} value={actual} max={todayIST()} onChange={(e) => setActual(e.target.value)} aria-label="Actual date" />
                      <Btn disabled={busy || !actual || actual === open.actualDate}
                        onClick={() => call(() => apiRequest({ url: `${PLAN.PROMISE.ACHIEVE}${open.id}`, method: "POST", data: { actualDate: actual } }), refreshOpen)}>Save</Btn>
                      {open.actualDate && (
                        <Btn kind="ghost" disabled={busy}
                          onClick={() => call(() => apiRequest({ url: `${PLAN.PROMISE.ACHIEVE}${open.id}`, method: "POST", data: { actualDate: null } }),
                            async (r) => { setActual(""); await refreshOpen(r); })}>Clear</Btn>
                      )}
                    </div>
                  </div>
                )}

                <div>
                  <div className="mb-1 text-[11px] font-semibold uppercase text-gray-500">Date history</div>
                  {open.revisions?.length ? open.revisions.map((r) => (
                    <div key={r.id} className="border-b py-1">
                      <div><b>{longDay(r.oldDate)}</b> → <b>{longDay(r.newDate)}</b></div>
                      <div className="text-gray-700">{r.reason}</div>
                      <div className="text-[11px] text-gray-500">{r.revisedBy} · {serverDateTime(r.revisedAt)}</div>
                    </div>
                  )) : <div className="text-gray-500">Never changed.</div>}
                </div>

                {canEdit && !open.revisions?.length && !open.actualDate && (
                  <div className="flex justify-end">
                    <Btn kind="danger" disabled={busy}
                      onClick={() => window.confirm("Delete this milestone?") && call(
                        () => apiRequest({ url: `${PLAN.PROMISE.DELETE}${open.id}`, method: "DELETE" }),
                        async () => { setOpen(null); await load(); })}>Delete</Btn>
                  </div>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </HeaderWrapper>
  );
}
