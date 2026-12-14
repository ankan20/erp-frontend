"use client";

// Connect To-Do: a small personal list — whom to connect, purpose, when.
// Reminders (WhatsApp + in-app) go to the creator 5 min before and at the time (backend job).
// Closing an item asks "what happened" and, optionally, when to connect next —
// that makes a new open item for the same person. Items chained that way show
// as one thread: the latest talk on top, earlier ones folded under it.
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Plus, Check, Pencil, Trash2, X, RotateCcw, Loader2, ChevronRight, ChevronDown, CornerDownRight } from "lucide-react";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import SearchableSelect from "@/components/common/SearchableSelect";

const EP = API_ENDPOINTS.CONNECT_TODO;

const btn = "inline-flex items-center gap-1 px-3 py-1.5 rounded text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed";
const BTN_PRIMARY = `${btn} bg-[#4f86b9] text-white hover:bg-[#3f76a9]`;
const BTN_PLAIN = `${btn} border border-gray-300 bg-white hover:bg-gray-50`;
const INPUT = "border border-gray-300 rounded px-2 py-1.5 text-sm bg-white focus:outline-none focus:border-[#4f86b9]";
const TH = "px-2 py-1.5 text-left font-semibold border border-gray-300";
const TD = "px-2 py-1.5 border border-gray-200 align-top";

const STATUS_CLASS = {
  OPEN: "bg-blue-100 text-blue-700",
  DONE: "bg-green-100 text-green-700",
  CANCELLED: "bg-gray-200 text-gray-600",
};
const STATUS_LABEL = { OPEN: "Open", DONE: "Done", CANCELLED: "Cancelled" };
const TABS = [["all", "All"], ["open", "Open"], ["done", "Done"]];

