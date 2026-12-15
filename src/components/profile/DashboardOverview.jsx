"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Loader2, RefreshCw, ExternalLink, CheckCircle2, XCircle, Undo2, Inbox, Send, ClipboardList, AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { misTaskApi, TASKS_CHANGED } from "@/lib/misTasks";
import { getRecordRoute } from "@/lib/moduleRegistry";
import { selectProject } from "@/lib/projectSelect";

/*
 * The user's ERP dashboard (Overview tab of /dashboard and /my-profile):
 *   KPI strip · approvals by project · pending age · my approval activity (30 days)
 *   task status · approval inbox across all projects · recent actions · by document type.
 * Charts are plain SVG, classic ERP styling (navy title bars, square panels).
 */

const C = {
  navy: "#0c3472", blue: "#1564b3", green: "#2e7d32", amber: "#e08a00", red: "#c62828",
  purple: "#6a1b9a", grey: "#9aa5b1", line: "#d5dde8", head: "#f3f6fa",
};

// list page per registry key — used when there is no detail route for the record
const LIST_PATH = {
  indent: "/resource-management/procurement/indent",
  order: "/resource-management/procurement/order/material-order",
  pw_order: "/resource-management/procurement/order/service-order",
  grn: "/resource-management/material/grn",
  gin: "/resource-management/material/gin",
  srn: "/resource-management/services/srn",
  dc: "/logistics/delivery-challan",
  bvs: "/resource-management/sub-contractor-billing/e-reconcile-bill/grn",
  bss: "/resource-management/sub-contractor-billing/e-reconcile-bill/srn",
  brb: "/resource-management/sub-contractor-billing/e-reconcile-bill/grn",
  brr: "/resource-management/sub-contractor-billing/bill-receive-register",
  payment_request: "/resource-management/sub-contractor-billing/payment-request",
  log_book: "/resource-management/services/plant-machinery/log-sheet",
  log_entry: "/resource-management/services/plant-machinery/log-sheet",
  batching: "/resource-management/services/plant-machinery/batching-plant",
  dlr: "/resource-management/services/manpower/dlr",
  transit_request: "/logistics/transit-request",
  logistics_bill: "/logistics/bill-register",
  sale_bill: "/finance-management/account/sale",
  purchase_bill: "/finance-management/account/purchases",
  sale_receipt_billing: "/finance-management/account/receipt",
  debit_note: "/finance-management/account/debit-note",
  credit_note: "/finance-management/account/credit-note",
  payment_voucher: "/finance-management/account/payment",
  bill_payment: "/finance-management/account/payment",
  contra_entry: "/finance-management/account/contra",
  journal_entry: "/finance-management/account/journal",
  journal_voucher: "/finance-management/account/petty-cash",
  petty_cash_budget: "/finance-management/account/petty-cash",
  petty_cash_docket: "/finance-management/account/petty-cash",
  project_billing: "/project-management/customer-billing/sale-bill-certified",
  og_sale_order: "/project-management/contacts/sale-order",
  og_sale_order_amendment: "/project-management/contacts/sale-order",
  contract_budget: "/project-management/contacts/budget",
  uncertain_allocation: "/project-management/customer-billing/uncertified-statement",
  dpr: "/project-management/planning/dpr",
  drawing_register: "/project-management/register/drawing",
  concrete_registry: "/project-management/register/concrete",
  hindrance_register: "/project-management/register/hindrance",
  bbs_register: "/project-management/register/bbs",
  asset_opening: "/asset-management/opening-registration",
  asset_loan_return: "/asset-management/loan-returns",
  asset_loan_incident: "/asset-management/loan-incidents",
  asset_disposal: "/asset-management/depreciation-disposal",
};

const n0 = (v) => (v == null ? "—" : Number(v).toLocaleString("en-IN"));
const ageText = (d) => (d == null ? "—" : d < 1 ? `${Math.max(1, Math.round(d * 24))} h` : `${Math.round(d)} d`);
const ageTone = (d) => (d == null ? "text-gray-500" : d >= 7 ? "text-red-700 font-semibold" : d >= 3 ? "text-amber-700" : "text-gray-700");
const fmtTs = (iso) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");

