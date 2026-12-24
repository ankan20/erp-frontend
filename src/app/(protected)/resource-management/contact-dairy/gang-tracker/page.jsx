"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CircleAlert, Download, HardHat, Loader2, MapPin, MessageCircle, MessageSquare, MessageSquarePlus, Phone, Plus, Truck, Upload, UserCheck, Users, X } from "lucide-react";
import { toast } from "sonner";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import DataTable from "@/components/common/DataTable";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import { getPageActions } from "@/components/common/PageActionButtons";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import MemberFormModal from "@/components/gang-tracker/MemberFormModal";
import { mergeTrades, sameTrade } from "@/components/gang-tracker/shared";
import ProjectPicker, { refreshGangProjects } from "@/components/gang-tracker/ProjectPicker";
import ConversationsPanel, { NewConversationDrawer, StepForm, emptyStep, stepPayload } from "@/components/gang-tracker/ConversationsPanel";
import MobilizationPanel from "@/components/gang-tracker/MobilizationPanel";
import GangFormModal, { EMPTY_GANG, gangToForm } from "@/components/gang-tracker/GangFormModal";
import GangBulkUpload from "@/components/gang-tracker/GangBulkUpload";
import { downloadReport } from "@/lib/excel/erpExcel";

// ─── helpers ────────────────────────────────────────────────────────────────
function todayStr() {
  return new Date().toISOString().slice(0, 10);
}
function getInitials(name = "") {
  return name.split(" ").filter(Boolean).map((w) => w[0]).join("").toUpperCase().slice(0, 2);
}
const AVATAR_BG = ["bg-blue-700","bg-indigo-600","bg-violet-600","bg-emerald-600","bg-orange-500","bg-teal-600"];
function avatarBg(name = "") { return AVATAR_BG[(name.charCodeAt(0) || 0) % AVATAR_BG.length]; }

// ─── status styles ───────────────────────────────────────────────────────────
// Linked status = is the gang leader interested in working with us (set on Active Gang Members)
const MEMBER_STATUSES = ["Interested", "Not interested"];
const STATUS_STYLE = {
  Interested:       "bg-emerald-100 text-emerald-700 border-emerald-200",
  "Not interested": "bg-gray-100   text-gray-500   border-gray-200",
};
const STATUS_DOT = {
  Interested:       "bg-emerald-500",
  "Not interested": "bg-gray-400",
};
// Communication status = where the talk with an active gang leader stands.
// Picking anything but "Talk scheduled" opens a new conversation with them.
const TALK_SCHEDULED = "Talk scheduled";
const COMM_STATUSES = [TALK_SCHEDULED, "Yet to be confirmed", "Plan for site visit", "Plan for office discussion"];
const COMM_STYLE = {
  [TALK_SCHEDULED]:             "bg-blue-50 text-blue-700 border-blue-200",
  "Yet to be confirmed":        "bg-amber-50 text-amber-700 border-amber-200",
  "Plan for site visit":        "bg-violet-50 text-violet-700 border-violet-200",
  "Plan for office discussion": "bg-teal-50 text-teal-700 border-teal-200",
};

// Current = where their gang actually is, worked out from Gang Mobilization and conversations
const CURRENT = {
  Deployed:          { cls: "bg-blue-100 text-blue-700 border-blue-200",       dot: "bg-blue-500",    hint: "Gang on site at full strength" },
  "Partly deployed": { cls: "bg-sky-50 text-sky-700 border-sky-200",          dot: "bg-sky-500",     hint: "Some of the gang is on site" },
  Mobilising:        { cls: "bg-violet-50 text-violet-700 border-violet-200", dot: "bg-violet-500",  hint: "On a requirement, nobody on site yet" },
  Talking:           { cls: "bg-amber-50 text-amber-700 border-amber-200",    dot: "bg-amber-500",   hint: "An open conversation" },
  Available:         { cls: "bg-emerald-50 text-emerald-700 border-emerald-200", dot: "bg-emerald-500", hint: "Interested, nothing in progress" },
  Inactive:          { cls: "bg-gray-100 text-gray-500 border-gray-200",      dot: "bg-gray-400",    hint: "Contact status inactive, or not interested" },
};
const CURRENT_ORDER = Object.keys(CURRENT);
function currentOf(m) {
  const mob = m.mobilization;
  if (mob?.mobilizations) {
    if (mob.deployed && mob.deployed >= mob.planned) return "Deployed";
    if (mob.deployed) return "Partly deployed";
    return "Mobilising";
  }
  if (!m.gangActive || m.status === "Not interested") return "Inactive";
  if (m.talks?.open) return "Talking";
  return "Available";
}

const STATIC_SKILLS = ["Electrician","Plumber","Welder","Mason","Carpenter","Painter","Helper","Supervisor","Driver","Fitter","Scaffolder","Other"];
const EMPTY_FORM = { name:"", skill:"Electrician", mobile:"", whatsapp:"", location:"", status:"Interested", site:"", followup:"", notes:"", gangActive:false, capacity:"" };

// ─── sub-components ──────────────────────────────────────────────────────────
function StatusBadge({ status }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11px] px-2.5 py-0.5 rounded-full border font-medium ${STATUS_STYLE[status] || "bg-gray-100 text-gray-600 border-gray-200"}`}>
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${STATUS_DOT[status] || "bg-gray-400"}`} />
      {status}
    </span>
  );
}

