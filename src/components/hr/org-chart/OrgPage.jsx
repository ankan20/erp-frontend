"use client";

// Organization Structure: the company's chart, its designations and who holds them.
//   Admin 2 (IT & System Control)  departments, posts, their order, and everything HR can do
//   HR                             designations inside departments, and people
//   others with the page right     look only
// It also decides whose tasks a person sees in MIS (backend: app/modules/hr/org/hierarchy.py).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BriefcaseBusiness, Building2, List, Network, Search, UserRound } from "lucide-react";
import { toast } from "sonner";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import SearchableSelect from "@/components/common/SearchableSelect";
import { Btn, LABEL, PageLoader, hrCall } from "@/components/hr/common/HrKit";
import { FOUND, matchesAll, searchWords } from "@/components/settings/role-designation/search";
import { API_ENDPOINTS } from "@/config/api.config";
import { ROLE } from "@/config/role.config";
import { getPageAccess } from "@/helper/getPageAccess";
import { getCookie } from "@/lib/cookies";
import { buildModel, isDepartment } from "./orgModel";
import OrgChart from "./OrgChart";
import OrgList from "./OrgList";
import OrgPanel from "./OrgPanel";
import OldDialog from "./OldDialog";
import { AssignDialog, DesignationDialog, UnitDialog, forgetPeople } from "./OrgDialogs";
import { planDrop } from "./orgDrop";

const O = API_ENDPOINTS.HR.ORG;
const PROJECT_LABEL = ["code", "name"];

