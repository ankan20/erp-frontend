"use client";

// Organization Structure: one tree of designations per project. The designations and their
// people come from Settings → Role & Designation; here they are only put in order.
// The tree decides whose tasks a person sees in MIS (backend: app/modules/hr/org/hierarchy.py).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GripVertical } from "lucide-react";
import { toast } from "sonner";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { API_ENDPOINTS } from "@/config/api.config";
import { currentProject } from "@/lib/misTasks";
import { Btn, Field, HrDialog, Notice, PageLoader, Section, SelectInput, hrCall } from "@/components/hr/common/HrKit";
import { CARD_W, ancestorIds, buildTree, descendantIds, peopleOf, roleKey, roleLabel } from "./orgTree";
import OrgCanvas from "./OrgCanvas";
import { ConnectOverlay } from "./orgConnect";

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
  const [arranging, setArranging] = useState(false);
  const [place, setPlace] = useState(null);         // { id, x, y } where a just added card should go
  const placed = useCallback(() => setPlace(null), []);
  const canvas = useRef(null);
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

  const wanted = useRef("");                        // a slow answer for another project must not win
  const load = useCallback(async (c) => {
    wanted.current = c;
    const r = await hrCall({ url: O.TREE, method: "GET", params: { projectCode: c } });
    if (wanted.current === c) setData(r?.data || null);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load on project change
  useEffect(() => { if (code) load(code); }, [code, load]);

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
    return r;
  }, []);

  // `at` = canvas spot for the new card (null = its automatic place)
  const add = async (role, placement, ref, at = null) => {
    const r = await change({
      url: O.NODES, method: "POST",
      data: { projectCode: code, designationId: role.designationId, teamId: role.teamId, placement, refNodeId: ref?.id ?? null },
    }, `${role.designation} added`);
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
    const put = (to) => change({ url: `${O.NODES}/${node.id}/move`, method: "PUT", data: { parentId: to } });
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
    setData((d) => d && { ...d, nodes: d.nodes.map((n) => (n.id === id ? { ...n, dx, dy } : n)) });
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
                {data.canEdit && nodes.some((n) => n.dx || n.dy) && (
                  <Btn size="sm" kind="plain" disabled={busy} title="Put every card back in a tidy tree" onClick={() => setArranging(true)}>Auto arrange</Btn>
                )}
              </>
            )}
          >
            <OrgCanvas
              canvasRef={canvas} viewKey={code} nodes={nodes} roots={roots} closed={closed} toggle={toggle}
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
                      onDragStart={(e) => e.dataTransfer.setData(DRAG, roleKey(r))}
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
        onPick={async (role) => {
          // dropped on empty space: the card goes there. A new senior takes over the place of the card below it.
          const w = link.to && link.placement !== "parent" ? canvas.current.toWorld(link.to.x, link.to.y) : null;
          const at = w && { x: w.x - { bottom: CARD_W / 2, left: CARD_W, right: 0 }[link.side], y: link.side === "bottom" ? w.y : w.y - 38 };
          if (await add(role, link.placement, link.node, at)) setLink(null);
        }}
      />
      {adding && (
        <AddDialog
          {...adding} unplaced={data.unplaced} busy={busy} onClose={() => setAdding(null)}
          onAdd={async (role) => { if (await add(role, adding.placement, adding.node)) setAdding(null); }}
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
                onClick={async () => { if (await change({ url: O.ARRANGE, method: "POST", data: { projectCode: code } })) setArranging(false); }}
              >
                Arrange
              </Btn>
            </>
          )}
        >
          <p>Every card goes back to a tidy tree, for everyone who opens this project. Who reports to whom does not change.</p>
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
