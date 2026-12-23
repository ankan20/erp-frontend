"use client";

import { useEffect, useState } from "react";
import MultiSelectSearch from "@/components/common/MultiSelectSearch";
import SearchableSelect from "@/components/common/SearchableSelect";
import { FOUND } from "@/components/settings/role-designation/search";
import { Btn, Field, HrDialog, Notice, TextInput, hrCall } from "@/components/hr/common/HrKit";
import { API_ENDPOINTS } from "@/config/api.config";
import { SCOPES, TYPES, isDepartment, whereText } from "./orgModel";

const O = API_ENDPOINTS.HR.ORG;
const PERSON_LABEL = ["name", "empCode"];
const PERSON_SEARCH = ["name", "empCode", "loginName"];
const PROJECT_LABEL = ["code", "name"];

let cachedPeople = null;   // one load per visit to the page is enough
export const forgetPeople = () => { cachedPeople = null; };
function usePeople() {
  const [people, setPeople] = useState(cachedPeople);
  useEffect(() => {
    if (cachedPeople) return;
    hrCall({ url: O.PEOPLE, method: "GET" }).then((r) => { cachedPeople = r?.data || null; setPeople(r?.data || []); });
  }, []);
  return people;
}

const Radio = ({ name, checked, onChange, children, hint }) => (
  <label className="flex items-start gap-2 py-0.5 cursor-pointer">
    <input type="radio" name={name} checked={checked} onChange={onChange} className="mt-[3px]" />
    <span>{children}{hint && <span className="block text-[12px] text-gray-600">{hint}</span>}</span>
  </label>
);

/** Every project, or the chosen ones. value = { all, projectIds } */
function WhereFields({ choices, value, onChange }) {
  const { all, projects } = choices;
  return (
    <>
      {all && (
        <Field label="Works for">
          <div className="px-2">
            <Radio name="org-where" checked={value.all} onChange={() => onChange({ ...value, all: true })} hint="Also projects created later.">All projects</Radio>
            <Radio name="org-where" checked={!value.all} onChange={() => onChange({ ...value, all: false })}>Chosen projects</Radio>
          </div>
        </Field>
      )}
      {!value.all && projects.length > 0 && (
        <Field label="Projects" required>
          <MultiSelectSearch
            className="w-full" options={projects} value={value.projectIds} onChange={(ids) => onChange({ ...value, projectIds: ids })}
            labelKey={PROJECT_LABEL} valueKey="id" searchKeys={PROJECT_LABEL} placeholder="Choose projects"
          />
        </Field>
      )}
    </>
  );
}

const startWhere = (choices, scope, projectId) => ({
  all: scope === "organisation" || (choices.all && projectId == null),
  projectIds: projectId != null && choices.projects.some((x) => x.id === projectId) ? [projectId]
    : choices.projects.length === 1 ? [choices.projects[0].id] : [],
});

/** "Already works as …": one person may hold several designations, so this informs and blocks nothing. */
function OtherRoles({ userId, model, exceptId }) {
  const list = userId ? model.rolesOf(userId, exceptId) : [];
  if (!list.length) return null;
  return (
    <Notice>
      <b>{list[0].person.name}</b> already works as:
      <ul className="mt-1 max-h-[150px] overflow-auto">
        {list.map(({ position: r, department, person }) => (
          <li key={r.id} className="py-0.5">
            <b className="font-semibold">{r.title}</b>{department ? ` in ${department.title}` : ""} ({model.teamName(r)}), {whereText(person, model.projectById, 4)}
          </li>
        ))}
      </ul>
      <span className="text-[12px]">These stay as they are. The person gets the page rights of all their designations.</span>
    </Notice>
  );
}