export default function OrgPage() {
  const allowed = getCookie("role") === ROLE.ADMIN2 || getPageAccess({ pageCode: "org_structure", pageType: "LIST" }).allowed;
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [projectId, setProjectId] = useState(null);     // null = all projects
  const [query, setQuery] = useState("");
  const [view, setView] = useState(() => (typeof window !== "undefined" && window.innerWidth < 900 ? "list" : "chart"));
  const [selectedId, setSelectedId] = useState(null);
  const [dialog, setDialog] = useState(null);           // { type, …props }
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(null);               // { id, zone, plan } while something is dragged
  const dragged = useRef(null);
  const [version, setVersion] = useState(0);
  const latest = useRef(null);
  useEffect(() => { latest.current = data; }, [data]);

  const load = useCallback(async () => {
    const r = await hrCall({ url: O.CHART, method: "GET" });
    if (r?.data?.positions) setData(r.data);
    else setFailed(true);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- first load
  useEffect(() => { if (allowed) load(); return forgetPeople; }, [allowed, load]);

  const model = useMemo(() => (data ? buildModel(data) : null), [data]);
  const words = useMemo(() => searchWords(query), [query]);
  // what the search finds, with the department each found designation is in
  const hits = useMemo(() => {
    if (!model || !words.length) return null;
    const set = new Set();
    model.positions.forEach((p) => {
      const projects = new Set(p.people.flatMap((x) => x.projectIds));
      const where = [...projects].map((id) => model.projectById.get(id)).filter(Boolean).map((x) => `${x.code} ${x.name}`);
      if (matchesAll(`${p.title} ${p.people.map((x) => `${x.name} ${x.empCode || ""}`).join(" ")} ${where.join(" ")}`, words)) {
        set.add(p.id);
        if (p.departmentId) set.add(p.departmentId);
      }
    });
    return set;
  }, [model, words]);

  if (!allowed) return <PageNotAvailable />;
  if (failed && !data) {
    return (
      <div className="py-16 text-center text-[14px] text-[#475569]">
        <p className="mb-3">The organization structure could not be loaded.</p>
        <Btn kind="plain" onClick={() => { setFailed(false); load(); }}>Try again</Btn>
      </div>
    );
  }
  if (!model) return <PageLoader />;

  const canWork = model.access.manage || Object.keys(model.access.projectRanks).length > 0;

  // every change answers with the whole fresh chart
  const act = async (opts, success) => {
    setBusy(true);
    const r = await hrCall(opts, success === false ? undefined : { success: success || true });
    setBusy(false);
    if (r?.data?.positions) { setData(r.data); setVersion((v) => v + 1); }
    return r;
  };
  const run = async (opts) => { if (await act(opts)) setDialog(null); };

  const place = async (id, parentId, index) => {
    const p = model.byId.get(id);
    const from = { parentId: p.parentId, index: model.children(p.parentId).findIndex((x) => x.id === id) };
    const put = (to) => act({ url: `${O.POSITIONS}/${id}/place`, method: "PUT", data: to }, false);
    if (!(await put({ parentId, index }))) return false;
    const boss = parentId !== from.parentId && model.byId.get(parentId);
    toast.success(boss ? `${p.title} is now under ${boss.title}` : `${p.title} moved`, { action: { label: "Undo", onClick: () => put(from) } });
    return true;
  };

  // an old designation of one project: onto a designation, or into a department under its own name
  const moveOld = async (row, target) => {
    const same = (x) => x.title.toLowerCase() === row.title.toLowerCase();
    let to = isDepartment(target) ? model.inside(target).find(same) : target;
    if (!to) {
      const ownSection = row.teamId === target.teamId;
      const r = await act({ url: O.POSITIONS, method: "POST", data: { kind: "designation", title: row.title, parentId: target.id } }, ownSection);
      if (!r || ownSection) return;       // created in its own section, it took its people and rights along
      to = r.data.positions.find((x) => x.departmentId === target.id && same(x));
    }
    if (to) await act({ url: O.OLD, method: "POST", data: { projectId: row.projectId, designationId: row.designationId, teamId: row.teamId, positionId: to.id } });
  };

  const saveDesignation = async (values) => {
    const { designation } = dialog;
    if (!designation) { run({ url: O.POSITIONS, method: "POST", data: values }); return; }
    if (values.title !== designation.title
      && !(await act({ url: `${O.POSITIONS}/${designation.id}`, method: "PUT", data: { title: values.title } }))) return;
    if (values.parentId !== designation.parentId && !(await place(designation.id, values.parentId))) return;
    setDialog(null);
  };
  const saveUnit = async (values) => {
    const { unit } = dialog;
    if (!unit) { run({ url: O.POSITIONS, method: "POST", data: values }); return; }
    const { parentId, title, teamId, icon, scope } = values;
    if (!(await act({ url: `${O.POSITIONS}/${unit.id}`, method: "PUT", data: { title, teamId, icon, scope } }))) return;
    if (parentId !== (unit.parentId ?? null) && !(await place(unit.id, parentId))) return;
    setDialog(null);
  };
  const remove = async (p) => {
    if (!(await act({ url: `${O.POSITIONS}/${p.id}`, method: "DELETE" }))) return;
    if (p.id === selectedId) setSelectedId(null);
    setDialog(null);
  };

  // ── dragging ──
  const drop = (plan) => {
    if (plan.do === "place") place(plan.id, plan.parentId, plan.index);
    else if (plan.do === "add-designation") setDialog({ type: "designation", department: plan.department, startParentId: plan.parentId });
    else setDialog({ type: "unit", parent: plan.parent, startKind: plan.kind === "post" ? "designation" : "department" });
  };
  const endDrag = () => { dragged.current = null; setOver(null); };
  const source = (item) => (busy ? {} : {
    draggable: true,
    onDragStart: (e) => {
      e.stopPropagation();
      dragged.current = item;
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", "organization chart");
    },
    onDragEnd: endDrag,
  });
  const dnd = {
    over, source,
    card: (p, upright) => ({
      ...((p.departmentId != null ? model.canShape(p) : model.access.manage) ? source({ type: "node", id: p.id }) : {}),
      ...(canWork ? {
        onDragOver: (e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const at = upright ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width;
          const zone = dragged.current?.type !== "node" ? "into" : at < 0.28 ? "before" : at > 0.72 ? "after" : "into";
          const plan = planDrop(model, dragged.current, p, zone);
          if (!plan) { if (over) setOver(null); return; }
          e.preventDefault();
          e.stopPropagation();
          if (over?.id !== p.id || over.zone !== zone) setOver({ id: p.id, zone, plan });
        },
        onDragLeave: () => { if (over?.id === p.id) setOver(null); },
        onDrop: (e) => {
          e.preventDefault();
          const plan = over?.id === p.id && over.plan;
          endDrag();
          if (plan) drop(plan);
        },
      } : {}),
    }),
  };

  const selected = model.byId.get(selectedId);
  // dialogs work with the fresh entry, also after a change made while they are open
  const fresh = (p) => p && (model.byId.get(p.id) || p);
  const common = { model, projectId, busy, onClose: () => setDialog(null) };

  return (
    <div className="h-full flex flex-col p-3 min-h-0 text-[13px]">
      <div className="flex flex-wrap items-center gap-2 pb-2">
        <div className="flex items-stretch w-full sm:w-[430px]">
          <div className={LABEL}>Project Code</div>
          <SearchableSelect
            aria-label="Project" options={model.projects} value={projectId ?? ""} valueKey="id" labelKey={PROJECT_LABEL} markClassName={FOUND}
            onChange={(v) => setProjectId(v ? Number(v) : null)} placeholder="All projects" clearLabel="All projects"
          />
        </div>
        <div className="relative w-full sm:w-[290px]">
          <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a designation, person or project" aria-label="Find a designation, person or project"
            className="w-full h-[30px] pl-7 pr-2 bg-white border border-[#8f8f8f] rounded-sm outline-none focus:border-[#2b78c5]"
          />
        </div>
        <div role="group" aria-label="View" className="flex border border-[#b9c6d3] rounded-sm overflow-hidden">
          {[["chart", "Chart", Network], ["list", "List", List]].map(([v, label, Icon]) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
              className={`h-[28px] px-2.5 inline-flex items-center gap-1.5 text-[12px] ${view === v ? "bg-[#1c3a5e] text-white" : "bg-white hover:bg-[#eaf2fa]"}`}>
              <Icon size={13} /> {label}
            </button>
          ))}
        </div>
        <span className="flex-1" />
        {!canWork && <span className="text-[#475569]">View only</span>}
        {model.access.manage && <Btn kind="plain" onClick={() => setDialog({ type: "old" })}>Old designations</Btn>}
      </div>

      {canWork && view === "chart" && (
        <div className="hidden md:flex flex-wrap items-center gap-2 pb-2 text-[12px] text-[#475569]">
          Drag onto the chart to add:
          {[["designation", "Designation", UserRound, true], ["department", "Department", Building2, model.access.manage], ["post", "Post", BriefcaseBusiness, model.access.manage]]
            .filter((x) => x[3]).map(([kind, label, Icon]) => (
              <span key={kind} {...source({ type: "new", kind })} className="h-[26px] px-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#1c3a5e] bg-white text-[#1c3a5e] font-semibold cursor-grab active:cursor-grabbing">
                <Icon size={13} /> {label}
              </span>
            ))}
          <span>Drag a card to move it: onto another card to report to it, to its edge to stand beside it.</span>
        </div>
      )}

      <div className="flex-1 min-h-[420px] flex gap-3">
        {view === "chart"
          ? <OrgChart model={model} projectId={projectId} words={words} hits={hits} selectedId={selectedId} onSelect={setSelectedId} dnd={dnd} />
          : <OrgList model={model} projectId={projectId} words={words} hits={hits} selectedId={selectedId} onSelect={setSelectedId} />}
        {selected && (
          <OrgPanel
            key={selected.id} p={selected} model={model} projectId={projectId} busy={busy} onPlace={place} onClose={() => setSelectedId(null)}
            onAssign={(x) => setDialog({ type: "assign", ...x })}
            onDesignation={(x) => setDialog({ type: "designation", ...x })}
            onUnit={(x) => setDialog({ type: "unit", ...x })}
          />
        )}
      </div>

      {dialog?.type === "assign" && (
        <AssignDialog {...common} position={fresh(dialog.position)} person={dialog.person} onSave={(body) => run({ url: O.ASSIGNMENTS, method: "PUT", data: body })} />
      )}
      {dialog?.type === "designation" && (
        <DesignationDialog {...common} department={fresh(dialog.department)} designation={fresh(dialog.designation)} startParentId={dialog.startParentId} onSave={saveDesignation} onDelete={() => remove(dialog.designation)} />
      )}
      {dialog?.type === "unit" && (
        <UnitDialog {...common} unit={fresh(dialog.unit)} parent={fresh(dialog.parent)} startKind={dialog.startKind} onSave={saveUnit} onDelete={() => remove(dialog.unit)} />
      )}
      {dialog?.type === "old" && <OldDialog {...common} version={version} onMove={moveOld} />}
    </div>
  );
}

