"use client";

// Organization Structure: one tree of designations per project. The designations and their
// people come from Settings → Role & Designation; here they are only put in order.
// The tree decides whose tasks a person sees in MIS (backend: app/modules/hr/org/hierarchy.py).

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, GripVertical, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { API_ENDPOINTS } from "@/config/api.config";
import { currentProject } from "@/lib/misTasks";
import { Btn, Field, HrDialog, Notice, PageLoader, Section, SelectInput, hrCall } from "@/components/hr/common/HrKit";
import { ancestorIds, buildTree, descendantIds, peopleOf, roleKey, roleLabel } from "./orgTree";
import { CardArrows, ConnectOverlay } from "./orgConnect";
import "./orgTree.css";

const O = API_ENDPOINTS.HR.ORG;
const DRAG = "application/x-org";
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
  const [zoom, setZoom] = useState(100);
  const [adding, setAdding] = useState(null);       // { placement, node }
  const [removing, setRemoving] = useState(null);   // node
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState(null);           // arrow being hovered / drawn / picked, see orgConnect
  const closeLink = useCallback(() => setLink(null), []);

  useEffect(() => {
    hrCall({ url: O.PROJECTS, method: "GET" }).then((r) => {
      const list = r?.data || [];
      const now = currentProject()?.code;
      setProjects(list);
      setCode(list.find((p) => p.code === now)?.code || list[0]?.code || "");
    });
  }, []);

  useEffect(() => {
    if (!code) return undefined;
    let alive = true;
    hrCall({ url: O.TREE, method: "GET", params: { projectCode: code } }).then((r) => alive && setData(r?.data || null));
    return () => { alive = false; };
  }, [code]);

  const nodes = useMemo(() => data?.nodes || [], [data]);
  const roots = useMemo(() => buildTree(nodes), [nodes]);
  const sel = nodes.find((n) => n.id === selId) || null;
  const canEdit = !!data?.canEdit && !busy;

  // every change returns the whole fresh tree
  const change = useCallback(async (opts, success) => {
    setBusy(true);
    const r = await hrCall(opts, success ? { success } : undefined);
    setBusy(false);
    if (r?.data?.nodes) setData(r.data);
    return !!r;
  }, []);

  const add = (role, placement, ref) => change({
    url: O.NODES, method: "POST",
    data: { projectCode: code, designationId: role.designationId, teamId: role.teamId, placement, refNodeId: ref?.id ?? null },
  }, `${role.designation} added`);

  const move = async (node, parentId) => {
    if (node.parentId === parentId) return;
    if (parentId === node.id || descendantIds(nodes, node.id).has(parentId)) {
      toast.error(`${node.designation} cannot report to itself or to someone below it`);
      return;
    }
    const put = (to) => change({ url: `${O.NODES}/${node.id}/move`, method: "PUT", data: { parentId: to } });
    if (!(await put(parentId))) return;
    const boss = nodes.find((n) => n.id === parentId);
    toast.success(boss ? `${node.designation} now reports to ${boss.designation}` : `${node.designation} is now at the top level`,
      { action: { label: "Undo", onClick: () => put(node.parentId) } });
  };

  const drop = (e, target) => {
    e.preventDefault();
    e.stopPropagation();
    let d = null;
    try { d = JSON.parse(e.dataTransfer.getData(DRAG)); } catch { return; }
    if (!canEdit || !d) return;
    if (d.role) {
      const role = data.unplaced.find((r) => roleKey(r) === d.role);
      if (role) add(role, target ? "child" : "root", target);
      return;
    }
    const node = nodes.find((n) => n.id === d.node);
    if (!node || node.id === target?.id) return;
    move(node, target?.id ?? null);
  };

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

  const toggle = (id) => setClosed((s) => {
    const n = new Set(s);
    if (!n.delete(id)) n.add(id);
    return n;
  });

  if (!projects) return <PageLoader />;
  if (!projects.length) return <PageNotAvailable />;

  const ctx = {
    selId, setSelId, closed, toggle, canEdit, drop, showAdd: data?.canEdit, connect, targetId: link?.targetId,
  };
  return (
    <div className="p-3 text-[13px] space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-[420px]">
          <Field label="Project" labelWidth={90}>
            <SelectInput
              value={code}
              onChange={(v) => { if (v && v !== code) { setData(null); setSelId(null); setClosed(new Set()); setCode(v); } }}
              options={projects.map((p) => ({ value: p.code, label: `${p.code} : ${p.name || ""}` }))}
            />
          </Field>
        </div>
        {data && !data.canEdit && <span className="text-gray-600">View only</span>}
      </div>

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
                <div className="flex items-center">
                  <Btn size="sm" kind="plain" aria-label="Zoom out" disabled={zoom <= 50} onClick={() => setZoom(zoom - 10)}><Minus size={12} /></Btn>
                  <button type="button" className="w-12 text-[12px]" title="Reset zoom" onClick={() => setZoom(100)}>{zoom}%</button>
                  <Btn size="sm" kind="plain" aria-label="Zoom in" disabled={zoom >= 150} onClick={() => setZoom(zoom + 10)}><Plus size={12} /></Btn>
                </div>
              </>
            )}
          >
            <div
              className="overflow-auto min-h-[420px] max-h-[calc(100vh-230px)] p-4 pt-7"
              onDragOver={(e) => canEdit && e.preventDefault()}
              onDrop={(e) => drop(e, null)}
              onClick={() => setSelId(null)}
            >
              {roots.length ? (
                <ul className="org-tree" style={{ zoom: zoom / 100 }} role="tree" aria-label="Organization structure">
                  {roots.map((n) => <Branch key={n.id} node={n} ctx={ctx} />)}
                </ul>
              ) : (
                <div className="py-24 text-center text-gray-600">
                  {data.canEdit
                    ? "No structure yet. Drag the most senior designation here from “Not placed”, then drop the others on it."
                    : "No structure has been made for this project yet."}
                </div>
              )}
            </div>
          </Section>

          <div className="w-full lg:w-[320px] shrink-0 space-y-3">
            {sel && (
              <Details
                key={sel.id} node={sel} nodes={nodes} canEdit={canEdit} showActions={data.canEdit}
                onAdd={(placement) => setAdding({ placement, node: sel })}
                onMove={(p) => move(sel, p)}
                onRemove={() => setRemoving(sel)}
              />
            )}
            <Section title={`Not placed (${data.unplaced.length})`}>
              {data.unplaced.length === 0 ? (
                <div className="text-gray-600 py-1">Every designation of this project is in the structure.</div>
              ) : (
                <ul className="space-y-1 max-h-[340px] overflow-auto">
                  {data.unplaced.map((r) => (
                    <li
                      key={roleKey(r)}
                      draggable={canEdit}
                      onDragStart={(e) => e.dataTransfer.setData(DRAG, JSON.stringify({ role: roleKey(r) }))}
                      className={`border border-[#b5b5b5] bg-white px-2 py-1 flex items-start gap-1 ${canEdit ? "cursor-grab hover:bg-[#f2f8fb]" : ""}`}
                    >
                      {data.canEdit && <GripVertical size={14} className="mt-0.5 shrink-0 text-gray-400" />}
                      <div className="min-w-0">
                        <div className="font-semibold break-words">{r.designation}</div>
                        <div className="text-[12px] text-gray-600 break-words">{[r.team, peopleOf(r)].filter(Boolean).join(" · ")}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-[12px] text-gray-600 mt-2">
                Designations and their people come from Settings › Role &amp; Designation.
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
        onPick={async (role) => { if (await add(role, link.placement, link.node)) setLink(null); }}
      />
      {adding && (
        <AddDialog
          {...adding} unplaced={data.unplaced} busy={busy} onClose={() => setAdding(null)}
          onAdd={async (role) => { if (await add(role, adding.placement, adding.node)) setAdding(null); }}
        />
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
                  if (await change({ url: `${O.NODES}/${removing.id}`, method: "DELETE" }, `${removing.designation} removed`)) {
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
            Anyone directly below moves up one level. The designation and its people stay in Role &amp; Designation, but
            they no longer see tasks through this position.
          </p>
        </HrDialog>
      )}
    </div>
  );
}

/* ─────────────────────────── tree ─────────────────────────── */

function Branch({ node, ctx }) {
  const { selId, setSelId, closed, toggle, canEdit, drop, showAdd, connect, targetId } = ctx;
  const [over, setOver] = useState(false);
  const kids = node.children;
  const isClosed = closed.has(node.id);
  const selected = selId === node.id;
  const select = (e) => { e.stopPropagation(); setSelId(selected ? null : node.id); };
  return (
    <li role="treeitem" aria-selected={selected} aria-expanded={kids.length ? !isClosed : undefined}>
      <div className="inline-block relative group/card">
        {/* a div, not a button: Firefox does not start a drag on buttons */}
        <div
          role="button"
          tabIndex={0}
          data-org-node={node.id}
          draggable={canEdit}
          onDragStart={(e) => e.dataTransfer.setData(DRAG, JSON.stringify({ node: node.id }))}
          onDragOver={(e) => { if (canEdit) { e.preventDefault(); setOver(true); } }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { setOver(false); drop(e, node); }}
          onClick={select}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(e); } }}
          className={`w-[190px] text-left border bg-white align-top cursor-pointer ${
            over || targetId === node.id ? "border-[#d97a2b] ring-2 ring-[#f4b183]" : selected ? "border-[#4d8ea3] ring-2 ring-[#7fc3d4]" : "border-[#8f8f8f] hover:border-[#4d8ea3]"
          }`}
        >
          <span className={`block px-2 py-1 border-b border-[#b5b5b5] font-semibold break-words ${selected ? "bg-[#d6e6f2]" : "bg-[#e8f0df]"}`}>
            {node.designation}
          </span>
          <span className="block px-2 py-1 text-[12px] leading-snug">
            {node.users.map((u) => (
              <span key={u.id} className={`block break-words ${u.active ? "" : "text-gray-500 line-through"}`}>{u.name}</span>
            ))}
            {!node.users.length && <span className="block text-amber-700">{node.inSettings ? "Vacant" : "Removed from settings"}</span>}
            {node.team && <span className="block text-gray-600 break-words">{node.team}</span>}
          </span>
        </div>
        {showAdd && (
          <CardArrows node={node} hasToggle={kids.length > 0} pinned={selected} disabled={!canEdit} connect={connect} />
        )}
        {kids.length > 0 && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); toggle(node.id); }}
            aria-label={isClosed ? `Show positions below ${node.designation}` : `Hide positions below ${node.designation}`}
            className="absolute left-1/2 -translate-x-1/2 -bottom-[10px] z-10 h-5 px-1 flex items-center text-[11px] border border-[#8f8f8f] bg-white hover:bg-[#e3f2f7]"
          >
            {isClosed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}{kids.length}
          </button>
        )}
      </div>
      {kids.length > 0 && !isClosed && (
        <ul role="group">{kids.map((k) => <Branch key={k.id} node={k} ctx={ctx} />)}</ul>
      )}
    </li>
  );
}

