"use client";

// Who can open a page (ERP users), and its public links.
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Copy, Pencil, Plus, Trash2, X } from "lucide-react";
import { call, day, dayTime, ROLES } from "@/lib/documentRegister";
import { BTN_PLAIN, BTN_PRIMARY, BTN_SMALL, Field, INPUT, TickAll, toggle, Window } from "./ui";

const TYPE = { erp: "ERP user", user: "Drive user", group: "Drive group" };

function RoleSelect({ value, onChange, label }) {
  return (
    <select className={INPUT.replace("w-full", "w-28 shrink-0")} value={value} aria-label={label} onChange={(e) => onChange(e.target.value)}>
      {ROLES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
    </select>
  );
}

export function AccessDialog({ pageId, onClose }) {
  const [members, setMembers] = useState([]);
  const [role, setRole] = useState("view");
  const [q, setQ] = useState("");
  const [found, setFound] = useState(null);
  const base = `/${pageId}/members`;
  const send = useCallback((path, method, data, ok) => call(path, method, data)
    .then((d) => { setMembers(d.members); if (ok) toast.success(ok); })
    .catch((e) => toast.error(e.message)), []);
  useEffect(() => { send(base); }, [send, base]);

  useEffect(() => {
    if (!q.trim()) return undefined;
    let live = true;
    const t = setTimeout(() => call(`/people?q=${encodeURIComponent(q.trim())}`)
      .then((d) => live && setFound(d.people)).catch((e) => toast.error(e.message)), 250);
    return () => { live = false; clearTimeout(t); };
  }, [q]);

  const has = new Set(members.filter((m) => m.type === "erp").map((m) => m.principal_id));
  return (
    <Window title="Who can open this page" onClose={onClose}>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <input autoFocus className={INPUT} placeholder="Search an ERP user by name, mail or code" value={q} onChange={(e) => { setQ(e.target.value); setFound(null); }} />
          {q.trim() && found && (
            <ul className="absolute z-20 left-0 right-0 mt-1 max-h-56 overflow-auto rounded border border-gray-300 bg-white shadow-lg">
              {found.length === 0 && <li className="px-3 py-2 text-[13px] text-gray-500">No active user found.</li>}
              {found.map((p) => (
                <li key={p.id}>
                  <button type="button" disabled={has.has(String(p.id))} className="w-full text-left px-3 py-1.5 hover:bg-blue-50 cursor-pointer disabled:opacity-50"
                    onClick={() => { send(base, "POST", { userId: p.id, role }, `${p.name} added`); setQ(""); }}>
                    <span className="text-[13px] font-medium">{p.name}</span>
                    <span className="text-[12px] text-gray-500"> · {p.empCode} · {p.email}{has.has(String(p.id)) ? " · already added" : ""}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <RoleSelect value={role} onChange={setRole} label="Access for new people" />
      </div>
      <p className="text-[12px] text-gray-500">{ROLES.map(([, l, d]) => `${l}: ${d}`).join(" · ")}. Super admins always have full access.</p>
      <ul className="max-h-72 overflow-auto divide-y divide-gray-200">
        {members.length === 0 && <li className="py-3 text-[13px] text-gray-500">Only super admins can open it now.</li>}
        {members.map((m) => (
          <li key={m.id} className="flex items-center gap-2 py-1.5">
            <div className="flex-1 min-w-0">
              <div className="text-[13px] font-medium truncate">{m.name} <span className="text-[11px] text-gray-500">· {TYPE[m.type]}</span></div>
              <div className="text-[12px] text-gray-500 truncate">{m.email}</div>
            </div>
            <RoleSelect value={m.role} label={`Access of ${m.name}`} onChange={(r) => send(`${base}/${m.id}`, "PATCH", { role: r }, "Changed")} />
            <button type="button" className={BTN_SMALL} aria-label={`Remove ${m.name}`} onClick={() => send(`${base}/${m.id}`, "DELETE", undefined, "Removed")}><X size={14} /></button>
          </li>
        ))}
      </ul>
    </Window>
  );
}

// New link, or change one (its address stays the same).
function LinkForm({ pageId, docs, link, start, onClose, onSaved }) {
  const [name, setName] = useState(link?.name || "");
  const [ticked, setTicked] = useState(() => new Set(link ? link.doc_ids : start));
  const [expires, setExpires] = useState(link?.expires_on || "");
  const [password, setPassword] = useState("");
  const [clear, setClear] = useState(false);
  const [busy, setBusy] = useState(false);
  const ids = docs.filter((d) => ticked.has(d.id)).map((d) => d.id);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const body = { name, doc_ids: ids };
    if ((link?.expires_on || "") !== expires) body.expires_on = expires || null; // only when it was changed
    if (password) body.password = password;
    if (clear) body.clear_password = true;
    try {
      await call(`/${pageId}/links${link ? `/${link.id}` : ""}`, link ? "PATCH" : "POST", body);
      toast.success(link ? "Link changed. Its address is the same." : "Link created");
      onSaved();
    } catch (err) {
      toast.error(err.message);
      setBusy(false);
    }
  };

  return (
    <Window title={link ? "Change public link" : "New public link"} onClose={onClose}>
      <form className="space-y-3" onSubmit={submit}>
        <Field label="Link name (only staff see this, for example Bank - SBI)"><input autoFocus className={INPUT} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <div>
          <span className="block text-[12px] font-semibold text-gray-600 mb-1">Documents this link shows ({ids.length} of {docs.length})</span>
          <div className="max-h-56 overflow-auto rounded border border-gray-300 text-[13px] divide-y divide-gray-200">
            <label className="flex items-center gap-2 px-2 py-1.5 bg-gray-100 sticky top-0 font-semibold"><TickAll docs={docs} ticked={ticked} setTicked={setTicked} /> All</label>
            {docs.map((d) => (
              <label key={d.id} className="flex items-center gap-2 px-2 py-1.5 hover:bg-blue-50 cursor-pointer">
                <input type="checkbox" className="h-4 w-4" checked={ticked.has(d.id)} onChange={() => setTicked(toggle(ticked, d.id))} />
                <span className="flex-1 truncate">{d.title}</span><span className="text-[12px] text-gray-500">{d.doc_no}</span>
              </label>
            ))}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Works until (optional)"><input type="date" className={INPUT} value={expires} onChange={(e) => setExpires(e.target.value)} /></Field>
          <Field label={link?.has_password ? "New password (leave empty to keep)" : "Password (optional)"}>
            <input className={INPUT} autoComplete="off" maxLength={200} value={password} disabled={clear} onChange={(e) => setPassword(e.target.value)} />
          </Field>
        </div>
        {link?.has_password && <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={clear} onChange={(e) => setClear(e.target.checked)} /> Remove the password</label>}
        <div className="flex justify-end gap-2">
          <button type="button" className={BTN_PLAIN} onClick={onClose}>Cancel</button>
          <button className={BTN_PRIMARY} disabled={busy || !name.trim() || !ids.length}>{link ? "Save" : "Create link"}</button>
        </div>
      </form>
    </Window>
  );
}

export function LinksDialog({ pageId, docs, ticked, startNew, onClose, confirm }) {
  const [links, setLinks] = useState(null);
  const [editing, setEditing] = useState(startNew ? "new" : null);
  const base = `/${pageId}/links`;
  const load = useCallback(() => call(base).then((d) => setLinks(d.links)).catch((e) => toast.error(e.message)), [base]);
  useEffect(() => { load(); }, [load]);
  const act = (path, method, data, ok) => call(path, method, data).then(() => { toast.success(ok); return load(); }).catch((e) => toast.error(e.message));

  if (editing) {
    return <LinkForm pageId={pageId} docs={docs} start={ticked} link={editing === "new" ? null : editing}
      onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />;
  }
  return (
    <Window title="Public links" onClose={onClose} className="sm:max-w-2xl">
      <div className="flex items-center gap-3">
        <p className="flex-1 text-[12px] text-gray-500">Anyone with a link can open it without login. They see only the documents ticked for that link.</p>
        <button type="button" className={BTN_PRIMARY} disabled={!docs.length} onClick={() => setEditing("new")}><Plus size={15} /> New link</button>
      </div>
      <ul className="max-h-[60vh] overflow-auto space-y-2">
        {links?.length === 0 && <li className="py-3 text-[13px] text-gray-500">No links yet.</li>}
        {(links || []).map((l) => {
          const works = l.is_active && !l.expired;
          return (
            <li key={l.id} className="rounded border border-gray-300 p-2.5">
              <div className="flex items-center gap-2 text-[13px]">
                <b className="flex-1 truncate">{l.name}</b>
                <b className={works ? "text-green-700" : "text-red-600"}>{!l.is_active ? "Off" : l.expired ? "Expired" : "On"}</b>
              </div>
              <div className="text-[12px] text-gray-500">
                {l.doc_ids.length} document{l.doc_ids.length === 1 ? "" : "s"} · {l.expires_on ? `until ${day(l.expires_on)}` : "no expiry"} · {l.has_password ? "password" : "no password"} · opened {l.open_count} time{l.open_count === 1 ? "" : "s"}{l.last_opened_at ? `, last ${dayTime(l.last_opened_at)}` : ""} · by {l.created_by}
              </div>
              <div className="text-[12px] break-all select-all my-1">{l.url}</div>
              {l.url_2 && <div className="text-[12px] break-all select-all my-1">{l.url_2}</div>}
              <div className="flex flex-wrap gap-1.5">
                {[[l.url, "Copy link"], [l.url_2, "Copy 2nd address"]].filter(([url]) => url).map(([url, label]) => (
                  <button key={label} type="button" className={BTN_SMALL} onClick={() => Promise.resolve().then(() => navigator.clipboard.writeText(url)).then(() => toast.success("Link copied"))
                    .catch(() => toast.error("Copy didn't work. Select the address and copy it."))}><Copy size={13} /> {label}</button>
                ))}
                <button type="button" className={BTN_SMALL} onClick={() => setEditing(l)}><Pencil size={13} /> Change documents</button>
                <button type="button" className={BTN_SMALL} onClick={() => act(`${base}/${l.id}`, "PATCH", { is_active: !l.is_active }, l.is_active ? "Link switched off" : "Link switched on")}>{l.is_active ? "Switch off" : "Switch on"}</button>
                <button type="button" className={`${BTN_SMALL} text-red-600`} onClick={() => confirm({
                  title: "Delete link?", description: `"${l.name}" will stop working for ever. To stop it for some time only, switch it off.`,
                  confirmLabel: "Delete", variant: "destructive", onConfirm: () => act(`${base}/${l.id}`, "DELETE", undefined, "Link deleted"),
                })}><Trash2 size={13} /> Delete</button>
              </div>
            </li>
          );
        })}
      </ul>
    </Window>
  );
}