// ISO (UTC) → value for <input type="datetime-local"> in the browser's time
const toLocalInput = (iso) => {
  const d = iso ? new Date(iso) : new Date(Date.now() + 30 * 60000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const toIso = (local) => (local ? new Date(local).toISOString() : null);
const fmt = (iso) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
const ts = (iso) => new Date(iso).getTime();

// linkedUserId = an ERP user; linkedName = anyone else, typed (only one is set)
const emptyForm = () => ({ contactName: "", contactPhone: "", linkedUserId: "", linkedName: "", description: "", remindAt: toLocalInput() });

// Follow-up chains → threads: [{ id: rootId, items: [oldest … latest], latest }]
function buildThreads(items) {
  const byId = new Map(items.map((it) => [it.id, it]));
  const rootOf = (it) => {
    let cur = it;
    const seen = new Set();
    while (cur.parentId && byId.has(cur.parentId) && !seen.has(cur.id)) {
      seen.add(cur.id);
      cur = byId.get(cur.parentId);
    }
    return cur.id;
  };
  const groups = new Map();
  for (const it of items) {
    const r = rootOf(it);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(it);
  }
  const threads = [...groups.entries()].map(([id, list]) => {
    list.sort((a, b) => ts(a.remindAt) - ts(b.remindAt) || a.id - b.id);
    return { id, items: list, latest: list[list.length - 1] };
  });
  // open threads first (soonest time on top), then closed ones (latest first)
  return threads.sort((a, b) => {
    const ao = a.latest.status === "OPEN", bo = b.latest.status === "OPEN";
    if (ao !== bo) return ao ? -1 : 1;
    return ao ? ts(a.latest.remindAt) - ts(b.latest.remindAt) : ts(b.latest.remindAt) - ts(a.latest.remindAt);
  });
}

export default function ConnectTodo() {
  const [filter, setFilter] = useState("all");
  const [items, setItems] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(emptyForm);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [closing, setClosing] = useState(null); // item whose "Done" dialog is open
  const [expanded, setExpanded] = useState({}); // threadId → true

  const load = useCallback(() => {
    return apiRequest({ url: EP.ITEMS, params: { status: "all" } })
      .then((r) => setItems(r?.data?.items || []))
      .catch((e) => toast.error(e.message || "Could not load the list"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    apiRequest({ url: EP.USERS })
      .then((r) => setUsers(r?.data?.users || []))
      .catch(() => {});
  }, []);

  const threads = useMemo(() => {
    const all = buildThreads(items);
    if (filter === "open") return all.filter((t) => t.latest.status === "OPEN");
    if (filter === "done") return all.filter((t) => t.latest.status !== "OPEN");
    return all;
  }, [items, filter]);

  const counts = useMemo(() => {
    const all = buildThreads(items);
    const open = all.filter((t) => t.latest.status === "OPEN").length;
    return { all: all.length, open, done: all.length - open };
  }, [items]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    if (!form.contactName.trim()) return toast.error("Enter whom to connect");
    if (!form.remindAt) return toast.error("Enter the time");
    setSaving(true);
    try {
      const data = {
        ...form,
        linkedUserId: form.linkedUserId || null,
        linkedName: form.linkedUserId ? null : form.linkedName.trim() || null,
        remindAt: toIso(form.remindAt),
      };
      if (editId) await apiRequest({ url: `${EP.ITEMS}/${editId}`, method: "PUT", data });
      else await apiRequest({ url: EP.ITEMS, method: "POST", data });
      toast.success(editId ? "Saved" : "Added — you'll get a reminder");
      setForm(emptyForm());
      setEditId(null);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (it) => {
    setEditId(it.id);
    setForm({
      contactName: it.contactName || "",
      contactPhone: it.contactPhone || "",
      linkedUserId: it.linkedUserId || "",
      linkedName: it.linkedUserId ? "" : it.linkedName || "",
      description: it.description || "",
      remindAt: toLocalInput(it.remindAt),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const setStatus = async (it, status, extra = {}) => {
    try {
      const r = await apiRequest({ url: `${EP.ITEMS}/${it.id}/status`, method: "POST", data: { status, ...extra } });
      toast.success(r?.data?.next ? `Done — next connect on ${fmt(r.data.next.remindAt)}` : "Updated");
      load();
      return true;
    } catch (err) {
      toast.error(err.message);
      return false;
    }
  };

  const remove = async (it) => {
    if (!window.confirm(`Delete this entry for "${it.contactName}"?`)) return;
    try {
      await apiRequest({ url: `${EP.ITEMS}/${it.id}`, method: "DELETE" });
      toast.success("Deleted");
      load();
    } catch (err) { toast.error(err.message); }
  };

  const now = Date.now();

  const row = (it, { no, thread, sub }) => {
    const late = it.status === "OPEN" && ts(it.remindAt) < now;
    const count = thread?.items.length || 0;
    const open = thread && expanded[thread.id];
    const bg = late ? "bg-red-50" : sub ? "bg-[#f7f9fb] text-gray-600" : "bg-white";
    return (
      <tr key={it.id} className={`${bg} ${editId === it.id ? "outline outline-2 outline-[#4f86b9]" : ""}`}>
        <td className={`${TD} text-gray-500 whitespace-nowrap`}>
          {sub ? "" : (
            count > 1 ? (
              <button
                type="button"
                onClick={() => setExpanded((e) => ({ ...e, [thread.id]: !e[thread.id] }))}
                className="inline-flex items-center gap-0.5 cursor-pointer hover:text-[#4f86b9]"
                title={open ? "Hide earlier talks" : "Show earlier talks"}
              >
                {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}{no}
              </button>
            ) : <span className="pl-[14px]">{no}</span>
          )}
        </td>
        <td className={TD}>
          <div className={`flex items-start gap-1 ${sub ? "pl-3" : ""}`}>
            {sub && <CornerDownRight size={13} className="mt-0.5 shrink-0 text-gray-400" />}
            <div>
              <div className="font-medium">{it.contactName}</div>
              {it.contactPhone && <a href={`tel:${it.contactPhone}`} className="text-xs text-[#4f86b9] hover:underline">{it.contactPhone}</a>}
              {!sub && count > 1 && (
                <div className="text-[11px] text-gray-500">{count} talks in thread</div>
              )}
            </div>
          </div>
        </td>
        <td className={TD}>{it.linkedUserName || <span className="text-gray-400">—</span>}</td>
        <td className={`${TD} whitespace-pre-wrap`}>{it.description || <span className="text-gray-400">—</span>}</td>
        <td className={`${TD} whitespace-nowrap ${late ? "text-red-600 font-medium" : ""}`}>
          {fmt(it.remindAt)}
          {late && <div className="text-[11px]">overdue</div>}
        </td>
        <td className={TD}>
          <span className={`px-1.5 py-0.5 rounded text-xs ${STATUS_CLASS[it.status]}`}>{STATUS_LABEL[it.status]}</span>
        </td>
        <td className={`${TD} whitespace-pre-wrap`}>{it.updateNote || <span className="text-gray-400">—</span>}</td>
        <td className={`${TD} whitespace-nowrap`}>
          {it.status === "OPEN" ? (
            <>
              <IconBtn title="Done / update" className="text-green-700 hover:bg-green-50" onClick={() => setClosing(it)}><Check size={15} /></IconBtn>
              <IconBtn title="Edit" onClick={() => startEdit(it)}><Pencil size={15} /></IconBtn>
              <IconBtn title="Cancel" className="text-gray-500" onClick={() => setStatus(it, "CANCELLED")}><X size={15} /></IconBtn>
            </>
          ) : (
            <IconBtn title="Reopen" onClick={() => setStatus(it, "OPEN")}><RotateCcw size={15} /></IconBtn>
          )}
          <IconBtn title="Delete" className="text-red-600 hover:bg-red-50" onClick={() => remove(it)}><Trash2 size={15} /></IconBtn>
        </td>
      </tr>
    );
  };

  return (
    <div className="p-3 space-y-3 max-w-7xl">
      {/* Add / edit — one line */}
      <form onSubmit={save} className="rounded border border-gray-300 bg-[#f5f8fb] p-2 flex flex-wrap items-end gap-2">
        <label className="flex flex-col text-xs text-gray-600">
          To *
          <input className={`${INPUT} w-44`} placeholder="Whom to connect" value={form.contactName} onChange={set("contactName")} maxLength={150} />
        </label>
        <label className="flex flex-col text-xs text-gray-600">
          Phone
          <input className={`${INPUT} w-32`} placeholder="Optional" value={form.contactPhone} onChange={set("contactPhone")} maxLength={20} />
        </label>
        <div className="flex flex-col text-xs text-gray-600 w-48">
          Linked person
          <SearchableSelect
            options={users}
            value={form.linkedUserId || form.linkedName}
            onChange={(v, item) => setForm((f) => (item
              ? { ...f, linkedUserId: item.id, linkedName: "" }
              : { ...f, linkedUserId: "", linkedName: v || "" }))}
            allowCustom
            customLabel={(text) => `Use name “${text}”`}
            searchPlaceholder="ERP user, or type any name"
            labelKey="name"
            valueKey="id"
            searchKeys={["name", "empCode"]}
            placeholder="Optional"
            clearLabel="— None —"
            buttonClassName="h-[34px] border-gray-300 rounded text-sm"
          />
        </div>
        <label className="flex flex-col text-xs text-gray-600 flex-1 min-w-[200px]">
          Purpose
          <input className={INPUT} placeholder="What to talk about" value={form.description} onChange={set("description")} />
        </label>
        <label className="flex flex-col text-xs text-gray-600">
          Time *
          <input type="datetime-local" className={INPUT} value={form.remindAt} onChange={set("remindAt")} />
        </label>
        <button type="submit" className={BTN_PRIMARY} disabled={saving}>
          {saving ? <Loader2 className="animate-spin" size={15} /> : editId ? <Check size={15} /> : <Plus size={15} />}
          {editId ? "Save" : "Add"}
        </button>
        {editId && (
          <button type="button" className={BTN_PLAIN} onClick={() => { setEditId(null); setForm(emptyForm()); }}>
            <X size={15} /> Cancel
          </button>
        )}
      </form>

      <div className="flex items-center gap-2">
        <div className="inline-flex rounded border border-gray-300 overflow-hidden text-sm">
          {TABS.map(([f, label]) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 cursor-pointer ${filter === f ? "bg-[#4f86b9] text-white" : "bg-white hover:bg-gray-50"}`}
            >
              {label} <span className="opacity-70">({counts[f]})</span>
            </button>
          ))}
        </div>
        <span className="text-xs text-gray-500">WhatsApp reminder to you 5 min before and on time.</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse bg-white">
          <thead className="bg-[#dbe5ef] text-gray-700">
            <tr>
              <th className={`${TH} w-12`}>#</th>
              <th className={TH}>To</th>
              <th className={`${TH} w-36`}>Linked Person</th>
              <th className={TH}>Purpose</th>
              <th className={`${TH} w-36`}>Time</th>
              <th className={`${TH} w-24`}>Status</th>
              <th className={TH}>Update</th>
              <th className={`${TH} w-28`}>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} className={`${TD} text-center text-gray-500 py-6`}><Loader2 className="inline animate-spin mr-1" size={15} />Loading…</td></tr>
            ) : threads.length === 0 ? (
              <tr><td colSpan={8} className={`${TD} text-center text-gray-500 py-6`}>Nothing here.</td></tr>
            ) : threads.map((t, i) => (
              <Fragment key={t.id}>
                {row(t.latest, { no: i + 1, thread: t })}
                {expanded[t.id] && t.items.slice(0, -1).reverse().map((it) => row(it, { sub: true }))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      {closing && (
        <DoneDialog
          item={closing}
          onClose={() => setClosing(null)}
          onSubmit={async (data) => { if (await setStatus(closing, "DONE", data)) setClosing(null); }}
        />
      )}
    </div>
  );
}

function IconBtn({ title, className = "", onClick, children }) {
  return (
    <button type="button" title={title} aria-label={title} onClick={onClick} className={`p-1.5 rounded hover:bg-gray-100 cursor-pointer ${className}`}>
      {children}
    </button>
  );
}

function DoneDialog({ item, onClose, onSubmit }) {
  const [note, setNote] = useState(item.updateNote || "");
  const [next, setNext] = useState(false);
  const [nextAt, setNextAt] = useState(() => toLocalInput(new Date(Date.now() + 86400000).toISOString()));
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    await onSubmit({ updateNote: note, nextAt: next ? toIso(nextAt) : null });
    setBusy(false);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-[720px]">
        <DialogHeader>
          <DialogTitle>Done — {item.contactName}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <label className="flex flex-col text-xs text-gray-600 gap-1">
            Update (what was discussed)
            <textarea className={`${INPUT} min-h-[80px]`} value={note} onChange={(e) => setNote(e.target.value)} autoFocus />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={next} onChange={(e) => setNext(e.target.checked)} className="h-4 w-4 accent-[#4f86b9]" />
            Follow up again (adds to the same thread)
          </label>
          {next && (
            <label className="flex flex-col text-xs text-gray-600 gap-1">
              Next connect time
              <input type="datetime-local" className={INPUT} value={nextAt} onChange={(e) => setNextAt(e.target.value)} />
            </label>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className={BTN_PLAIN} onClick={onClose}>Close</button>
            <button type="submit" className={BTN_PRIMARY} disabled={busy}>
              {busy ? <Loader2 className="animate-spin" size={15} /> : <Check size={15} />} Mark done
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