/* ───────────────────────── side panel ───────────────────────── */

function Details({ node, nodes, canEdit, showActions, onAdd, onMove, onRemove }) {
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
              <SelectInput
                value={node.parentId ?? ""} disabled={!canEdit} placeholder="Nobody (top level)"
                onChange={(v) => onMove(v ? Number(v) : null)}
                options={nodes.filter((n) => n.id !== node.id && !below.has(n.id)).map((n) => ({ value: n.id, label: roleLabel(n) }))}
              />
            </div>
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

function AddDialog({ placement, node, unplaced, busy, onClose, onAdd }) {
  const [key, setKey] = useState("");
  const role = unplaced.find((r) => roleKey(r) === key);
  return (
    <HrDialog
      open title={ADD_TITLE[placement](node)} onClose={onClose}
      footer={(
        <>
          <Btn kind="plain" onClick={onClose}>Cancel</Btn>
          <Btn data-shortcut="submit" loading={busy} disabled={!role} onClick={() => onAdd(role)}>Add</Btn>
        </>
      )}
    >
      {unplaced.length ? (
        <Field label="Designation" required>
          <SelectInput
            value={key} onChange={setKey}
            options={unplaced.map((r) => ({ value: roleKey(r), label: `${roleLabel(r)} — ${peopleOf(r)}` }))}
          />
        </Field>
      ) : (
        <Notice tone="warn">
          Every designation of this project is already placed. To add another, create it in Settings › Role &amp; Designation.
        </Notice>
      )}
    </HrDialog>
  );
}
