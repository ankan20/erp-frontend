"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { API_ENDPOINTS } from "@/config/api.config";
import { Btn, GridTable, HrDialog, Notice, PageLoader, SelectInput, TextInput, fmtDateTime, hrCall } from "@/components/hr/common/HrKit";
import HrLoginFields, { hrLoginError } from "./HrLoginFields";

const URL = API_ENDPOINTS.SETTINGS.HR_ACCESS;
const nice = (p) => p.replace(/^hr_/, "").replaceAll("_", " ");

/** Super admin: who has an HR login (HR mail ID + password), and who of them sees salaries. */
export default function HrAccess({ onClose }) {
  const [rows, setRows] = useState(null);
  const [search, setSearch] = useState("");
  const [show, setShow] = useState("");
  const [user, setUser] = useState(null);       // whose HR login is open
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => hrCall({ url: URL, method: "GET" }).then((r) => setRows(r?.data || []));
  useEffect(() => { load(); }, []);

  const open = (u) => { setUser(u); setForm({ hr: true, payroll: u.payroll, email: u.hr_email || "", password: "" }); };
  const save = async () => {
    const wrong = hrLoginError(form, user.ready);
    if (wrong) return toast.error(wrong);
    setBusy(true);
    const r = await hrCall({ url: `${URL}/${user.id}`, method: "PUT", data: form }, { success: `${user.username}: ${form.hr ? "HR login saved" : "HR login removed"}` });
    setBusy(false);
    if (r) { setUser(null); load(); }
  };

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (rows || [])
      .filter((u) => (show === "hr" ? u.hr : show === "edit" ? u.edit_pages.length && !u.hr : true))
      .filter((u) => !q || `${u.username} ${u.emp_code} ${u.login_username} ${u.hr_email || ""}`.toLowerCase().includes(q))
      .sort((a, b) => b.hr - a.hr || b.edit_pages.length - a.edit_pages.length || a.username.localeCompare(b.username));
  }, [rows, search, show]);
  const count = (f) => (rows || []).filter(f).length;
  const hrCount = count((u) => u.hr), editOnly = count((u) => u.edit_pages.length && !u.hr), unfinished = count((u) => u.hr && !u.ready);

  if (user) return (
    <HrDialog open keepOpen title={`HR login of ${user.username}`} onClose={() => setUser(null)} width={560} footer={<>
      <Btn kind="plain" onClick={() => setUser(null)}>Back</Btn>
      <Btn kind="submit" loading={busy} onClick={save}>Save</Btn>
    </>}>
      <HrLoginFields value={form} onChange={setForm} hasPassword={user.ready} disabled={busy} />
      {!form.hr && user.hr && <Notice tone="warn">Saving removes the HR mail ID and password. If this person is logged in as HR now, that login ends at once.</Notice>}
    </HrDialog>
  );

  return (
    <HrDialog open title="HR logins" onClose={onClose} width={960} footer={<Btn kind="plain" onClick={onClose}>Close</Btn>}>
      {!rows ? <PageLoader /> : <>
        <Notice tone="info">
          An HR person logs in with their <b>HR mail ID</b> and HR password and gets the whole HRMS, for all projects. <b>Payroll</b>{" "}adds the pages with salary:
          Payroll, Statutory, Offer and Appointment Letters, F&amp;F, and salary and bank details in Employee Master.
        </Notice>
        {unfinished > 0 && <Notice tone="warn">{unfinished} HR user(s) have no mail ID yet, so they cannot log in as HR. Press Set up in their row.</Notice>}
        {hrCount === 0 && <Notice tone="warn">Nobody has an HR login yet, so nobody can manage HR records.</Notice>}
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-60"><SelectInput value={show} onChange={setShow} placeholder={`All users (${rows.length})`} options={[
            { value: "hr", label: `HR (${hrCount})` }, { value: "edit", label: `Edit rights, not HR (${editOnly})` },
          ]} /></div>
          <div className="ml-auto w-64"><TextInput value={search} onChange={setSearch} placeholder="Search user" /></div>
        </div>
        <div className="max-h-[52vh] overflow-auto">
          <GridTable empty="No users" rows={list} columns={[
            { key: "username", header: "User", render: (u) => <>{u.username}<div className="text-[11px] text-gray-600">{u.login_username}</div></> },
            { key: "hr_email", header: "HR Mail ID", render: (u) => (u.hr_email ? u.hr_email : u.hr ? <span className="text-[#9c2b27]">No mail ID yet</span> : "-") },
            { key: "payroll", header: "Payroll", width: 75, align: "center", render: (u) => (u.payroll ? "Yes" : "-") },
            { key: "pages", header: "Edit right today on", render: (u) => <span className="text-[12px]">{u.edit_pages.map(nice).join(", ") || "-"}</span> },
            { key: "by", header: "Last change", width: 150, render: (u) => (u.changed_at ? <span className="text-[12px]">{u.changed_by || "-"}<div className="text-[11px] text-gray-600">{fmtDateTime(u.changed_at)}</div></span> : "-") },
            { key: "do", header: "", width: 90, align: "center", render: (u) => <Btn size="sm" kind={u.ready ? "plain" : "primary"} onClick={() => open(u)}>{u.ready ? "Change" : "Set up"}</Btn> },
          ]} />
        </div>
      </>}
    </HrDialog>
  );
}