// small borderless icon button for table rows
function IconBtn({ icon: Icon, title, onClick }) {
  return (
    <button type="button" title={title} aria-label={title} onClick={onClick}
      className="w-7 h-7 rounded-md inline-flex items-center justify-center text-gray-400 hover:text-blue-700 hover:bg-blue-50 transition-colors">
      <Icon className="w-4 h-4" />
    </button>
  );
}

// a pill that is a <select>: change a status right in the table row
function PillSelect({ value, options, styles, placeholder, onChange, title }) {
  return (
    <select value={value || ""} title={title} onClick={(e) => e.stopPropagation()} onChange={(e) => onChange(e.target.value)}
      className={`text-[11px] font-medium rounded-full border pl-2.5 pr-6 py-0.5 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/30 max-w-[190px] ${
        styles[value] || "bg-white text-gray-400 border-dashed border-gray-300"}`}>
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}

function FollowupChip({ date }) {
  const t = todayStr();
  if (!date) return <span className="text-gray-300 text-xs">—</span>;
  if (date < t)   return <span className="text-xs px-2 py-0.5 rounded bg-red-50 text-red-600 border border-red-100 inline-flex items-center gap-1"><CircleAlert className="w-3 h-3"/>{date}</span>;
  if (date === t) return <span className="text-xs px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-100 inline-flex items-center gap-1"><AlertTriangle className="w-3 h-3"/>Today</span>;
  return <span className="text-xs px-2 py-0.5 rounded bg-gray-50 text-gray-600 border border-gray-200">{date}</span>;
}

function Modal({ open, onClose, title, children, footer, wide = false }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-start justify-center p-4 overflow-y-auto"
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`bg-white rounded-xl border border-gray-200 shadow-xl w-full ${wide ? "max-w-2xl" : "max-w-lg"} my-8 flex flex-col transition-[max-width]`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="text-sm font-bold text-gray-800">{title}</h2>
          <button onClick={onClose} className="w-7 h-7 rounded-full flex items-center justify-center text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"><X className="w-4 h-4"/></button>
        </div>
        <div className="p-5 space-y-3 flex-1 overflow-y-auto">{children}</div>
        {footer && <div className="flex justify-end gap-2 px-5 py-3 border-t border-gray-100 bg-gray-50 rounded-b-xl">{footer}</div>}
      </div>
    </div>
  );
}

// compact one-line KPI tile (label left, number right; description on hover)
function Kpi({ label, value, color, bg, sub }) {
  return (
    <div className={`${bg} rounded-lg border px-3 py-1.5 flex items-center justify-between gap-2`} title={sub}>
      <p className="text-[10px] text-gray-500 font-semibold uppercase tracking-wide truncate">{label}</p>
      <p className={`text-lg leading-6 font-bold ${color}`}>{value}</p>
    </div>
  );
}

const TALK_STYLE = {
  Scheduled: "bg-amber-50 text-amber-700 border-amber-200",
  Ongoing:   "bg-blue-50 text-blue-700 border-blue-200",
  Waiting:   "bg-violet-50 text-violet-700 border-violet-200",
};
// open-conversation summary for a member row
function TalkCell({ talks, lastLog, onClick }) {
  const note = lastLog && (
    <p className="text-[11px] text-gray-500 truncate max-w-[220px] mt-0.5" title={lastLog.note}>
      <span className="text-gray-400">{lastLog.date}:</span> {lastLog.note}
    </p>
  );
  if (!talks?.open) return note || <span className="text-gray-300 text-xs">—</span>;
  const t = todayStr();
  const d = talks.nextFollowup;
  return (
    <button onClick={onClick} className="text-left max-w-[220px] group/talk" title="Open this person's conversations">
      <span className="flex items-center gap-1.5">
        <span className={`text-[10px] px-1.5 py-0.5 rounded border font-medium ${TALK_STYLE[talks.status] || "bg-gray-50 text-gray-600 border-gray-200"}`}>{talks.status}</span>
        {talks.open > 1 && <span className="text-[10px] text-gray-400">+{talks.open - 1} more</span>}
        {d && <span className={`text-[10px] ${d < t ? "text-red-600 font-semibold" : d === t ? "text-amber-700 font-semibold" : "text-gray-400"}`}>
          {d < t ? "overdue" : d === t ? "today" : d}{talks.nextWithMe ? "" : " (other)"}
        </span>}
      </span>
      <span className="block text-xs text-gray-600 truncate group-hover/talk:text-blue-700 mt-0.5">{talks.topic}</span>
      {note}
    </button>
  );
}

// current status + what this member's gang has on site (they are its gang leader)
function CurrentCell({ m, onOpenMob }) {
  const cur = currentOf(m);
  const c = CURRENT[cur];
  const mob = m.mobilization;
  return (
    <div title={c.hint}>
      <span className={`inline-flex items-center gap-1.5 text-[11px] px-2.5 py-0.5 rounded-full border font-medium whitespace-nowrap ${c.cls}`}>
        <span className={`w-1.5 h-1.5 rounded-full ${c.dot}`} />{cur}
      </span>
      {mob?.mobilizations > 0 && <div className="mt-1"><MobilizedCell mob={mob} onClick={onOpenMob} /></div>}
    </div>
  );
}

