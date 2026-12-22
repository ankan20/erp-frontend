"use client";

// Organization Structure: the designations of a project, who holds them, and one tree of them.
// Their page rights are set by super admin in Settings → Role & Designation.
// The tree decides whose tasks a person sees in MIS (backend: app/modules/hr/org/hierarchy.py).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GripVertical, Pencil } from "lucide-react";
import { toast } from "sonner";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import SearchableSelect from "@/components/common/SearchableSelect";
import { API_ENDPOINTS } from "@/config/api.config";
import { currentProject } from "@/lib/misTasks";
import { Btn, Field, HrDialog, Notice, PageLoader, Section, hrCall } from "@/components/hr/common/HrKit";
import { CARD_W, ancestorIds, buildTree, descendantIds, levelsOf, peopleOf, roleKey, roleLabel } from "./orgTree";
import DesignationDialog from "./DesignationDialog";
import OrgCanvas from "./OrgCanvas";
import { draftOps } from "./orgDraft";
import { ConnectOverlay } from "./orgConnect";

const O = API_ENDPOINTS.HR.ORG;
const DRAG = "application/x-org";
const LOOK_KEY = "orgStructureLook";
const readLook = () => { try { return { dark: false, curved: false, ...JSON.parse(localStorage.getItem(LOOK_KEY)) }; } catch { return { dark: false, curved: false }; } };

// the same operations as draftOps, for a saved tree
const SERVER = {
  add: (projectCode, { role, placement, ref, levelGap }) => ({
    url: O.NODES, method: "POST",
    data: { projectCode, designationId: role.designationId, teamId: role.teamId, placement, refNodeId: ref?.id ?? null, levelGap },
  }),
  move: (_, { id, parentId }) => ({ url: `${O.NODES}/${id}/move`, method: "PUT", data: { parentId } }),
  look: (_, { id, ...data }) => ({ url: `${O.NODES}/${id}/look`, method: "PUT", data }),
  arrange: (projectCode) => ({ url: O.ARRANGE, method: "POST", data: { projectCode } }),
  remove: (_, { id }) => ({ url: `${O.NODES}/${id}`, method: "DELETE" }),
};
const ADD_TITLE = {
  root: () => "Add at top level",
  child: (n) => `Add below ${n.designation}`,
  parent: (n) => `Add above ${n.designation}`,
  parallel: (n) => `Add at the same level as ${n.designation}`,
};

