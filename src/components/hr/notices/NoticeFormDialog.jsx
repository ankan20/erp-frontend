"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { API_ENDPOINTS } from "@/config/api.config";
import { isHrLogin } from "@/lib/hrLogin";
import RichTextEditor from "@/components/issue-tracker/RichTextEditor";
import { Btn, Field, HrDialog, SelectInput, TextInput, fmtDate, hrCall } from "@/components/hr/common/HrKit";

const N = API_ENDPOINTS.HR.NOTICES;
const asHtml = (v) => (!v || /^\s*<[a-z]/i.test(v) ? v : `<div>${v}</div>`);

const inDays = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

async function uploadPicture(file) {
  if (file.size > 5 * 1024 * 1024) {
    toast.error("The picture is larger than 5 MB");
    return null;
  }
  const fd = new FormData();
  fd.append("file", file);
  const r = await hrCall({ url: `${N.BASE}/pictures`, method: "POST", data: fd });
  return r?.data?.url || null;
}

function Tick({ checked, onChange, children }) {
  return (
    <label className="flex items-start gap-2 text-sm cursor-pointer">
      <input type="checkbox" className="mt-1" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

function EmployeePicker({ people, picked, onChange }) {
  const [search, setSearch] = useState("");
  const [dept, setDept] = useState("");
  const depts = useMemo(() => [...new Set(people.map((p) => p.department).filter(Boolean))].sort(), [people]);
  const q = search.trim().toLowerCase();
  const shown = people.filter((p) => (!dept || p.department === dept)
    && (!q || [p.full_name, p.emp_code, p.designation, p.work_location].some((v) => String(v || "").toLowerCase().includes(q))));
  const allShown = shown.length > 0 && shown.every((p) => picked.has(p.id));
  const toggle = (ids, on) => {
    const next = new Set(picked);
    ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
    onChange(next);
  };
  return (
    <div className="border border-[#b5b5b5]">
      <div className="flex flex-wrap items-center gap-2 p-2 bg-[#f7f7f7] border-b border-[#b5b5b5]">
        <div className="w-56"><TextInput value={search} onChange={setSearch} placeholder="Search name, code, designation" data-no-capitalize /></div>
        <div className="w-48"><SelectInput value={dept} onChange={setDept} options={depts} placeholder="All departments" /></div>
        <span className="ml-auto text-[13px]"><b>{picked.size}</b> selected</span>
      </div>
      <label className="flex items-center gap-2 px-2 py-1 text-[13px] border-b border-[#e3e3e3] cursor-pointer">
        <input type="checkbox" checked={allShown} disabled={!shown.length} onChange={(e) => toggle(shown.map((p) => p.id), e.target.checked)} />
        Select all shown ({shown.length})
      </label>
      <div className="max-h-[200px] overflow-y-auto">
        {shown.map((p) => (
          <label key={p.id} className="flex items-center gap-2 px-2 py-1 text-[13px] hover:bg-[#eef3fa] cursor-pointer">
            <input type="checkbox" checked={picked.has(p.id)} onChange={(e) => toggle([p.id], e.target.checked)} />
            <span className="font-medium">{p.full_name}</span>
            <span className="text-gray-600 truncate">{[p.emp_code, p.designation, p.department].filter(Boolean).join(", ")}</span>
            {!p.has_phone && <span className="ml-auto shrink-0 text-[11px] text-[#9c2b27]">No mobile number</span>}
          </label>
        ))}
        {!shown.length && <p className="p-2 text-[13px] text-gray-600">No employee found.</p>}
      </div>
    </div>
  );
}

/** Write or edit a draft, then publish it. `notice` (with recipients) is given when editing. */
export default function NoticeFormDialog({ kind, notice, onClose, onSaved }) {
  const [id, setId] = useState(notice?.id || null);
  const [f, setF] = useState({
    title: notice?.title || "", body: notice?.body || "", audience: notice?.audience || "all",
    show_until: notice ? notice.show_until || "" : inDays(7),
    on_website: !!notice?.on_website, send_whatsapp: !!notice?.send_whatsapp,
  });
  const [picked, setPicked] = useState(() => new Set((notice?.recipients || []).map((r) => r.employee_id)));
  const [people, setPeople] = useState(null);
  const [busy, setBusy] = useState("");
  const [confirm, setConfirm] = useState(false);
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const word = kind.toLowerCase();

  useEffect(() => {
    hrCall({ url: `${N.BASE}/employees` }).then((r) => setPeople(r?.data || []));
  }, []);

  const chosen = (people || []).filter((p) => f.audience === "all" || picked.has(p.id));
  const phones = chosen.filter((p) => p.has_phone).length;

  const check = () => {
    if (!f.title.trim()) return "Write the title";
    if (!f.body.replace(/<(?!img)[^>]*>|&nbsp;/g, "").trim()) return `Write the ${word}`;
    return null;
  };
  const saveDraft = () => hrCall({
    url: id ? `${N.BASE}/${id}` : N.BASE,
    method: id ? "PUT" : "POST",
    data: { ...f, kind, body: asHtml(f.body), employee_ids: [...picked] },
  });

  const save = async () => {
    const problem = check();
    if (problem) return toast.error(problem);
    setBusy("draft");
    const r = await saveDraft();
    setBusy("");
    if (r?.data) { toast.success(isHrLogin() ? "Draft saved" : "Draft saved. HR will check and publish it."); onSaved(); }
  };
  const askPublish = () => {
    const problem = check() || (f.audience === "selected" && !chosen.length ? "Choose at least one employee" : null);
    if (problem) return toast.error(problem);
    setConfirm(true);
  };
  const publish = async () => {
    setBusy("publish");
    const s = await saveDraft();
    if (s?.data) {
      setId(s.data.id); // if publishing fails, the next try uses the same draft
      const r = await hrCall({ url: `${N.BASE}/${s.data.id}/publish`, method: "POST" }, { success: true });
      if (r?.data) { onSaved(); return; }
    }
    setBusy("");
    setConfirm(false);
  };

  if (confirm) {
    return (
      <HrDialog open title={`Publish this ${word}?`} onClose={() => !busy && setConfirm(false)}
        footer={
          <>
            <Btn kind="plain" disabled={!!busy} onClick={() => setConfirm(false)}>Back</Btn>
            <Btn kind="submit" loading={busy === "publish"} onClick={publish} data-shortcut="submit">Publish</Btn>
          </>
        }>
        <p className="font-semibold">{f.title}</p>
        <ul className="list-disc pl-5 text-sm space-y-1">
          <li>Shows in the ERP to {f.audience === "all" ? "everyone who logs in" : `${chosen.length} selected employee(s)`}{f.show_until ? `, as a popup until ${fmtDate(f.show_until)}` : ""}.</li>
          <li>{f.send_whatsapp ? <><b>WhatsApp message to {phones} employee(s).</b> It can&apos;t be taken back.{chosen.length > phones ? ` ${chosen.length - phones} have no mobile number.` : ""}</> : "No WhatsApp message."}</li>
          <li>{f.on_website ? <><b>Posted on the company website.</b> Anyone can read it.</> : "Not posted on the website."}</li>
        </ul>
        <p className="text-[12px] text-gray-600">After publishing, the text can&apos;t be changed.</p>
      </HrDialog>
    );
  }

  return (
    <HrDialog open width={860} title={notice ? `Edit draft ${word} ${notice.ref_no}` : `New ${word}`} keepOpen onClose={onClose}
      footer={
        <>
          <Btn kind="plain" onClick={onClose}>Cancel</Btn>
          <Btn kind="draft" loading={busy === "draft"} disabled={!!busy} onClick={save}>Save as Draft</Btn>
          {isHrLogin() && <Btn kind="submit" disabled={!!busy || !people} onClick={askPublish}>Publish…</Btn>}
        </>
      }>
      <Field label="Title" required><TextInput value={f.title} onChange={set("title")} maxLength={200} /></Field>
      <RichTextEditor label={kind} initialHtml={f.body} onChange={set("body")} onUploadImage={uploadPicture} placeholder={`Write the ${word}`} />
      <Field label="Popup until" hint="People who have not read it see it as a popup until this day. After that it stays in their list.">
        <TextInput type="date" value={f.show_until} onChange={set("show_until")} />
      </Field>

      <div className="border border-[#b5b5b5] rounded-sm p-2 space-y-2">
        <p className="text-[13px] font-semibold">Who is it for?</p>
        <div className="flex gap-5 text-sm">
          {[["all", `All employees${people ? ` (${people.length})` : ""}`], ["selected", "Selected employees"]].map(([v, l]) => (
            <label key={v} className="flex items-center gap-2 cursor-pointer">
              <input type="radio" name="audience" checked={f.audience === v} onChange={() => set("audience")(v)} /> {l}
            </label>
          ))}
        </div>
        {f.audience === "selected" && (people ? <EmployeePicker people={people} picked={picked} onChange={setPicked} /> : <p className="text-sm text-gray-600">Loading employees…</p>)}
      </div>

      <div className="border border-[#b5b5b5] rounded-sm bg-[#f7f7f7] p-2 space-y-1.5">
        <Tick checked={f.send_whatsapp} onChange={set("send_whatsapp")}>Send on WhatsApp to the employees&apos; mobile numbers{f.send_whatsapp && people ? ` (${phones} number${phones === 1 ? "" : "s"})` : ""}</Tick>
        <Tick checked={f.on_website} onChange={set("on_website")}>Post on the website&apos;s News page. Anyone can read it, so keep internal matters out.</Tick>
      </div>
    </HrDialog>
  );
}
