"use client";

import { useEffect, useMemo, useState } from "react";
import { API_ENDPOINTS } from "@/config/api.config";
import { Btn, GridTable, HrDialog, Notice, PageLoader, SelectInput, TextInput, fmtDateTime, hrCall } from "@/components/hr/common/HrKit";

const URL = API_ENDPOINTS.SETTINGS.HR_ACCESS;
const nice = (p) => p.replace(/^hr_/, "").replaceAll("_", " ");

/** Super admin: who may log in as HR, and who of them sees salaries. Every tick is saved at once. */
export default function HrAccess({ onClose }) {
  const [rows, setRows] = useState(null);
  const [search, setSearch] = useState("");
  const [show, setShow] = useState("");
  const [busy, setBusy] = useState(null);

  const load = () => hrCall({ url: URL, method: "GET" }).then((r) => setRows(r?.data || []));
  useEffect(() => { load(); }, []);

  const save = async (u, hr, payroll) => {
    setBusy(u.id);
    const r = await hrCall({ url: `${URL}/${u.id}`, method: "PUT", data: { hr, payroll } }, { success: `${u.username}: ${hr ? `HR${payroll ? " + Payroll" : ""}` : "no HR access"}` });
    if (r) await load();
    setBusy(null);
  };

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (rows || [])
      .filter((u) => (show === "hr" ? u.hr : show === "edit" ? u.edit_pages.length && !u.hr : true))
      .filter((u) => !q || `${u.username} ${u.emp_code} ${u.login_username}`.toLowerCase().includes(q))
      .sort((a, b) => b.hr - a.hr || b.edit_pages.length - a.edit_pages.length || a.username.localeCompare(b.username));
  }, [rows, search, show]);
  const hrCount = (rows || []).filter((u) => u.hr).length;
  const editOnly = (rows || []).filter((u) => u.edit_pages.length && !u.hr).length;

  return (
    <HrDialog open title="HR access" onClose={onClose} width={920} footer={<Btn kind="plain" onClick={onClose}>Close</Btn>}>
      {!rows ? <PageLoader /> : <>
        <Notice tone="info">
          A ticked user can choose <b>HR</b> on the login screen and gets the whole HRMS, for all projects. <b>Payroll</b> adds the pages with salary:
          Payroll, Statutory, Offer and Appointment Letters, F&amp;F, and salary and bank details in Employee Master. Removing a tick ends that HR login at once.
        </Notice>
        {hrCount === 0 && <Notice tone="warn">Nobody is marked as HR yet, so nobody can manage HR records.</Notice>}
        {editOnly > 0 && <Notice tone="warn">{editOnly} user(s) hold Edit on HR pages but are not HR. Edit alone no longer opens everyone&apos;s records. Tick the real HR people.</Notice>}
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-60"><SelectInput value={show} onChange={setShow} placeholder={`All users (${rows.length})`} options={[
            { value: "hr", label: `HR (${hrCount})` }, { value: "edit", label: `Edit rights, not HR (${editOnly})` },
          ]} /></div>
          <div className="ml-auto w-64"><TextInput value={search} onChange={setSearch} placeholder="Search user" /></div>
        </div>
        <div className="max-h-[52vh] overflow-auto">
          <GridTable empty="No users" rows={list} columns={[
            { key: "username", header: "User", render: (u) => <>{u.username}<div className="text-[11px] text-gray-600">{u.login_username}</div></> },
            { key: "hr", header: "HR", width: 60, align: "center", render: (u) => <input type="checkbox" aria-label={`HR: ${u.username}`} checked={u.hr} disabled={busy === u.id} onChange={(e) => save(u, e.target.checked, false)} /> },
            { key: "payroll", header: "Payroll", width: 75, align: "center", render: (u) => <input type="checkbox" aria-label={`Payroll: ${u.username}`} checked={u.payroll} disabled={!u.hr || busy === u.id} onChange={(e) => save(u, true, e.target.checked)} /> },
            { key: "pages", header: "Edit right today on", render: (u) => <span className="text-[12px]">{u.edit_pages.map(nice).join(", ") || "-"}</span> },
            { key: "by", header: "Last change", width: 170, render: (u) => (u.changed_at ? <span className="text-[12px]">{u.changed_by || "-"}<div className="text-[11px] text-gray-600">{fmtDateTime(u.changed_at)}</div></span> : "-") },
          ]} />
        </div>
      </>}
    </HrDialog>
  );
}