// ─── frame ──────────────────────────────────────────────────────────────────
function Panel({ title, right, children, className = "", bodyClass = "p-3" }) {
  return (
    <section className={`bg-white border border-[#d5dde8] rounded-md shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col min-w-0 ${className}`}>
      <header className="px-3 py-2 border-b border-[#d5dde8] bg-[#f3f6fa] flex items-center justify-between gap-2 rounded-t-md">
        <h3 className="text-[12px] font-bold text-[#0c3472] uppercase tracking-wide">{title}</h3>
        {right}
      </header>
      <div className={`flex-1 min-h-0 ${bodyClass}`}>{children}</div>
    </section>
  );
}

function Kpi({ label, value, sub, color, onClick, icon: Icon }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag onClick={onClick}
      className={`text-left bg-white border border-[#d5dde8] rounded-md px-3 py-2.5 border-l-4 min-w-0 ${onClick ? "hover:bg-[#f7f9fc]" : ""}`}
      style={{ borderLeftColor: color }}>
      <p className="text-[10.5px] font-semibold uppercase tracking-wide text-gray-500 flex items-center gap-1 truncate">
        {Icon && <Icon size={12} style={{ color }} />} {label}
      </p>
      <p className="text-2xl font-bold tabular-nums leading-8" style={{ color }}>{value}</p>
      {sub && <p className="text-[11px] text-gray-500 truncate" title={typeof sub === "string" ? sub : undefined}>{sub}</p>}
    </Tag>
  );
}

function Legend({ items }) {
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-gray-600">
      {items.map(([label, color]) => (
        <span key={label} className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: color }} />{label}</span>
      ))}
    </div>
  );
}

const Empty = ({ text }) => <p className="py-8 text-center text-[13px] text-gray-500">{text}</p>;