function MobilizedCell({ mob, onClick }) {
  const pct = mob.planned ? Math.round((mob.deployed / mob.planned) * 100) : 0;
  const full = mob.planned && mob.deployed >= mob.planned;
  return (
    <button onClick={onClick} className="text-left min-w-[130px] group/mob" title="Open in Gang Mobilization">
      <span className="flex items-center gap-2">
        <span className="h-1.5 w-14 rounded-full bg-gray-200 overflow-hidden shrink-0">
          <span className={`block h-full rounded-full ${full ? "bg-emerald-500" : mob.deployed ? "bg-amber-500" : "bg-gray-400"}`} style={{ width: `${Math.min(100, pct)}%` }} />
        </span>
        <span className="text-xs tabular-nums text-gray-700 group-hover/mob:text-blue-700"><b>{mob.deployed}</b> / {mob.planned}</span>
      </span>
      <span className="block text-[10px] text-gray-400 mt-0.5 truncate max-w-[180px]">
        {mob.gangCode} · {mob.sites.length === 1 ? mob.sites[0] : `${mob.sites.length} sites`}
      </span>
    </button>
  );
}

function FormRow({ children }) { return <div className="grid grid-cols-2 gap-3">{children}</div>; }
function Field({ label, children, className = "" }) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">{label}</label>
      {children}
    </div>
  );
}
const inputCls = "border border-gray-300 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent w-full";
const selectCls = `${inputCls} cursor-pointer`;