/** Who holds a designation or post, and in which projects. */
export function AssignDialog({ position, person, model, projectId, busy, onSave, onClose }) {
  const people = usePeople();
  const choices = model.choices(position);
  const mine = (ids) => ids.filter((id) => choices.projects.some((x) => x.id === id));
  const [userId, setUserId] = useState(person?.userId ?? "");
  const [where, setWhere] = useState(() => (person ? { all: person.all, projectIds: mine(person.projectIds) } : startWhere(choices, position.scope, projectId)));
  const single = position.scope === "organisation";
  const others = person ? person.projectIds.length - mine(person.projectIds).length : 0;
  const ready = userId && (single || where.all || where.projectIds.length > 0);
  const taken = !person && position.people.find((x) => x.userId === userId);

  const pick = (v) => {
    const id = v ? Number(v) : "";
    setUserId(id);
    // someone who is already here: start from where they are, so nothing is dropped by accident
    const here = position.people.find((x) => x.userId === id);
    if (here && !person) setWhere({ all: here.all, projectIds: [...new Set([...mine(here.projectIds), ...where.projectIds])] });
  };
  const send = (body) => onSave({ positionId: position.id, userId, ...body });

  return (
    <HrDialog
      open title={person ? `${person.name}, ${position.title}` : `Assign ${position.title}`} onClose={() => !busy && onClose()}
      footer={(
        <>
          {person && <Btn kind="danger" className="mr-auto" disabled={busy} onClick={() => send({ projectIds: [] })}>Remove from here</Btn>}
          <Btn kind="plain" disabled={busy} onClick={onClose}>Cancel</Btn>
          <Btn data-shortcut="submit" loading={busy} disabled={!ready} onClick={() => send(where.all || single ? { all: true } : { projectIds: where.projectIds })}>
            {person ? "Save" : "Assign"}
          </Btn>
        </>
      )}
    >
      {!person && (
        <Field label="Person" required>
          <SearchableSelect
            aria-label="Person" options={people || []} loading={!people} value={userId} onChange={pick} markClassName={FOUND}
            labelKey={PERSON_LABEL} searchKeys={PERSON_SEARCH} valueKey="id" placeholder="Search name or employee code"
          />
        </Field>
      )}
      {single ? <Notice>One person holds this post for the whole organisation, in every project.</Notice>
        : <WhereFields choices={choices} value={where} onChange={setWhere} />}
      <OtherRoles userId={userId} model={model} exceptId={position.id} />
      {taken && <Notice>Already here. Saving changes their projects.</Notice>}
      {others > 0 && <Notice>Also works here in {others} project{others > 1 ? "s" : ""} you do not manage. That stays as it is.</Notice>}
      <p className="text-[12px] text-gray-600">Page rights follow the designation. Super admin sets them in Settings › Role &amp; Designation.</p>
    </HrDialog>
  );
}

