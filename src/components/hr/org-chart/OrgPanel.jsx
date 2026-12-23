"use client";

// Everything about the selected department or post: its designations, who holds them and where.

import { ArrowLeft, ArrowRight, ArrowDown, ArrowUp, Pencil, Plus, UserPlus, X } from "lucide-react";
import { Avatar } from "./Avatar";
import { SCOPES, isDepartment, paint, peopleIn, typeOf, whereText } from "./orgModel";

const link = "inline-flex items-center gap-1 text-[12px] text-[#1c5a99] hover:underline underline-offset-2 disabled:opacity-40 disabled:no-underline";
const small = "h-[28px] inline-flex items-center justify-center gap-1 px-2 text-[12px] border border-[#b9c6d3] rounded-sm bg-white hover:bg-[#eaf2fa] disabled:opacity-40 disabled:hover:bg-white";

export default function OrgPanel({ p, model, projectId, busy, onAssign, onDesignation, onUnit, onPlace, onClose }) {
  const dept = isDepartment(p);
  const { Icon } = typeOf(p);
  const look = paint(p, model.siteTeamId);
  const jobs = dept ? model.inside(p) : [];
  const { manage } = model.access;
  const row = model.children(p.parentId);
  const at = row.findIndex((x) => x.id === p.id);

  return (
    <aside aria-label={p.title} className="fixed inset-0 z-40 lg:static lg:z-auto lg:w-[380px] lg:shrink-0 flex flex-col min-h-0 bg-white border border-[#b5b5b5]">
      <header className="flex items-start gap-2.5 px-3 py-2.5" style={{ background: look.background, color: look.color }}>
        <Icon size={24} strokeWidth={1.7} className="shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <h2 className="text-[15px] leading-tight font-bold break-words">{p.title}</h2>
          <p className="text-[12px] opacity-90">{p.number}, {model.teamName(p)}, {SCOPES[p.scope].label.toLowerCase()}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="p-1 rounded-sm hover:bg-black/15"><X size={16} /></button>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto p-3">
        {dept ? (
          <>
            <div className="flex items-center gap-2 pb-2">
              <h3 className="flex-1 text-[13px] font-semibold text-[#1c3a5e]">Designations</h3>
              {model.canAdd(p) && (
                <button type="button" disabled={busy} onClick={() => onDesignation({ department: p })} className={small}><Plus size={13} /> Add designation</button>
              )}
            </div>
            {!jobs.length && (
              <p className="py-6 text-center text-[13px] text-[#64748b]">
                {model.canAdd(p) ? "Add the first designation, then assign people to it." : "No designations yet. HR adds them."}
              </p>
            )}
            <ul>
              {jobs.map((j) => {
                const same = model.children(j.parentId).filter((x) => !isDepartment(x));
                const i = same.findIndex((x) => x.id === j.id);
                return (
                  <li key={j.id} className="py-2 border-t border-[#e3e8ed]" style={{ paddingLeft: j.depth * 14 }}>
                    <div className="flex items-start gap-2">
                      <span className="tabular-nums text-[11px] text-[#64748b] pt-[2px]">{j.number}</span>
                      <span className="flex-1 min-w-0 text-[13px] font-semibold break-words">{j.title}</span>
                      {model.canShape(j) && (
                        <span className="flex shrink-0">
                          <IconBtn label={`Move ${j.title} up`} disabled={busy || i <= 0} onClick={() => onPlace(j.id, j.parentId, indexOf(model, j, same[i - 1], false))}><ArrowUp size={13} /></IconBtn>
                          <IconBtn label={`Move ${j.title} down`} disabled={busy || i >= same.length - 1} onClick={() => onPlace(j.id, j.parentId, indexOf(model, j, same[i + 1], true))}><ArrowDown size={13} /></IconBtn>
                          <IconBtn label={`Edit ${j.title}`} disabled={busy} onClick={() => onDesignation({ department: p, designation: j })}><Pencil size={13} /></IconBtn>
                        </span>
                      )}
                    </div>
                    <ReportsTo p={j} model={model} projectId={projectId} />
                    <People p={j} model={model} projectId={projectId} busy={busy} onAssign={onAssign} />
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <>
            <ReportsTo p={p} model={model} projectId={projectId} />
            <h3 className="pt-1 text-[13px] font-semibold text-[#1c3a5e]">People</h3>
            <People p={p} model={model} projectId={projectId} busy={busy} onAssign={onAssign} />
          </>
        )}
      </div>

      {manage && (
        <footer className="border-t border-[#c2cdd4] bg-[#f4f7fa] p-3 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className={small} disabled={busy || at <= 0} onClick={() => onPlace(p.id, p.parentId, at - 1)}><ArrowLeft size={13} /> Move left</button>
            <button type="button" className={small} disabled={busy || at >= row.length - 1} onClick={() => onPlace(p.id, p.parentId, at + 1)}>Move right <ArrowRight size={13} /></button>
            <button type="button" className={small} disabled={busy} onClick={() => onUnit({ parent: p })}><Plus size={13} /> {dept ? "Add sub-department" : "Add below"}</button>
            <button type="button" className={small} disabled={busy} onClick={() => onUnit({ unit: p })}><Pencil size={13} /> Edit {dept ? "department" : "post"}</button>
          </div>
        </footer>
      )}
    </aside>
  );
}

// place next to `beside` among all children of the parent (departments may stand between them)
const indexOf = (model, p, beside, after) =>
  model.children(p.parentId).filter((x) => x.id !== p.id).findIndex((x) => x.id === beside?.id) + (after ? 1 : 0);

function IconBtn({ label, children, ...rest }) {
  return (
    <button type="button" aria-label={label} title={label} {...rest} className="w-6 h-6 flex items-center justify-center rounded-sm text-[#1c5a99] hover:bg-[#dcebf8] disabled:opacity-30 disabled:hover:bg-transparent">
      {children}
    </button>
  );
}

function ReportsTo({ p, model, projectId }) {
  const boss = model.boss(p);
  if (!boss) return null;
  const people = peopleIn(boss, projectId);
  return (
    <p className="text-[12px] text-[#475569]">
      Reports to <b className="font-semibold">{boss.title}</b>{people.length ? ` (${people.slice(0, 2).map((x) => x.name).join(", ")}${people.length > 2 ? ` +${people.length - 2}` : ""})` : ", vacant now"}
    </p>
  );
}

function AlsoWorks({ roles }) {
  if (!roles.length) return null;
  const text = roles.map(({ position: r, department }) => `${r.title}${department ? ` (${department.title})` : ""}`);
  return (
    <div className="text-[12px] text-[#64748b]" title={text.join(", ")}>
      Also {text.slice(0, 2).join(", ")}{text.length > 2 ? ` and ${text.length - 2} more` : ""}
    </div>
  );
}

function People({ p, model, projectId, busy, onAssign }) {
  const people = peopleIn(p, projectId);
  const { all, projects } = model.choices(p);
  const may = all || projects.length > 0;
  return (
    <div className="pt-1">
      {people.map((x) => (
        <div key={x.userId} className="flex items-start gap-2 py-1 text-[13px]">
          <Avatar person={x} color={paint(p, model.siteTeamId).solid} size={28} />
          <div className="flex-1 min-w-0">
            <span className={x.active ? "" : "line-through text-gray-500"}>{x.name}</span>
            <span className="text-[12px] text-[#64748b]"> {x.empCode}</span>
            {p.scope !== "organisation" && <div className="text-[12px] text-[#475569]" title={whereText(x, model.projectById, 99)}>{whereText(x, model.projectById)}</div>}
            <AlsoWorks roles={model.rolesOf(x.userId, p.id)} />
          </div>
          {may && (!x.all || model.canAssign(p, null)) && (
            <button type="button" disabled={busy} className={link} onClick={() => onAssign({ position: p, person: x })}>Change</button>
          )}
        </div>
      ))}
      {!people.length && <p className="text-[12.5px] text-[#9a5a12] py-0.5">Vacant{projectId != null ? " in this project" : ""}</p>}
      {may && !(p.scope === "organisation" && people.length > 0) && (
        <button type="button" disabled={busy} className={`${link} pt-1`} onClick={() => onAssign({ position: p })}><UserPlus size={13} /> Assign person</button>
      )}
    </div>
  );
}