// ─── page ─────────────────────────────────────────────────────────────────────
export default function GangTrackerPage() {
  const router = useRouter();
  const [members, setMembers]     = useState([]);
  const [skills, setSkills]       = useState(STATIC_SKILLS);
  const [loading, setLoading]     = useState(true);
  const [saving, setSaving]       = useState(false);

  const [search, setSearch]           = useState("");
  const [filterContact, setFilterContact] = useState("");   // Active / Inactive
  const [filterSkill, setFilterSkill]   = useState("");
  const [filterCurrent, setFilterCurrent] = useState("");

  const [memberModal, setMemberModal] = useState(false);
  const [editId, setEditId]           = useState(null);
  const [form, setForm]               = useState(EMPTY_FORM);

  const [detailModal, setDetailModal] = useState(false);
  const [detailId, setDetailId]       = useState(null);
  const [confirm, setConfirm]         = useState(null);
  const [followupNote, setFollowupNote]     = useState("");
  const [followupStatus, setFollowupStatus] = useState("");
  const [followupDate, setFollowupDate]     = useState("");

  // conversations tab
  const [tab, setTab]                 = useState("mobilization");
  const [people, setPeople]           = useState([]);
  const [memberFilter, setMemberFilter] = useState(null);
  const [convCounts, setConvCounts]   = useState({ open: 0, today: 0, overdue: 0 });
  const [convReload, setConvReload]   = useState(0);
  // "start a conversation" section inside Add Member
  const [withConv, setWithConv]       = useState(false);
  const [convHead, setConvHead]       = useState({ topic: "", project: "" });
  const [convStep, setConvStep]       = useState(emptyStep());

  const fetchPeople = useCallback(async () => {
    try {
      const r = await apiRequest({ url: API_ENDPOINTS.HR.GANG_TRACKER.PEOPLE });
      setPeople(r?.data || []);
    } catch { /* picker just shows no suggestions */ }
  }, []);
  useEffect(() => { fetchPeople(); }, [fetchPeople]);

  // open a tab from the URL (?tab=mobilization | gangs), so old Gang Mobilization / Gang List links land here
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    // read after mount (not in useState) so the server render and the first client render match
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (["members", "conv", "mobilization", "gangs"].includes(t)) setTab(t);
  }, []);
  const [mobReload, setMobReload] = useState(0);
  const [bulkOpen, setBulkOpen] = useState(false);

  function showConversationsOf(m) {
    setMemberFilter({ id: m.id, name: m.name });
    setTab("conv");
  }

  // ── fetch ──────────────────────────────────────────────────────────────────
  const fetchMembers = useCallback(async () => {
    setLoading(true);
    const params = {};
    if (search)       params.search = search;
    if (filterSkill)  params.skill  = filterSkill;
    try {
      const res = await apiRequest({ url: API_ENDPOINTS.HR.GANG_TRACKER.LIST, method: "GET", params });
      if (res?.data) setMembers(res.data);
    } catch { /* 403 etc. — apiClient already shows the toast */ }
    setLoading(false);
  }, [search, filterSkill]);

  useEffect(() => { fetchMembers(); }, [fetchMembers]);

  const fetchSkills = useCallback(() => {
    apiRequest({ url: API_ENDPOINTS.HR.GANG_TRACKER.SKILLS, method: "GET" })
      .then((r) => r?.data?.length && setSkills(r.data)).catch(() => {});
  }, []);
  useEffect(() => { fetchSkills(); }, [fetchSkills]);
  // the form's trade chips: the fixed list + every trade someone was saved with
  const formTrades = useMemo(() => mergeTrades(STATIC_SKILLS, skills), [skills]);

  // ── derived ────────────────────────────────────────────────────────────────
  // filters above the table; sorting is done by the DataTable itself
  const sorted = useMemo(
    () => members.filter((m) =>
      (!filterCurrent || currentOf(m) === filterCurrent) &&
      (!filterContact || (filterContact === "Active") === !!m.gangActive)),
    [members, filterCurrent, filterContact],
  );
  const activeMembers = useMemo(() => members.filter((m) => m.gangActive), [members]);

  const today  = todayStr();
  const activeCount = activeMembers.length;
  const overdue = useMemo(() => members.filter((m) => m.followup && m.followup < today && m.gangActive).length, [members, today]);
  const activeKpi = useMemo(() => ({
    interested: activeMembers.filter((m) => m.status === "Interested").length,
    notInterested: activeMembers.filter((m) => m.status === "Not interested").length,
    people: activeMembers.reduce((s, m) => s + (m.capacity || 0), 0),
    talks: activeMembers.filter((m) => m.talks?.open).length,
  }), [activeMembers]);
  const currentCounts = useMemo(() => members.reduce((a, m) => { const c = currentOf(m); a[c] = (a[c] || 0) + 1; return a; }, {}), [members]);

  // ── add/edit ───────────────────────────────────────────────────────────────
  function openAdd() {
    setEditId(null); setForm(EMPTY_FORM);
    setWithConv(false); setConvHead({ topic: "", project: "" }); setConvStep(emptyStep());
    setMemberModal(true);
  }
  function openEdit(m) {
    setEditId(m.id);
    setForm({ name: m.name, skill: m.skill||"Electrician", mobile: m.mobile, whatsapp: m.whatsapp||"",
      location: m.location||"", status: m.status, site: m.site||"", followup: m.followup||"", notes: m.notes||"",
      gangActive: !!m.gangActive, capacity: m.capacity ?? "" });
    setMemberModal(true);
  }

  async function saveMember() {
    if (!form.name.trim()) return toast.error("Name is required.");
    const startConv = !editId && withConv;
    if (startConv && !convHead.topic.trim()) return toast.error("Enter the conversation topic / agenda.");
    // a trade typed in another spelling of one already in the list → use the listed one
    const payload = { ...form, skill: sameTrade(form.skill, formTrades) || form.skill };
    setSaving(true);
    try {
      if (editId) {
        await apiRequest({ url: API_ENDPOINTS.HR.GANG_TRACKER.UPDATE + editId, method: "PUT", data: payload });
      } else {
        // member + first talk are saved together (the backend links the talk to the new member)
        const { person: _unused, ...step } = stepPayload(convStep);
        const data = startConv ? { ...payload, conversation: { ...convHead, ...step } } : payload;
        const r = await apiRequest({ url: API_ENDPOINTS.HR.GANG_TRACKER.CREATE, method: "POST", data });
        toast.success(r?.message || "Member created");
        if (startConv) { setConvReload((n) => n + 1); refreshGangProjects(); }
      }
      setMemberModal(false);
      fetchMembers();
      fetchPeople();
      fetchSkills();                 // a newly typed trade becomes a chip next time
      setMobReload((n) => n + 1);   // Active Gangs follows the member's Active switch
    } catch (e) {
      toast.error(e.message);
    }
    setSaving(false);
  }

  // gang record of an active member (contractor, origin, strength…) — the old Active Gangs edit form
  const [gangEdit, setGangEdit] = useState(null);       // { id, history }
  const [gangForm, setGangForm] = useState(EMPTY_GANG);
  const [gangOptions, setGangOptions] = useState({});
  async function openGangDetails(m) {
    try {
      const gangs = (await apiRequest({ url: API_ENDPOINTS.HR.GANG_TRACKER.GANGS }))?.data || [];
      const g = gangs.find((x) => x.memberId === m.id);
      if (!g) return toast.error(`${m.name} has no gang yet — save them as Active first.`);
      const uniq = (k) => [...new Set(gangs.map((x) => x[k]).filter(Boolean))].sort();
      setGangOptions({ trades: uniq("trade"), contractors: uniq("contractor"), states: uniq("originState") });
      setGangForm(gangToForm(g));
      setGangEdit({ id: g.id, history: null });
      const d = await apiRequest({ url: API_ENDPOINTS.HR.GANG_TRACKER.GANG + g.id });
      setGangEdit((cur) => (cur?.id === g.id ? { ...cur, history: d?.data?.history || [] } : cur));
    } catch (e) { toast.error(e.message); }
  }
  async function saveGangDetails() {
    setSaving(true);
    try {
      await apiRequest({ url: API_ENDPOINTS.HR.GANG_TRACKER.GANG + gangEdit.id, method: "PUT", data: gangForm });
      toast.success("Gang updated");
      setGangEdit(null);
      setMobReload((n) => n + 1);
      fetchMembers();
    } catch (e) { toast.error(e.message); }
    setSaving(false);
  }

  // Active Gang Members: change linked / communication status right in the row
  const [startConv, setStartConv] = useState(null);   // { key, person, topic } → NewConversationDrawer
  async function patchMember(m, patch) {
    setMembers((ms) => ms.map((x) => (x.id === m.id ? { ...x, ...patch } : x)));
    try {
      await apiRequest({ url: API_ENDPOINTS.HR.GANG_TRACKER.UPDATE + m.id, method: "PUT", data: patch });
      return true;
    } catch (e) {
      toast.error(e.message);
      fetchMembers();
      return false;
    }
  }
  async function changeComm(m, v) {
    if (!(await patchMember(m, { commStatus: v }))) return;
    if (v && v !== TALK_SCHEDULED) {
      setStartConv({ key: Date.now(), person: { id: m.id, name: m.name }, topic: v });
    } else toast.success(v ? `${m.name}: ${v}` : "Communication status cleared");
  }

  function deleteMember(id, name) {
    setConfirm({
      title: `Delete ${name}?`,
      description: "This cannot be undone.",
      confirmLabel: "Delete",
      variant: "destructive",
      onConfirm: async () => {
        await apiRequest({ url: API_ENDPOINTS.HR.GANG_TRACKER.DELETE + id, method: "DELETE" });
        fetchMembers();
        fetchPeople();
      },
    });
  }

  // ── detail / follow-up ─────────────────────────────────────────────────────
  function openDetail(id) {
    setDetailId(id); setFollowupNote(""); setFollowupStatus(""); setFollowupDate("");
    setDetailModal(true);
  }

  // profile from a conversation avatar — fetch it if the member list is filtered and doesn't have it
  const [extraMember, setExtraMember] = useState(null);
  async function openProfile(id) {
    if (!members.some((m) => m.id === id)) {
      try {
        const r = await apiRequest({ url: API_ENDPOINTS.HR.GANG_TRACKER.GET + id });
        setExtraMember(r?.data || null);
      } catch { return; }
    }
    openDetail(id);
  }

  async function saveFollowup() {
    if (!followupNote && !followupStatus && !followupDate) return toast.error("Enter a note, status, or date.");
    setSaving(true);
    await apiRequest({
      url: API_ENDPOINTS.HR.GANG_TRACKER.FOLLOWUP + detailId + "/followup",
      method: "POST",
      data: { note: followupNote, status: followupStatus, followup: followupDate },
    });
    setSaving(false);
    setDetailModal(false);
    fetchMembers();
  }

  // ── export ─────────────────────────────────────────────────────────────────
  function exportExcel() {
    const text = (head, key, width) => ({ head, key, width });
    return downloadReport({
      file: "Gang_Contacts", title: "GANG CONTACTS", sheet: "Gang Contacts", landscape: true,
      columns: [
        { head: "Sl", get: (_, i) => i + 1, type: "int", width: 7 }, text("Gang Leader", "name", 26), text("Skill", "skill", 18),
        { head: "Mobile", key: "mobile", type: "code", width: 14 }, { head: "WhatsApp", key: "whatsapp", type: "code", width: 14 }, text("Location", "location", 28),
        { head: "Contact Status", get: (m) => (m.gangActive ? "Active" : "Inactive"), type: "code", width: 12 }, { head: "No. of People", key: "capacity", type: "plain", width: 11 },
        text("Linked Status", "status", 16), text("Communication Status", "commStatus", 18), { head: "Current", get: currentOf, width: 22 }, { head: "Follow-up", key: "followup", type: "date", width: 14 },
      ],
      rows: members,
    });
  }

  const detailMember = members.find((m) => m.id === detailId) || (extraMember?.id === detailId ? extraMember : undefined);
  const actions = getPageActions({ router });


  // ── Gang List table (common DataTable: sort, column filters, paging, Created On) ──
  const memberRows = useMemo(() => sorted.map((m) => ({
    ...m,
    gangText: m.gangActive ? "Active" : "Inactive",
    currentText: currentOf(m),
    contactText: m.mobile || "",
  })), [sorted]);
  const memberCols = [
    { header: "Gang leader", accessor: "name", width: "230px", render: (m) => (
      <span className="inline-flex items-center gap-2 min-w-0">
        <span className={`w-6 h-6 rounded-full ${avatarBg(m.name)} text-white flex items-center justify-center text-[10px] font-bold flex-shrink-0`}>{getInitials(m.name)}</span>
        <span className="truncate">{m.name}{m.location && <span className="text-gray-400"> · {m.location}</span>}</span>
      </span>
    ) },
    { header: "Skill", accessor: "skill" },
    { header: "Contact status", accessor: "gangText", render: (m) => (
      <span className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full border font-medium ${m.gangActive ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-gray-50 text-gray-500 border-gray-200"}`}>
        <span className={`w-1.5 h-1.5 rounded-full ${m.gangActive ? "bg-emerald-500" : "bg-gray-400"}`}/>{m.gangText}
      </span>
    ) },
    { header: "No. of people", accessor: "capacity", align: "right" },
    { header: "Current", accessor: "currentText", render: (m) => <CurrentCell m={m} onOpenMob={() => setTab("mobilization")}/> },
    { header: "Contact", accessor: "contactText", render: (m) => m.mobile ? (
      <span className="inline-flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
        <a href={`tel:${m.mobile}`} className="text-blue-600 hover:underline inline-flex items-center gap-1"><Phone className="w-3 h-3"/>{m.mobile}</a>
        <a href={`https://wa.me/${(m.whatsapp||m.mobile).replace(/\D/g,"")}`} target="_blank" rel="noreferrer" title="WhatsApp" className="text-emerald-600 hover:text-emerald-800"><MessageCircle className="w-3.5 h-3.5"/></a>
      </span>
    ) : <span className="text-gray-300">No number</span> },
    { header: "Follow-up", accessor: "followup", render: (m) => <FollowupChip date={m.followup}/> },
  ];

  // ── Active Gang Members table: contact status Active, with linked + communication status ──
  const activeRows = useMemo(() => activeMembers.map((m) => ({
    ...m,
    linkedText: m.status || "",
    commText: m.commStatus || "",
    currentText: currentOf(m),
    contactText: m.mobile || "",
    talkText: m.talks?.open ? `${m.talks.status} · ${m.talks.topic}` : (m.last_log?.note || ""),
  })), [activeMembers]);
  const contactCol = memberCols.find((c) => c.accessor === "contactText");
  const activeCols = [
    memberCols[0],
    { header: "Skill", accessor: "skill" },
    { header: "No. of people", accessor: "capacity", align: "right" },
    { header: "Linked status", accessor: "linkedText", render: (m) => (
      <PillSelect value={m.status} options={MEMBER_STATUSES} styles={STATUS_STYLE} title="Linked status"
        onChange={(v) => v && patchMember(m, { status: v })} />
    ) },
    { header: "Communication status", accessor: "commText", render: (m) => (
      <PillSelect value={m.commStatus} options={COMM_STATUSES} styles={COMM_STYLE} placeholder="Set status…"
        title="Anything but Talk scheduled opens a new conversation" onChange={(v) => changeComm(m, v)} />
    ) },
    { header: "Talks & last note", accessor: "talkText", render: (m) => <TalkCell talks={m.talks} lastLog={m.last_log} onClick={() => showConversationsOf(m)}/> },
    { header: "Current", accessor: "currentText", render: (m) => <CurrentCell m={m} onOpenMob={() => setTab("mobilization")}/> },
    contactCol,
    { header: "", accessor: "_act", width: "112px", sortable: false, filterable: false, render: (m) => (
      <span className="flex items-center justify-center gap-0.5" onClick={(e) => e.stopPropagation()}>
        <IconBtn icon={MessageSquarePlus} title={`Start a conversation with ${m.name}`}
          onClick={() => setStartConv({ key: Date.now(), person: { id: m.id, name: m.name }, topic: m.commStatus && m.commStatus !== TALK_SCHEDULED ? m.commStatus : "" })} />
        <IconBtn icon={MessageSquare} title="Conversations" onClick={() => showConversationsOf(m)} />
        <IconBtn icon={HardHat} title="Gang details" onClick={() => openGangDetails(m)} />
      </span>
    ) },
  ];

  return (
    <HeaderWrapper>
      <PageHeader actions={actions} />

      <div className="p-4 space-y-3">

        {/* tabs */}
        <div className="step-tabs overflow-x-auto" role="tablist">
          {[["mobilization", Truck, "Gang Mobilization"], ["conv", MessageSquare, "Conversations", convCounts.open],
            ["gangs", UserCheck, "Active Gang Members", activeCount], ["members", Users, "Gang List", members.length]].map(([k, Icon, l, n]) => (
            <button key={k} onClick={() => { setTab(k); if (k === "members" || k === "gangs") fetchMembers(); }}
              role="tab" aria-selected={tab === k} className="step-tab">
              <Icon className="w-3.5 h-3.5" />{l}{n != null && <span className="step-count">{n}</span>}
            </button>
          ))}
        </div>

        <div className={tab === "conv" ? "space-y-3" : "hidden"}>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {[
                { label: "Open conversations", value: convCounts.open,    color: "text-blue-700",  bg: "bg-blue-50 border-blue-100",   sub: "Not finished yet" },
                { label: "Follow-up today",    value: convCounts.today,   color: "text-amber-600", bg: "bg-amber-50 border-amber-100", sub: "Call / meet today" },
                { label: "Overdue",            value: convCounts.overdue, color: "text-red-600",   bg: "bg-red-50 border-red-100",     sub: "Follow-up date passed" },
                { label: "People in register", value: people.length,      color: "text-gray-700",  bg: "bg-gray-50 border-gray-200",   sub: "Auto-added from talks" },
              ].map((k) => <Kpi key={k.label} {...k} />)}
            </div>
            <ConversationsPanel people={people} refreshPeople={() => { fetchPeople(); fetchMembers(); }} onMobilized={() => { setMobReload((n) => n + 1); fetchMembers(); }}
              memberFilter={memberFilter} clearMemberFilter={() => setMemberFilter(null)} onCountsChange={setConvCounts} reloadKey={convReload} onOpenPerson={openProfile} />
        </div>

        {tab === "mobilization" && (
          <MobilizationPanel reloadKey={mobReload} onOpenGangs={() => setTab("gangs")} onChanged={fetchMembers} />
        )}
        {tab === "gangs" && (<>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
            {[
              { label: "Active members",  value: activeCount,             color: "text-blue-700",    bg: "bg-blue-50 border-blue-100",       sub: "Contact status Active in the Gang List" },
              { label: "Interested",      value: activeKpi.interested,    color: "text-emerald-600", bg: "bg-emerald-50 border-emerald-100", sub: "Linked status: interested" },
              { label: "Not interested",  value: activeKpi.notInterested, color: "text-gray-500",    bg: "bg-gray-50 border-gray-200",       sub: "Linked status: not interested" },
              { label: "In talks",        value: activeKpi.talks,         color: "text-amber-600",   bg: "bg-amber-50 border-amber-100",     sub: "With an open conversation" },
              { label: "People can provide", value: activeKpi.people,     color: "text-violet-600",  bg: "bg-violet-50 border-violet-100",   sub: "Total of No. of people" },
            ].map((k) => <Kpi key={k.label} {...k} />)}
          </div>
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100">
              <span className="text-sm font-semibold text-gray-700 inline-flex items-center gap-1.5"><UserCheck className="w-4 h-4 text-gray-500"/> Active Gang Members</span>
              <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full font-medium">{activeCount}</span>
              <span className="ml-auto text-[11px] text-gray-400">Set Contact status to Active in the Gang List to add someone here</span>
            </div>
            <div className="p-3">
              <DataTable columns={activeCols} data={activeRows} storageKey="gang-tracker-active" onRowClick={openEdit} clickAnyCell loading={loading} />
            </div>
          </div>
        </>)}

        {tab === "members" && (<>
        {/* KPI row */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
          {[
            { label:"Gang leaders", value:members.length,                    color:"text-blue-700",    bg:"bg-blue-50 border-blue-100",       sub:"In the gang list" },
            { label:"Active",       value:activeCount,                       color:"text-emerald-600", bg:"bg-emerald-50 border-emerald-100", sub:"Contact status: active" },
            { label:"Mobilising",   value:currentCounts["Mobilising"]||0,    color:"text-violet-600",  bg:"bg-violet-50 border-violet-100",   sub:"On a requirement, not on site yet" },
            { label:"Deployed",     value:(currentCounts["Deployed"]||0)+(currentCounts["Partly deployed"]||0), color:"text-blue-600", bg:"bg-blue-50 border-blue-100", sub:"Gang (fully or partly) on site" },
            { label:"Overdue",      value:overdue,                           color:"text-red-600",     bg:"bg-red-50 border-red-100",         sub:"Active, past follow-up" },
            { label:"Inactive",     value:members.length - activeCount,      color:"text-gray-500",    bg:"bg-gray-50 border-gray-200",       sub:"Contact status: inactive" },
          ].map((k) => <Kpi key={k.label} {...k} />)}
        </div>

        {/* Controls bar */}
        <div className="bg-white rounded-xl border border-gray-200 px-4 py-3 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-48">
            <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <circle cx="11" cy="11" r="8"/><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35"/>
            </svg>
            <input type="text" placeholder="Search name, skill, location…" value={search} onChange={(e) => setSearch(e.target.value)}
              className="border border-gray-300 rounded-lg pl-8 pr-3 py-1.5 text-xs w-full focus:outline-none focus:ring-2 focus:ring-blue-500"/>
          </div>
          <select value={filterContact} onChange={(e) => setFilterContact(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer">
            <option value="">All Contact Status</option>
            <option>Active</option>
            <option>Inactive</option>
          </select>
          <select value={filterCurrent} onChange={(e) => setFilterCurrent(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer">
            <option value="">All Current</option>
            {CURRENT_ORDER.map((s) => <option key={s}>{s}</option>)}
          </select>
          <select value={filterSkill} onChange={(e) => setFilterSkill(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer">
            <option value="">All Skills</option>
            {skills.map((s) => <option key={s}>{s}</option>)}
          </select>
          <div className="ml-auto flex gap-2">
            <button onClick={exportExcel}
              className="border border-gray-300 rounded-lg px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 transition-colors inline-flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5"/> Export Excel
            </button>
            <button onClick={() => setBulkOpen(true)}
              className="border border-gray-300 rounded-lg px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 transition-colors inline-flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5"/> Bulk Upload
            </button>
            <button onClick={openAdd}
              className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors inline-flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5"/> Add Gang Leader
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100">
            <span className="text-sm font-semibold text-gray-700 inline-flex items-center gap-1.5"><Users className="w-4 h-4 text-gray-500"/> Gang List</span>
            <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full font-medium">{sorted.length}</span>
          </div>

          {loading && !members.length ? (
            <div className="flex items-center justify-center py-20 text-gray-400 gap-2">
              <Loader2 className="animate-spin w-5 h-5"/> Loading…
            </div>
          ) : (
            <div className="p-3">
              <DataTable columns={memberCols} data={memberRows} storageKey="gang-tracker-members" onRowClick={openEdit} clickAnyCell loading={loading} />
            </div>
          )}
        </div>
        </>)}
      </div>

      {/* Add / Edit modal */}
      <MemberFormModal open={memberModal} onClose={() => setMemberModal(false)} isEdit={!!editId}
        form={form} setForm={setForm} saving={saving} onSave={saveMember} skills={formTrades}
        onDelete={editId ? () => { setMemberModal(false); deleteMember(editId, form.name); } : undefined}
        wide={!editId && withConv} saveLabel={editId ? "Save changes" : withConv ? "Save & start conversation" : "Save member"}>
        {!editId && (
          <div className={`rounded-lg border transition-colors ${withConv ? "border-zinc-300 bg-zinc-50/70" : "border-zinc-200 bg-white hover:bg-zinc-50/60"}`}>
            <label className="flex items-center gap-3 px-3 py-2.5 cursor-pointer select-none">
              <span className={`relative w-8 h-[18px] rounded-full transition-colors flex-shrink-0 ${withConv ? "bg-zinc-900" : "bg-gray-300"}`}>
                <input type="checkbox" checked={withConv} onChange={(e) => setWithConv(e.target.checked)} className="sr-only"/>
                <span className={`absolute top-0.5 left-0.5 w-3.5 h-3.5 rounded-full bg-white shadow transition-transform ${withConv ? "translate-x-3.5" : ""}`}/>
              </span>
              <span>
                <span className="block text-[13px] font-medium text-zinc-900">Also start a conversation with {form.name.trim() || "this person"}</span>
                <span className="block text-[11px] text-zinc-500">Topic, what was discussed and the next follow-up</span>
              </span>
            </label>
            {withConv && (
              <div className="px-3 pb-3 space-y-3 border-t border-zinc-200 pt-3">
                <div className="grid grid-cols-3 gap-3">
                  <Field label="Topic / Agenda *" className="col-span-2">
                    <input autoFocus value={convHead.topic} onChange={(e) => setConvHead((h) => ({ ...h, topic: e.target.value }))}
                      placeholder="e.g. Need 10 masons for Block C" maxLength={300} className={inputCls}/>
                  </Field>
                  <Field label="Project">
                    <ProjectPicker value={convHead.project} onChange={(v) => setConvHead((h) => ({ ...h, project: v }))} buttonClassName="h-[34px] rounded-lg border-gray-300 px-3 text-xs"/>
                  </Field>
                </div>
                <StepForm step={convStep} setStep={setConvStep} people={people} hidePerson defaultPersonName={form.name.trim()}/>
              </div>
            )}
          </div>
        )}
      </MemberFormModal>

      {/* Detail / Follow-up modal */}
      {detailMember && (
        <Modal open={detailModal} onClose={() => setDetailModal(false)}
          title={`${detailMember.name} — ${detailMember.skill || ""}`}
          footer={
            <>
              <button onClick={() => setDetailModal(false)} className="border border-gray-300 rounded-lg px-4 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50">Close</button>
              <button onClick={saveFollowup} disabled={saving}
                className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-lg px-4 py-1.5 text-xs font-semibold flex items-center gap-1">
                {saving && <Loader2 className="animate-spin w-3 h-3"/>} Save Follow-up
              </button>
            </>
          }
        >
          <div className="flex items-center gap-3 pb-3 border-b border-gray-100">
            <div className={`w-12 h-12 rounded-full ${avatarBg(detailMember.name)} text-white flex items-center justify-center text-sm font-bold flex-shrink-0`}>
              {getInitials(detailMember.name)}
            </div>
            <div>
              <p className="font-semibold text-gray-800">{detailMember.name}</p>
              <p className="text-xs text-gray-400">{detailMember.skill} · {detailMember.location || "No location"}</p>
              <div className="mt-1"><StatusBadge status={detailMember.status}/></div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 py-2">
            <div>
              <p className="text-[10px] text-gray-400 uppercase tracking-wide font-semibold mb-1">Mobile</p>
              {detailMember.mobile
                ? <a href={`tel:${detailMember.mobile}`} className="text-xs text-blue-600 hover:underline">{detailMember.mobile}</a>
                : <span className="text-gray-300 text-xs">—</span>}
            </div>
            <div>
              <p className="text-[10px] text-gray-400 uppercase tracking-wide font-semibold mb-1">WhatsApp</p>
              {detailMember.whatsapp
                ? <a href={`https://wa.me/${detailMember.whatsapp.replace(/\D/g,"")}`} target="_blank" rel="noreferrer" className="text-xs text-emerald-600 hover:underline">{detailMember.whatsapp}</a>
                : <span className="text-gray-300 text-xs">—</span>}
            </div>
            <div>
              <p className="text-[10px] text-gray-400 uppercase tracking-wide font-semibold mb-1">Current Site</p>
              <p className="text-xs text-gray-700">{detailMember.site || "—"}</p>
            </div>
            <div>
              <p className="text-[10px] text-gray-400 uppercase tracking-wide font-semibold mb-1">Next Follow-up</p>
              <p className="text-xs text-gray-700">{detailMember.followup || "—"}</p>
            </div>
          </div>

          <div>
            <p className="text-[10px] text-gray-400 uppercase tracking-wide font-semibold mb-2">Contact History</p>
            {!(detailMember.log?.length)
              ? <p className="text-xs text-gray-300">No follow-up history</p>
              : (
                <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                  {[...(detailMember.log||[])].reverse().map((l, i) => (
                    <div key={i} className="border-l-2 border-blue-400 pl-3 py-1 bg-blue-50/50 rounded-r-lg">
                      <p className="text-[10px] text-blue-600 font-semibold">{l.date}</p>
                      <p className="text-xs text-gray-700 mt-0.5">{l.note}</p>
                    </div>
                  ))}
                </div>
              )}
          </div>

          <div className="border-t border-gray-100 pt-3 space-y-3">
            <Field label="Add Follow-up Note">
              <textarea value={followupNote} onChange={(e) => setFollowupNote(e.target.value)} placeholder="Enter your follow-up note…" rows={2} className={inputCls} style={{resize:"vertical"}}/>
            </Field>
            <FormRow>
              <Field label="Linked Status">
                <select value={followupStatus} onChange={(e) => setFollowupStatus(e.target.value)} className={selectCls}>
                  <option value="">— Keep Current —</option>
                  {MEMBER_STATUSES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Next Follow-up Date">
                <input value={followupDate} onChange={(e) => setFollowupDate(e.target.value)} type="date" className={inputCls}/>
              </Field>
            </FormRow>
          </div>
        </Modal>
      )}
      {startConv && (
        <NewConversationDrawer key={startConv.key} people={people} person={startConv.person} topic={startConv.topic}
          title={`Start a conversation with ${startConv.person.name}`}
          subtitle={startConv.topic ? `Communication status set to "${startConv.topic}". Note what was discussed and the next step.` : undefined}
          onClose={() => setStartConv(null)}
          onStarted={() => { setStartConv(null); setConvReload((n) => n + 1); fetchMembers(); fetchPeople(); }} />
      )}
      <GangFormModal open={!!gangEdit} onClose={() => setGangEdit(null)} isEdit form={gangForm} setForm={setGangForm}
        saving={saving} onSave={saveGangDetails} options={gangOptions} history={gangEdit?.history} />
      <GangBulkUpload open={bulkOpen} onClose={() => setBulkOpen(false)} onDone={() => { fetchMembers(); fetchPeople(); }} />
      <ConfirmDialog state={confirm} onClose={() => setConfirm(null)} />
    </HeaderWrapper>
  );
}