/** A designation inside a department: new (optionally with its first person) or edit. */
export function DesignationDialog({ department, designation, startParentId, model, projectId, busy, onSave, onDelete, onClose }) {
  const people = usePeople();
  const inside = model.inside(department);
  const [title, setTitle] = useState(designation?.title || "");
  const [parentId, setParentId] = useState(designation?.parentId ?? startParentId ?? department.id);
  const [userId, setUserId] = useState("");
  const choices = model.choices({ ...department, kind: "designation", departmentId: department.id });
  const [where, setWhere] = useState(() => startWhere(choices, department.scope, projectId));
  const [deleting, setDeleting] = useState(false);
  const clean = title.trim().replace(/\s+/g, " ");
  const taken = model.positions.find((p) => !isDepartment(p) && p.id !== designation?.id && p.teamId === department.teamId
    && p.title.toLowerCase() === clean.toLowerCase());
  const seniors = inside.filter((j) => !designation || !model.isBelow(j.id, designation.id));
  const ready = clean && !taken && (!userId || where.all || where.projectIds.length)
    && (!designation || clean !== designation.title || parentId !== designation.parentId);

  if (deleting) {
    const n = designation.people.length;
    return (
      <HrDialog
        open title={`Delete ${designation.title}?`} onClose={() => !busy && setDeleting(false)}
        footer={(
          <>
            <Btn kind="plain" disabled={busy} onClick={() => setDeleting(false)}>Cancel</Btn>
            <Btn kind="danger" loading={busy} onClick={onDelete}>Delete</Btn>
          </>
        )}
      >
        <p>
          {n ? `${n === 1 ? designation.people[0].name : `${n} people`} will lose this designation and its page rights, in every project. ` : "Its page rights are deleted too, in every project. "}
          Designations below it move up one level. This cannot be undone.
        </p>
      </HrDialog>
    );
  }
  const save = () => {
    if (!ready || busy) return;
    onSave(designation
      ? { title: clean, parentId }
      : { kind: "designation", title: clean, parentId, ...(userId ? { userId, ...(where.all ? { all: true } : { projectIds: where.projectIds }) } : {}) });
  };
  return (
    <HrDialog
      open title={designation ? `Edit ${designation.title}` : `Add designation to ${department.title}`} onClose={() => !busy && onClose()}
      footer={(
        <>
          {designation && <Btn kind="danger" className="mr-auto" disabled={busy} onClick={() => setDeleting(true)}>Delete</Btn>}
          <Btn kind="plain" disabled={busy} onClick={onClose}>Cancel</Btn>
          <Btn data-shortcut="submit" loading={busy} disabled={!ready} onClick={save}>{designation ? "Save" : "Add"}</Btn>
        </>
      )}
    >
      <Field label="Designation" required>
        <TextInput value={title} onChange={setTitle} error={!!taken} maxLength={100} autoFocus aria-label="Designation"
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); save(); } }} />
      </Field>
      {taken && (
        <p role="status" className="text-red-600 text-[12px]">
          “{taken.title}” already exists in {model.teamName(department)}{taken.departmentId ? `, in ${model.byId.get(taken.departmentId).title}` : ""}. Use a fuller name.
        </p>
      )}
      <Field label="Reports to">
        <SearchableSelect
          aria-label="Reports to" value={parentId} onChange={(v) => setParentId(v ? Number(v) : department.id)} valueKey="id" labelKey="title"
          options={[{ id: department.id, title: "No one inside this department" }, ...seniors]}
        />
      </Field>
      {!designation && (
        <>
          <Field label="First person">
            <SearchableSelect
              aria-label="First person" options={people || []} loading={!people} value={userId} onChange={(v) => setUserId(v ? Number(v) : "")}
              markClassName={FOUND} labelKey={PERSON_LABEL} searchKeys={PERSON_SEARCH} valueKey="id" placeholder="Assign later" clearLabel="Assign later"
            />
          </Field>
          {userId && <WhereFields choices={choices} value={where} onChange={setWhere} />}
          <OtherRoles userId={userId} model={model} />
          <p className="text-[12px] text-gray-600">It has no page rights until super admin sets them in Settings › Role &amp; Designation.</p>
        </>
      )}
    </HrDialog>
  );
}