// ─── charts (SVG) ───────────────────────────────────────────────────────────
function Donut({ parts, center, sub, size = 150 }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  const r = 52, cx = 70, cy = 70, sw = 18, L = 2 * Math.PI * r;
  let off = 0;
  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 140 140" width={size} height={size} role="img" aria-label={parts.map((p) => `${p.label} ${p.value}`).join(", ")}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#eef1f5" strokeWidth={sw} />
        {total > 0 && parts.filter((p) => p.value > 0).map((p) => {
          const len = (p.value / total) * L;
          const el = (
            <circle key={p.label} cx={cx} cy={cy} r={r} fill="none" stroke={p.color} strokeWidth={sw}
              strokeDasharray={`${len} ${L - len}`} strokeDashoffset={-off} transform={`rotate(-90 ${cx} ${cy})`}>
              <title>{`${p.label}: ${p.value}`}</title>
            </circle>
          );
          off += len;
          return el;
        })}
        <text x={cx} y={cy + 2} textAnchor="middle" className="fill-gray-900" style={{ fontSize: 24, fontWeight: 700 }}>{center ?? total}</text>
        <text x={cx} y={cy + 18} textAnchor="middle" className="fill-gray-500" style={{ fontSize: 10 }}>{sub}</text>
      </svg>
      <ul className="space-y-1.5 text-[12px] min-w-0">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: p.color }} />
            <span className="text-gray-700 truncate">{p.label}</span>
            <span className="ml-auto pl-3 font-semibold tabular-nums text-gray-900">{p.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** grouped horizontal bars, one row per project */
function ProjectBars({ rows, onPick }) {
  const max = Math.max(1, ...rows.map((r) => Math.max(r.pending, r.doneMonth, r.waiting)));
  if (!rows.length) return <Empty text="No projects assigned to you." />;
  const bar = (v, color, label) => (
    <div className="flex items-center gap-1.5 h-[13px]" title={`${label}: ${v}`}>
      <div className="h-full rounded-sm" style={{ width: `${(v / max) * 100}%`, minWidth: v ? 3 : 0, background: color }} />
      <span className="text-[10.5px] tabular-nums text-gray-600">{v || ""}</span>
    </div>
  );
  return (
    <div className="divide-y divide-[#eef1f5]">
      {rows.map((r) => (
        <button key={r.projectCode} onClick={() => onPick?.(r)}
          className="w-full grid grid-cols-[120px_1fr] gap-3 py-1.5 text-left hover:bg-[#f7f9fc] px-1">
          <div className="min-w-0">
            <p className="text-[12px] font-semibold text-gray-800 truncate">{r.projectCode}</p>
            <p className="text-[10.5px] text-gray-500 truncate" title={r.projectName}>{r.projectName}</p>
          </div>
          <div className="space-y-0.5 self-center">
            {bar(r.pending, C.red, "Pending on me")}
            {bar(r.doneMonth, C.green, "Done by me this month")}
            {bar(r.waiting, C.amber, "My documents waiting")}
          </div>
        </button>
      ))}
    </div>
  );
}

/** stacked columns per day: approved / rejected / sent back */
function TrendColumns({ days }) {
  const W = 600, H = 170, padL = 26, padB = 20, padT = 8;
  const max = Math.max(1, ...days.map((d) => d.approved + d.rejected + d.reback));
  const step = Math.ceil(max / 4);
  const top = step * 4;
  const cw = (W - padL) / days.length;
  const y = (v) => padT + (H - padT - padB) * (1 - v / top);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[180px]" role="img" aria-label="My approval actions per day, last 30 days">
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <line x1={padL} x2={W} y1={y(i * step)} y2={y(i * step)} stroke="#e6ebf2" strokeDasharray={i ? "3 3" : ""} />
          <text x={padL - 4} y={y(i * step) + 3} textAnchor="end" style={{ fontSize: 9 }} className="fill-gray-500">{i * step}</text>
        </g>
      ))}
      {days.map((d, i) => {
        const x = padL + i * cw + cw * 0.18, w = cw * 0.64;
        let base = 0;
        const segs = [["approved", C.green], ["rejected", C.red], ["reback", C.amber]].map(([k, color]) => {
          const v = d[k];
          if (!v) return null;
          const el = <rect key={k} x={x} width={w} y={y(base + v)} height={y(base) - y(base + v)} fill={color} />;
          base += v;
          return el;
        });
        const dt = new Date(`${d.date}T00:00:00`);
        return (
          <g key={d.date}>
            <title>{`${dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}: ${d.approved} approved, ${d.rejected} rejected, ${d.reback} sent back`}</title>
            <rect x={padL + i * cw} y={padT} width={cw} height={H - padT - padB} fill="transparent" />
            {segs}
            {(i % 5 === 0 || i === days.length - 1) && (
              <text x={x + w / 2} y={H - 6} textAnchor="middle" style={{ fontSize: 9 }} className="fill-gray-500">
                {dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

// ─── main ───────────────────────────────────────────────────────────────────
export default function DashboardOverview({ onOpenTasks, onOpenPerformance, score }) {
  const [data, setData] = useState(null);
  const [tasks, setTasks] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [inbox, setInbox] = useState("pending");
  const [projFilter, setProjFilter] = useState("");
  const [projects, setProjects] = useState([]);
  const [opening, setOpening] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [a, t] = await Promise.all([
        apiRequest({ url: API_ENDPOINTS.WORKFLOW.MY_DASHBOARD }),
        misTaskApi.stats({ scope: "my_all" }).catch(() => null),
      ]);
      setData(a?.data || null);
      setTasks(t?.data || null);
    } catch (e) {
      setError(e?.message || "Could not load your dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const h = () => misTaskApi.stats({ scope: "my_all" }).then((t) => setTasks(t?.data || null)).catch(() => {});
    window.addEventListener(TASKS_CHANGED, h);
    return () => window.removeEventListener(TASKS_CHANGED, h);
  }, []);
  useEffect(() => {
    apiRequest({ url: API_ENDPOINTS.SETTINGS.GET_ALL_PROJECTS }).then((r) => setProjects(r?.data || [])).catch(() => {});
  }, []);

  // open a document: switch into its project, then its page
  const openItem = async (it) => {
    const proj = projects.find((p) => p.projectCode === it.projectCode);
    if (!proj) { toast.error(`You can't open project ${it.projectCode}`); return; }
    setOpening(`${it.key}-${it.id}`);
    try {
      await selectProject(proj);
      window.location.assign(getRecordRoute(it.module, it.id) || LIST_PATH[it.key] || "/task-management/todo");
    } catch (e) {
      toast.error(e?.message || "Could not open the project");
      setOpening(null);
    }
  };

  const t = data?.totals;
  const sc = tasks?.scores || {};
  const items = useMemo(() => {
    const list = (inbox === "pending" ? data?.pendingItems : data?.waitingItems) || [];
    return projFilter ? list.filter((i) => i.projectCode === projFilter) : list;
  }, [data, inbox, projFilter]);

  if (loading && !data) {
    return <div className="py-16 flex justify-center gap-2 text-sm text-gray-500"><Loader2 size={16} className="animate-spin" /> Loading your dashboard…</div>;
  }
  if (error && !data) {
    return (
      <div className="py-10 text-center text-sm text-red-600">
        {error} <button onClick={load} className="ml-2 underline text-[#1564b3]">Try again</button>
      </div>
    );
  }

  const taskParts = [
    { label: "To Do", value: tasks?.byStatus?.["To Do"] || 0, color: C.grey },
    { label: "In Progress", value: tasks?.byStatus?.["In Progress"] || 0, color: C.blue },
    { label: "On Hold", value: tasks?.byStatus?.["On Hold"] || 0, color: C.amber },
  ];
  const agingColors = [C.green, C.blue, C.amber, C.red];
  const projRows = (data?.projects || []).filter((p) => p.pending || p.doneMonth || p.waiting || p.done);

  return (
    <div className="space-y-3">
      {/* KPI strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2">
        <Kpi label="Pending on me" value={n0(t?.pending)} color={C.red} icon={Inbox}
          sub={t?.oldestPendingDays != null ? `oldest ${ageText(t.oldestPendingDays)}` : "nothing waiting"}
          onClick={() => { setInbox("pending"); document.getElementById("approval-inbox")?.scrollIntoView({ behavior: "smooth" }); }} />
        <Kpi label="Done this month" value={n0(t?.doneMonth)} color={C.green} icon={CheckCircle2} sub={`${n0(t?.doneAll)} in all`} />
        <Kpi label="Approved" value={n0(t?.month?.approved)} color={C.green} icon={CheckCircle2} sub="this month" />
        <Kpi label="Rejected / sent back" value={`${n0(t?.month?.rejected)} / ${n0(t?.month?.reback)}`} color={C.amber} icon={Undo2} sub="this month" />
        <Kpi label="My docs waiting" value={n0(t?.waiting)} color={C.amber} icon={Send} sub="with other approvers"
          onClick={() => { setInbox("waiting"); document.getElementById("approval-inbox")?.scrollIntoView({ behavior: "smooth" }); }} />
        <Kpi label="Open tasks" value={n0(tasks?.open)} color={C.blue} icon={ClipboardList} sub={`${n0(tasks?.dueToday)} due today`} onClick={onOpenTasks} />
        <Kpi label="Overdue tasks" value={n0(tasks?.overdue)} color={tasks?.overdue ? C.red : C.grey} icon={AlertTriangle} sub="past due date" onClick={onOpenTasks} />
        <Kpi label="My score" value={score?.score == null ? "—" : `${Math.round(score.score)}`} color={C.navy}
          sub={score?.grade ? `${score.grade} · this month` : "this month"} onClick={onOpenPerformance} />
      </div>

      {/* charts row 1 */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-3">
        <Panel title="Approvals by project" className="xl:col-span-2"
          right={<Legend items={[["Pending on me", C.red], ["Done this month", C.green], ["My docs waiting", C.amber]]} />}>
          {projRows.length ? (
            <div className="max-h-[260px] overflow-y-auto">
              <ProjectBars rows={projRows} onPick={(r) => { setProjFilter(r.projectCode); document.getElementById("approval-inbox")?.scrollIntoView({ behavior: "smooth" }); }} />
            </div>
          ) : <Empty text={`No approval work yet in your ${data?.projects?.length || 0} project(s).`} />}
          <p className="mt-2 text-[10.5px] text-gray-500">Click a project to filter the approval inbox below.</p>
        </Panel>
        <Panel title="Pending on me — by age">
          <Donut parts={(data?.aging || []).map((a, i) => ({ label: a.label, value: a.count, color: agingColors[i] }))}
            center={t?.pending ?? 0} sub="pending" />
          <p className="mt-2 text-[10.5px] text-gray-500">Age is counted from when the document was created.</p>
        </Panel>
      </div>

      {/* charts row 2 */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-3">
        <Panel title="My approval activity — last 30 days" className="xl:col-span-2"
          right={<Legend items={[["Approved", C.green], ["Rejected", C.red], ["Sent back", C.amber]]} />}>
          <TrendColumns days={data?.trend || []} />
        </Panel>
        <Panel title="My tasks — all projects"
          right={<button onClick={onOpenTasks} className="text-[11px] font-medium text-[#1564b3] hover:underline">Open →</button>}>
          <Donut parts={taskParts} center={tasks?.open ?? 0} sub="open" />
          <div className="mt-2 grid grid-cols-3 border-t border-[#eef1f5] pt-2 text-center">
            {[["Effort", sc.effortScore], ["Result", sc.resultScore], ["Productive", sc.productiveRatio, "%"]].map(([l, v, u]) => (
              <div key={l}>
                <p className="text-[10px] uppercase tracking-wide text-gray-500">{l}</p>
                <p className="text-sm font-bold tabular-nums text-gray-900">{v == null ? "—" : `${Math.round(v)}${u || ""}`}</p>
              </div>
            ))}
          </div>
          <p className="mt-1 text-[10.5px] text-gray-500 text-center">
            <span className={tasks?.overdue ? "text-red-700 font-semibold" : ""}>{tasks?.overdue || 0} overdue</span> · overtime this month {sc.overtimeHours ?? 0} h
          </p>
        </Panel>
      </div>

      {/* inbox + recent */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-3">
        <Panel title="Approval inbox — all projects" className="xl:col-span-2" bodyClass=""
          right={
            <div className="flex items-center gap-2">
              <select value={projFilter} onChange={(e) => setProjFilter(e.target.value)} aria-label="Project"
                className="h-7 border border-[#c4d1df] rounded bg-white text-[12px] px-1.5">
                <option value="">All projects</option>
                {(data?.projects || []).map((p) => <option key={p.projectCode} value={p.projectCode}>{p.projectCode}</option>)}
              </select>
              <button onClick={load} aria-label="Refresh" className="p-1 rounded border border-[#c4d1df] bg-white hover:bg-gray-50">
                <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
              </button>
            </div>
          }>
          <div id="approval-inbox" className="flex border-b border-[#d5dde8] text-[12px]">
            {[["pending", `Pending on me (${t?.pending ?? 0})`], ["waiting", `My documents waiting (${t?.waiting ?? 0})`]].map(([k, l]) => (
              <button key={k} onClick={() => setInbox(k)}
                className={`px-4 py-2 font-semibold border-b-2 -mb-px ${inbox === k ? "border-[#0c3472] text-[#0c3472] bg-[#f7f9fc]" : "border-transparent text-gray-600 hover:text-gray-900"}`}>{l}</button>
            ))}
          </div>
          <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
            <table className="w-full text-[12.5px]">
              <thead className="sticky top-0 bg-[#0c3472] text-white">
                <tr>{["Document No", "Type", "Project", "Level", "Created", "Age", ""].map((h, i) => (
                  <th key={i} className="px-2.5 py-1.5 text-left font-semibold whitespace-nowrap">{h}</th>
                ))}</tr>
              </thead>
              <tbody>
                {!items.length ? (
                  <tr><td colSpan={7}><Empty text={inbox === "pending" ? "Nothing is waiting for your approval. 🎉" : "None of your documents is waiting on anyone."} /></td></tr>
                ) : items.map((it, i) => (
                  <tr key={`${it.key}-${it.id}`} className={`${i % 2 ? "bg-[#f7f9fc]" : "bg-white"} hover:bg-[#e8f0fb] border-b border-[#eef1f5]`}>
                    <td className="px-2.5 py-1.5 font-semibold text-[#1564b3] whitespace-nowrap">{it.docNo}</td>
                    <td className="px-2.5 py-1.5 whitespace-nowrap">{it.label}</td>
                    <td className="px-2.5 py-1.5 whitespace-nowrap" title={it.projectName}>{it.projectCode}</td>
                    <td className="px-2.5 py-1.5">{it.level != null ? `L${it.level}` : "—"}</td>
                    <td className="px-2.5 py-1.5 whitespace-nowrap text-gray-600">{fmtTs(it.createdTs)}</td>
                    <td className={`px-2.5 py-1.5 whitespace-nowrap ${ageTone(it.ageDays)}`}>{ageText(it.ageDays)}</td>
                    <td className="px-2.5 py-1.5 text-right">
                      <button onClick={() => openItem(it)} disabled={!!opening}
                        className="inline-flex items-center gap-1 rounded border border-[#c4d1df] bg-white px-2 py-0.5 text-[11.5px] text-[#0c3472] hover:bg-[#e8f0fb] disabled:opacity-50">
                        {opening === `${it.key}-${it.id}` ? <Loader2 size={11} className="animate-spin" /> : <ExternalLink size={11} />} Open
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="px-3 py-1.5 text-[10.5px] text-gray-500 border-t border-[#eef1f5]">
            Open switches to that document&apos;s project. Oldest first{items.length >= 150 ? " · showing the first 150" : ""}.
          </p>
        </Panel>

        <Panel title="My recent approval actions" bodyClass="p-0">
          {!data?.recent?.length ? <Empty text="You have not approved anything yet." /> : (
            <ul className="divide-y divide-[#eef1f5] max-h-[400px] overflow-y-auto">
              {data.recent.map((r, i) => {
                const Icon = r.action === "approved" ? CheckCircle2 : r.action === "rejected" ? XCircle : Undo2;
                const color = r.action === "approved" ? C.green : r.action === "rejected" ? C.red : C.amber;
                return (
                  <li key={i} className="px-3 py-2 flex gap-2">
                    <Icon size={15} className="mt-0.5 shrink-0" style={{ color }} />
                    <div className="min-w-0 text-[12px]">
                      <p className="text-gray-800"><span className="font-semibold capitalize" style={{ color }}>{r.action === "reback" ? "Sent back" : r.action}</span> {r.label} #{r.recordId}{r.level != null ? ` · L${r.level}` : ""}</p>
                      <p className="text-[11px] text-gray-500">{r.projectCode} · {fmtTs(r.createdTs)}</p>
                      {r.comments && <p className="text-[11px] text-gray-600 italic truncate" title={r.comments}>“{r.comments}”</p>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>

      {/* by document type + by project tables */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
        <Panel title="By document type" bodyClass="p-0">
          <SummaryTable rows={(data?.modules || []).filter((m) => m.pending || m.done || m.waiting)}
            first={["Document type", (r) => r.label]} empty="No approval work yet." />
        </Panel>
        <Panel title="By project" bodyClass="p-0">
          <SummaryTable rows={data?.projects || []}
            first={["Project", (r) => <span title={r.projectName}><b>{r.projectCode}</b> <span className="text-gray-500">· {r.projectName}</span></span>]}
            empty="No projects assigned to you." />
        </Panel>
      </div>
    </div>
  );
}

function SummaryTable({ rows, first, empty }) {
  if (!rows.length) return <Empty text={empty} />;
  const tot = rows.reduce((s, r) => ({ pending: s.pending + r.pending, doneMonth: s.doneMonth + r.doneMonth, done: s.done + r.done, waiting: s.waiting + r.waiting }),
    { pending: 0, doneMonth: 0, done: 0, waiting: 0 });
  const cell = "px-2.5 py-1.5 text-right tabular-nums";
  return (
    <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
      <table className="w-full text-[12.5px]">
        <thead className="sticky top-0 bg-[#e9eef5] text-[#0c3472]">
          <tr>
            <th className="px-2.5 py-1.5 text-left font-semibold">{first[0]}</th>
            <th className="px-2.5 py-1.5 text-right font-semibold">Pending on me</th>
            <th className="px-2.5 py-1.5 text-right font-semibold">Done (month)</th>
            <th className="px-2.5 py-1.5 text-right font-semibold">Done (all)</th>
            <th className="px-2.5 py-1.5 text-right font-semibold">My docs waiting</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className={`${i % 2 ? "bg-[#f7f9fc]" : "bg-white"} border-b border-[#eef1f5]`}>
              <td className="px-2.5 py-1.5 truncate max-w-[260px]">{first[1](r)}</td>
              <td className={`${cell} ${r.pending ? "text-red-700 font-semibold" : "text-gray-400"}`}>{r.pending}</td>
              <td className={`${cell} ${r.doneMonth ? "text-emerald-700" : "text-gray-400"}`}>{r.doneMonth}</td>
              <td className={`${cell} text-gray-700`}>{r.done}</td>
              <td className={`${cell} ${r.waiting ? "text-amber-700" : "text-gray-400"}`}>{r.waiting}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="sticky bottom-0 bg-[#e9eef5] font-bold text-gray-900">
          <tr>
            <td className="px-2.5 py-1.5">Total</td>
            <td className={cell}>{tot.pending}</td>
            <td className={cell}>{tot.doneMonth}</td>
            <td className={cell}>{tot.done}</td>
            <td className={cell}>{tot.waiting}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