export default function OrgStructure() {
  const [projects, setProjects] = useState(null);
  const [code, setCode] = useState("");
  const [data, setData] = useState(null);
  const [selId, setSelId] = useState(null);
  const [closed, setClosed] = useState(() => new Set());
  const [arranging, setArranging] = useState(false);
  const [place, setPlace] = useState(null);         // { id, x, y } where a just added card should go
  const placed = useCallback(() => setPlace(null), []);
  const canvas = useRef(null);
  const [adding, setAdding] = useState(null);       // { placement, node }
  const [removing, setRemoving] = useState(null);   // node
  const [editing, setEditing] = useState(null);     // { role | null, then? } see DesignationDialog
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState(null);           // arrow being hovered / drawn / picked, see orgConnect
  const [look, setLookState] = useState({ dark: false, curved: false });
  // eslint-disable-next-line react-hooks/set-state-in-effect -- browser storage, not available on the server
  useEffect(() => { setLookState(readLook()); }, []);
  const setLook = (v) => { setLookState(v); try { localStorage.setItem(LOOK_KEY, JSON.stringify(v)); } catch { /* private window */ } };
  const closeLink = useCallback(() => setLink(null), []);

  const loadProjects = useCallback((keep) => hrCall({ url: O.PROJECTS, method: "GET" }).then((r) => {
    const list = r?.data || [];
    const now = keep || currentProject()?.code;
    setProjects(list);
    setCode(list.find((p) => p.code === now)?.code || list[0]?.code || "");
  }), []);
  useEffect(() => { loadProjects(); }, [loadProjects]);

  const wanted = useRef("");                        // a slow answer for another project must not win
  const load = useCallback(async (c) => {
    wanted.current = c;
    const r = await hrCall({ url: O.TREE, method: "GET", params: { projectCode: c } });
    if (wanted.current !== c) return;
    const d = r?.data || null;
    // no tree yet: open the suggested one as a draft, kept on this page until Save
    setData(d?.draft?.length ? { ...d, nodes: d.draft, unplaced: [], isDraft: true } : d);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load on project change
  useEffect(() => { if (code) load(code); }, [code, load]);

  const nodes = useMemo(() => data?.nodes || [], [data]);
  const roots = useMemo(() => buildTree(nodes), [nodes]);
  const sel = nodes.find((n) => n.id === selId) || null;
  const canEdit = !!data?.canEdit && !busy;

  const latest = useRef(null);                      // for Undo buttons pressed later
  useEffect(() => { latest.current = data; }, [data]);

  // every change returns the whole fresh tree
  const change = useCallback(async (opts, success) => {
    setBusy(true);
    const r = await hrCall(opts, success ? { success } : undefined);
    setBusy(false);
    if (r?.data?.nodes) setData(r.data);
    return r;
  }, []);

  // one change to the tree: on the page only while it is a draft, else saved at once
  const run = async (op, args, success) => {
    if (!latest.current?.isDraft) return change(SERVER[op](code, args), success);
    const next = draftOps[op](latest.current, args);
    latest.current = next;
    setData(next);
    return { data: next };
  };

  const saveDraft = async () => {
    const r = await change({
      url: O.DRAFT, method: "POST",
      data: {
        projectCode: code, colors: data.colors,
        nodes: nodes.map(({ id, parentId, designationId, teamId, dx, dy, levelGap, childSide }) => ({ id, parentId, designationId, teamId, dx, dy, levelGap, childSide })),
      },
    }, "Structure saved");
    if (r) setSelId(null);
  };
  // ── designations and their people: always saved at once, also while the tree is a draft ──
  const roles = useMemo(() => [...nodes, ...(data?.unplaced || [])], [nodes, data]);

  const saveRole = async (values) => {
    const { role, then } = editing;
    const before = latest.current;
    setBusy(true);
    const r = await hrCall({
      url: O.DESIGNATIONS, method: role ? "PUT" : "POST",
      data: { projectCode: code, ...values, ...(role ? { designationId: role.designationId } : {}) },
    }, { success: true });
    setBusy(false);
    if (!r) return;
    setEditing(null);
    if (!r.data?.nodes) { setData(null); loadProjects(code); return; }   // my own access went with this change
    const same = (s) => String(s).trim().replace(/\s+/g, " ").toLowerCase();
    const name = same(values.designationName || role.designation);
    const fresh = [...r.data.nodes, ...r.data.unplaced, ...(r.data.draft || [])]
      .find((x) => x.teamId === values.teamId && same(x.designation) === name);
    const next = before.isDraft ? draftOps.setRole(before, role, fresh) : r.data;
    latest.current = next;
    setData(next);
    if (then && fresh) add(fresh, then.placement, then.node, then.at, then.gap);
  };

  const deleteRole = async () => {
    const { role } = editing;
    const before = latest.current;
    setBusy(true);
    const r = await hrCall({
      url: O.DESIGNATIONS, method: "DELETE", data: { projectCode: code, designationId: role.designationId, teamId: role.teamId },
    }, { success: `${role.designation} deleted` });
    setBusy(false);
    if (!r) return;
    setEditing(null);
    setSelId(null);
    if (!r.data?.nodes) { setData(null); loadProjects(code); return; }
    setData(before.isDraft ? draftOps.dropRole(before, role) : r.data);
  };

  const startEmpty = () => { setSelId(null); setData((d) => ({ ...d, isDraft: false, nodes: [], unplaced: [...d.unplaced, ...d.nodes] })); };

  // a level's colour: shown at once, saved a moment after the last change (the picker fires while dragging)
  const colorTimer = useRef(null);
  const setColor = (level, hex) => {
    const colors = [...data.colors];
    while (colors.length <= level) colors.push(colors[colors.length - 1]);
    colors[level] = hex;
    setData((d) => ({ ...d, colors }));
    if (data.isDraft) return;
    clearTimeout(colorTimer.current);
    colorTimer.current = setTimeout(() => hrCall({ url: O.COLORS, method: "POST", data: { projectCode: code, colors } }).then((r) => r || load(code)), 600);
  };

  // `at` = canvas spot for the new card (null = its automatic place)
  const add = async (role, placement, ref, at = null, levelGap = 1) => {
    const r = await run("add", { role, placement, ref, levelGap }, `${role.designation} added`);
    const made = at && r?.data?.nodes?.find((n) => roleKey(n) === roleKey(role));
    if (made) setPlace({ id: made.id, ...at });
    return !!r;
  };

  const move = async (node, parentId) => {
    if (node.parentId === parentId) return;
    if (parentId === node.id || descendantIds(nodes, node.id).has(parentId)) {
      toast.error(`${node.designation} cannot report to itself or to someone below it`);
      return;
    }
    const put = (to) => run("move", { id: node.id, parentId: to });
    if (!(await put(parentId))) return;
    const boss = nodes.find((n) => n.id === parentId);
    toast.success(boss ? `${node.designation} now reports to ${boss.designation}` : `${node.designation} is now at the top level`,
      { action: { label: "Undo", onClick: () => put(node.parentId) } });
  };

  // a designation dragged in from "Not placed": onto a card = below it, onto empty space = top level, there
  const drop = (e, target) => {
    e.preventDefault();
    const role = canEdit && data.unplaced.find((r) => roleKey(r) === e.dataTransfer.getData(DRAG));
    if (!role) return;
    const at = canvas.current.toWorld(e.clientX, e.clientY);
    add(role, target ? "child" : "root", target, target || !nodes.length ? null : { x: at.x - CARD_W / 2, y: at.y - 20 });
  };

  // a card was moved on the canvas: show it at once, then save
  const saveOffset = useCallback(async (id, dx, dy) => {
    setData((d) => d && draftOps.place(d, { id, dx, dy }));
    if (latest.current?.isDraft) return;
    if (!(await hrCall({ url: `${O.NODES}/${id}/place`, method: "PUT", data: { dx, dy } }))) load(code);
  }, [code, load]);

  // a line drawn from `node` to another card: down = it reports to node, up = node reports to it, side = same level
  const connect = {
    set: setLink,
    link: (node, placement, targetId) => {
      const target = nodes.find((n) => n.id === targetId);
      if (!target) return;
      if (placement === "parent") move(node, target.id);
      else move(target, placement === "child" ? node.id : node.parentId);
    },
  };

  // where the picker's card goes. Dropped on empty space: there. A new senior takes over the place of the card below it.
  const spotOf = ({ to, side, placement, node }, gap) => {
    const w = to && placement !== "parent" ? canvas.current.toWorld(to.x, to.y) : null;
    return {
      placement, node, gap: placement === "child" ? gap : 1,
      at: w && { x: w.x - { bottom: CARD_W / 2, left: CARD_W, right: 0 }[side], y: side === "bottom" ? w.y : w.y - 38 },
    };
  };

  const toggle = (id) => setClosed((s) => {
    const n = new Set(s);
    if (!n.delete(id)) n.add(id);
    return n;
  });

  if (!projects) return <PageLoader />;
  if (!projects.length) return <PageNotAvailable />;

  return (
    <div className="p-3 text-[13px] space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-[420px]">
          <Field label="Project" labelWidth={90}>
            <SearchableSelect
              aria-label="Project" placeholder="Choose a project"
              value={code}
              onChange={(v) => { if (v && v !== code) { setData(null); setSelId(null); setClosed(new Set()); setCode(v); } }}
              options={projects.map((p) => ({ value: p.code, label: `${p.code} : ${p.name || ""}` }))}
            />
          </Field>
        </div>
        {data && !data.canEdit && <span className="text-gray-600">View only</span>}
      </div>

      {data?.isDraft && (
        <div className="flex flex-wrap items-center gap-2 border border-[#d9a441] bg-[#fdf6e3] px-3 py-2">
          <div className="flex-1 min-w-[260px]">
            <b>Suggested structure, not saved yet.</b>{" "}
            It is made from the designation names, so check who reports to whom
            and correct it. Nobody sees anyone&apos;s tasks through it until you save.
          </div>
          <Btn kind="plain" disabled={busy} onClick={startEmpty}>Start empty</Btn>
          <Btn kind="submit" loading={busy} disabled={!nodes.length} onClick={saveDraft}>Save structure</Btn>
        </div>
      )}

      {!data ? <PageLoader /> : (
        <div className="flex flex-col lg:flex-row gap-3 items-stretch">
          <Section
            title="Structure"
            className="flex-1 min-w-0"
            bodyClass="p-0"
            right={(
              <>
                {data.canEdit && (
                  <Btn size="sm" disabled={busy} onClick={() => setAdding({ placement: "root", node: null })}>Add at top level</Btn>
                )}
                <Btn size="sm" kind="plain" onClick={() => setClosed(closed.size ? new Set() : new Set(nodes.map((n) => n.id)))}>
                  {closed.size ? "Expand all" : "Collapse all"}
                </Btn>
                {data.canEdit && nodes.some((n) => n.dx || n.dy) && (
                  <Btn size="sm" kind="plain" disabled={busy} title="Put every card back in a tidy tree" onClick={() => setArranging(true)}>Auto arrange</Btn>
                )}
              </>
            )}
          >
            <OrgCanvas
              canvasRef={canvas} viewKey={code} colors={data.colors} onColor={setColor} look={look} setLook={setLook} nodes={nodes} roots={roots} closed={closed} toggle={toggle}
              selId={selId} setSelId={setSelId} canEdit={canEdit} showAdd={data.canEdit} connect={connect} targetId={link?.targetId}
              place={place} onPlaced={placed} onOffset={saveOffset} onDropRole={drop}
              empty={data.canEdit
                ? "No structure yet. Drag the most senior designation here from “Not placed”, then drop the others on it."
                : "No structure has been made for this project yet."}
            />
          </Section>

          <div className="w-full lg:w-[320px] shrink-0 space-y-3">
            {sel && (
              <Details
                key={sel.id} node={sel} nodes={nodes} canEdit={canEdit} showActions={data.canEdit}
                onAdd={(placement) => setAdding({ placement, node: sel })}
                onMove={(p) => move(sel, p)} onLook={(v) => run("look", { id: sel.id, ...v })}
                onEdit={sel.inSettings === false ? null : () => setEditing({ role: sel })}
                onRemove={() => setRemoving(sel)}
              />
            )}
            <Section
              title={`Not placed (${data.unplaced.length})`}
              right={data.canEdit && <Btn size="sm" disabled={busy} onClick={() => setEditing({ role: null })}>New designation</Btn>}
            >
              {data.unplaced.length === 0 ? (
                <div className="text-gray-600 py-1">
                  {nodes.length ? "Every designation of this project is in the structure." : "This project has no designations yet. Create the first one."}
                </div>
              ) : (
                <ul className="space-y-1 max-h-[340px] overflow-auto">
                  {data.unplaced.map((r) => (
                    <li
                      key={roleKey(r)}
                      draggable={canEdit}
                      onDragStart={(e) => e.dataTransfer.setData(DRAG, roleKey(r))}
                      className={`border border-[#b5b5b5] bg-white px-2 py-1 flex items-start gap-1 ${canEdit ? "cursor-grab hover:bg-[#f2f8fb]" : ""}`}
                    >
                      {data.canEdit && <GripVertical size={14} className="mt-0.5 shrink-0 text-gray-400" />}
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold break-words">{r.designation}</div>
                        <div className="text-[12px] text-gray-600 break-words">{[r.team, peopleOf(r)].filter(Boolean).join(" · ")}</div>
                      </div>
                      {data.canEdit && (
                        <button
                          type="button" disabled={busy} onClick={() => setEditing({ role: r })}
                          title="Change name or person" aria-label={`Edit ${r.designation}`}
                          className="shrink-0 p-1 rounded-sm text-[#2f7d95] hover:bg-[#d6e9f0] disabled:opacity-50"
                        >
                          <Pencil size={13} />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-[12px] text-gray-600 mt-2">
                Page rights of a designation are set by super admin in Settings › Role &amp; Designation.
              </p>
            </Section>
            <Notice>
              In MIS tasks, a person sees and assigns work to everyone below them in this structure, and never sees
              the tasks of anyone above them.
            </Notice>
          </div>
        </div>
      )}

      <ConnectOverlay
        key={link?.mode === "pick" ? "pick" : "hover"} state={link} unplaced={data?.unplaced || []} busy={busy} onClose={closeLink}
        onPick={async (role, gap) => {
          const p = spotOf(link, gap);
          if (await add(role, p.placement, p.node, p.at, p.gap)) setLink(null);
        }}
        onNew={(gap) => { setEditing({ role: null, then: spotOf(link, gap) }); setLink(null); }}
      />
      {adding && (
        <AddDialog
          {...adding} unplaced={data.unplaced} busy={busy} onClose={() => setAdding(null)}
          onAdd={async (role, gap) => { if (await add(role, adding.placement, adding.node, null, gap)) setAdding(null); }}
          onNew={(gap) => { setEditing({ role: null, then: { ...adding, at: null, gap } }); setAdding(null); }}
        />
      )}
      {editing && (
        <DesignationDialog
          projectCode={code} role={editing.role} roles={roles} teams={data.teams || []} busy={busy}
          title={editing.then ? `New designation: ${ADD_TITLE[editing.then.placement](editing.then.node).replace(/^A/, "a")}` : undefined}
          onSave={saveRole} onDelete={deleteRole} onClose={() => setEditing(null)}
        />
      )}
      {arranging && (
        <HrDialog
          open title="Auto arrange the structure?" onClose={() => setArranging(false)}
          footer={(
            <>
              <Btn kind="plain" onClick={() => setArranging(false)}>Cancel</Btn>
              <Btn
                loading={busy}
                onClick={async () => { if (await run("arrange", {})) setArranging(false); }}
              >
                Arrange
              </Btn>
            </>
          )}
        >
          <p>Every card goes back to its automatic place, for everyone who opens this project. Who reports to whom does not change.</p>
        </HrDialog>
      )}
      {removing && (
        <HrDialog
          open title={`Remove ${removing.designation} from the structure?`} onClose={() => setRemoving(null)}
          footer={(
            <>
              <Btn kind="plain" onClick={() => setRemoving(null)}>Cancel</Btn>
              <Btn
                kind="danger" loading={busy}
                onClick={async () => {
                  if (await run("remove", { id: removing.id }, `${removing.designation} removed`)) {
                    setRemoving(null);
                    setSelId(null);
                  }
                }}
              >
                Remove
              </Btn>
            </>
          )}
        >
          <p>
            Anyone directly below moves up one level. The designation and its person stay under “Not placed”, but
            they no longer see tasks through this position.
          </p>
        </HrDialog>
      )}
    </div>
  );
}

/* ───────────────────────── side panel ───────────────────────── */

function Details({ node, nodes, canEdit, showActions, onAdd, onMove, onLook, onEdit, onRemove }) {
  const level = levelsOf(nodes)[node.id];
  const first = level - (node.levelGap || 1) + 1;          // the level right under the senior
  const below = descendantIds(nodes, node.id);
  const above = new Set(ancestorIds(nodes, node.id));
  const names = (ids) => nodes.filter((n) => ids.has(n.id)).map(roleLabel).join(", ") || "Nobody";
  return (
    <Section title={node.designation}>
      <div className="space-y-2">
        <div>{[peopleOf(node), node.team].filter(Boolean).join(" · ")}</div>
        <div><b>Sees tasks of:</b> {names(below)}</div>
        <div><b>Tasks seen by:</b> {names(above)}</div>
        {showActions && (
          <>
            <div>
              <div className="mb-1 text-[#1c3a5e]">Reports to</div>
              <SearchableSelect
                aria-label="Reports to" value={node.parentId ?? ""} disabled={!canEdit}
                placeholder="Nobody (top level)" clearLabel="Nobody (top level)"
                onChange={(v) => onMove(v ? Number(v) : null)}
                options={nodes.filter((n) => n.id !== node.id && !below.has(n.id)).map((n) => ({ value: n.id, label: roleLabel(n) }))}
              />
            </div>
            {node.parentId != null && (
              <div>
                <div className="mb-1 text-[#1c3a5e]">Shown on</div>
                <SearchableSelect
                  aria-label="Shown on" value={node.levelGap} disabled={!canEdit} placeholder="Next level" onChange={(v) => onLook({ levelGap: Number(v) || 1 })}
                  options={[1, 2, 3, 4].map((g) => ({ value: g, label: `Level ${first + g}${g === 1 ? " (child)" : g === 2 ? " (grandchild)" : ""}` }))}
                />
              </div>
            )}
            {nodes.some((n) => n.parentId === node.id) && (
              <div>
                <div className="mb-1 text-[#1c3a5e]">People below are drawn</div>
                <SearchableSelect
                  aria-label="People below are drawn" value={node.childSide ?? ""} disabled={!canEdit} placeholder="Automatic" clearLabel="Automatic" onChange={(v) => onLook({ childSide: v || null })}
                  options={[{ value: "bottom", label: "Below" }, { value: "left", label: "On the left" }, { value: "right", label: "On the right" }]}
                />
              </div>
            )}
            {onEdit && <Btn size="sm" className="w-full" disabled={!canEdit} onClick={onEdit}>Change name or person</Btn>}
            <div className="flex flex-wrap gap-1.5">
              <Btn size="sm" disabled={!canEdit} onClick={() => onAdd("child")}>Add below</Btn>
              <Btn size="sm" disabled={!canEdit} onClick={() => onAdd("parallel")}>Add same level</Btn>
              <Btn size="sm" disabled={!canEdit} onClick={() => onAdd("parent")}>Add above</Btn>
              <Btn size="sm" kind="danger" disabled={!canEdit} onClick={onRemove}>Remove</Btn>
            </div>
          </>
        )}
      </div>
    </Section>
  );
}

function AddDialog({ placement, node, unplaced, busy, onClose, onAdd, onNew }) {
  const [key, setKey] = useState("");
  const [gap, setGap] = useState("1");
  const role = unplaced.find((r) => roleKey(r) === key);
  return (
    <HrDialog
      open title={ADD_TITLE[placement](node)} onClose={onClose}
      footer={(
        <>
          <Btn kind="plain" className="mr-auto" disabled={busy} onClick={() => onNew(Number(gap) || 1)}>New designation</Btn>
          <Btn kind="plain" onClick={onClose}>Cancel</Btn>
          <Btn data-shortcut="submit" loading={busy} disabled={!role} onClick={() => onAdd(role, Number(gap) || 1)}>Add</Btn>
        </>
      )}
    >
      {placement === "child" && unplaced.length > 0 && (
        <Field label="Show as">
          <SearchableSelect aria-label="Show as" value={gap} onChange={(v) => setGap(v || "1")} placeholder="Child" options={[{ value: "1", label: "Child (next level)" }, { value: "2", label: "Grandchild (one level lower)" }]} />
        </Field>
      )}
      {unplaced.length ? (
        <Field label="Designation" required>
          <SearchableSelect
            aria-label="Designation" placeholder="Choose a designation"
            value={key} onChange={(v) => setKey(v || "")}
            options={unplaced.map((r) => ({ value: roleKey(r), label: `${roleLabel(r)} — ${peopleOf(r)}` }))}
          />
        </Field>
      ) : (
        <Notice tone="warn">
          Every designation of this project is already placed. Create a new one to add it here.
        </Notice>
      )}
    </HrDialog>
  );
}