/** Admin 2: a department, or a post on the line of command. */
export function UnitDialog({ unit, parent, startKind, model, busy, onSave, onDelete, onClose }) {
  const [kind, setKind] = useState(unit?.kind || startKind || "department");
  const [title, setTitle] = useState(unit?.title || "");
  const [teamId, setTeamId] = useState(unit?.teamId ?? parent?.teamId ?? model.teams[0]?.id);
  const [icon, setIcon] = useState(unit?.icon || "general");
  const [scope, setScope] = useState(unit?.scope || (teamId === model.siteTeamId ? "project" : "company"));
  const [parentId, setParentId] = useState(unit ? unit.parentId ?? "" : parent?.id ?? "");
  const [deleting, setDeleting] = useState(false);
  const dept = kind === "department";
  const clean = title.trim().replace(/\s+/g, " ");
  const taken = model.positions.find((p) => p.kind === kind && p.id !== unit?.id && p.teamId === teamId && p.title.toLowerCase() === clean.toLowerCase());
  const seniors = model.positions.filter((p) => p.departmentId == null && (!unit || !model.isBelow(p.id, unit.id)) && (dept || !isDepartment(p)));
  const filled = unit && (dept ? model.children(unit.id).length > 0 : false);
  const word = dept ? "department" : "post";

  if (deleting) {
    return (
      <HrDialog
        open title={`Delete ${unit.title}?`} onClose={() => !busy && setDeleting(false)}
        footer={filled ? <Btn kind="plain" onClick={() => setDeleting(false)}>Back</Btn> : (
          <>
            <Btn kind="plain" disabled={busy} onClick={() => setDeleting(false)}>Cancel</Btn>
            <Btn kind="danger" loading={busy} onClick={onDelete}>Delete</Btn>
          </>
        )}
      >
        <p>{filled ? "Move or delete what is inside this department first."
          : dept ? "The department is empty and will be removed from the chart."
            : `${unit.people.length ? `${unit.people.map((x) => x.name).join(", ")} will lose this post and its page rights. ` : ""}What is below it moves up one level. This cannot be undone.`}</p>
      </HrDialog>
    );
  }
  return (
    <HrDialog
      open width={560} title={unit ? `Edit ${unit.title}` : `Add below ${parent ? parent.title : "the top"}`} onClose={() => !busy && onClose()}
      footer={(
        <>
          {unit && <Btn kind="danger" className="mr-auto" disabled={busy} onClick={() => setDeleting(true)}>Delete</Btn>}
          <Btn kind="plain" disabled={busy} onClick={onClose}>Cancel</Btn>
          <Btn data-shortcut="submit" loading={busy} disabled={!clean || !!taken}
            onClick={() => onSave({ kind, title: clean, teamId, icon, scope: dept && scope === "organisation" ? "company" : scope, parentId: parentId || null })}>{unit ? "Save" : "Add"}</Btn>
        </>
      )}
    >
      {!unit && !(parent && isDepartment(parent)) && (
        <Field label="Add a">
          <div className="px-2">
            <Radio name="org-kind" checked={dept} onChange={() => setKind("department")} hint="Holds designations, for example Finance & Accounts.">Department</Radio>
            <Radio name="org-kind" checked={!dept} onChange={() => setKind("designation")} hint="A single role on the line of command, for example Project Coordinator.">Post</Radio>
          </div>
        </Field>
      )}
      <Field label="Name" required>
        <TextInput value={title} onChange={setTitle} error={!!taken} maxLength={100} autoFocus aria-label="Name" />
      </Field>
      {taken && <p role="status" className="text-red-600 text-[12px]">{model.teamName(taken)} already has a {word} “{taken.title}”.</p>}
      <Field label="Section" required>
        <div className="flex gap-5 px-2">
          {model.teams.map((t) => <Radio key={t.id} name="org-team" checked={teamId === t.id} onChange={() => setTeamId(t.id)}>{t.name}</Radio>)}
        </div>
      </Field>
      <Field label="Reports to">
        <SearchableSelect
          aria-label="Reports to" options={seniors.map((s) => ({ id: s.id, label: `${s.number} ${s.title}` }))} value={parentId} valueKey="id"
          onChange={(v) => setParentId(v ? Number(v) : "")} placeholder="No one (top of the company)" clearLabel="No one (top of the company)"
        />
      </Field>
      <Field label="Works for" required>
        <div className="px-2">
          {Object.entries(SCOPES).filter(([k]) => !dept || k !== "organisation").map(([k, s]) => (
            <Radio key={k} name="org-scope" checked={scope === k} onChange={() => setScope(k)} hint={s.hint}>{s.label}</Radio>
          ))}
        </div>
      </Field>
      <Field label="Type" hint={dept && icon === "hr" ? "Designations in here that have the Organization Structure right may assign people." : "Sets the icon and colour."}>
        <SearchableSelect
          aria-label="Type" options={Object.entries(TYPES).map(([id, t]) => ({ id, label: t.label }))} value={icon} valueKey="id"
          onChange={(v) => setIcon(v || "general")}
        />
      </Field>
      {unit && unit.scope !== scope && scope === "project" && (
        <Notice>People who work for all projects here stay in the {model.projects.length} projects there are now. New projects are assigned one by one.</Notice>
      )}
    </HrDialog>
  );
}
