"use client";

import { useEffect, useState } from "react";
import { API_ENDPOINTS } from "@/config/api.config";
import { Btn, FigureStrip, GridTable, HrDialog, Notice, PageLoader, hrCall } from "@/components/hr/common/HrKit";

const URL = API_ENDPOINTS.SETTINGS.USER_EMPLOYEE_SYNC;

/** Preview, then apply, the two-way User <-> Employee backfill (same as scripts/sync_users_employees.py). */
export default function UserEmployeeSync({ onClose, onApplied }) {
  const [r, setR] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    hrCall({ url: URL, method: "GET" }).then((x) => { if (alive) setR(x?.data || null); });
    return () => { alive = false; };
  }, []);

  const apply = async () => {
    setBusy(true);
    const x = await hrCall({ url: URL, method: "POST" }, { success: "Users and employees linked" });
    setBusy(false);
    if (x) { setR(x.data); onApplied?.(); }
  };

  const todo = r ? r.linked.length + r.created.length : 0;
  const userCell = (x) => <>{x.user.username} <span className="text-gray-600">({x.user.emp_code || "-"})</span></>;

  return (
    <HrDialog open title="Sync users with employees" onClose={onClose} width={860}
      footer={<>
        <Btn kind="plain" onClick={onClose}>Close</Btn>
        {r && !r.applied && todo > 0 && <Btn kind="submit" loading={busy} onClick={apply}>Apply {todo} change(s)</Btn>}
      </>}>
      {!r ? <PageLoader /> : <>
        <Notice tone={r.applied ? "ok" : "info"}>
          {r.applied
            ? "Done. Logins below are now linked to their employee record."
            : "Preview only, nothing is changed yet. Every login without an employee is linked to the employee with the same code (or the same e-mail), otherwise a new employee is made from the login. Logins marked \"No employee record\" are left alone. Nothing is deleted."}
        </Notice>
        <FigureStrip items={[
          { label: "Already linked", value: r.already_linked },
          { label: "Link to existing", value: r.linked.length },
          { label: "New employee", value: r.created.length },
          { label: "Clashes", value: r.conflicts.length, tone: r.conflicts.length ? "text-[#9c2b27]" : undefined },
          { label: "No employee (by choice)", value: r.opted_out.length },
          { label: "Employees without login", value: r.employees_without_login.length },
        ]} />
        {r.linked.length > 0 && <>
          <p className="font-semibold mt-2 mb-1">Link to the existing employee</p>
          <GridTable rowKey="_k" rows={r.linked.map((x) => ({ ...x, _k: x.user.id }))} columns={[
            { key: "u", header: "Login", render: userCell },
            { key: "e", header: "Employee", render: (x) => `${x.employee.emp_code} — ${x.employee.full_name}` },
            { key: "by", header: "Matched by", width: 100, render: (x) => (x.by === "email" ? "Same e-mail" : "Same code") },
          ]} />
        </>}
        {r.created.length > 0 && <>
          <p className="font-semibold mt-2 mb-1">New employee record from the login</p>
          <GridTable rowKey="_k" rows={r.created.map((x) => ({ ...x, _k: x.user.id }))} columns={[
            { key: "u", header: "Login", render: userCell },
            { key: "e", header: "New employee", render: (x) => `${x.employee.emp_code} — ${x.employee.full_name}` },
          ]} />
          <p className="text-[11px] text-gray-600 mt-0.5">HR should fill joining date, department and salary on these records.</p>
        </>}
        {r.conflicts.length > 0 && <>
          <p className="font-semibold mt-2 mb-1 text-[#9c2b27]">Clashes — sort out on the user form</p>
          <GridTable rowKey="_k" rows={r.conflicts.map((x) => ({ ...x, _k: x.user.id }))} columns={[
            { key: "u", header: "Login", width: 260, render: userCell },
            { key: "reason", header: "Why" },
          ]} />
        </>}
        {r.employees_without_login.length > 0 && (
          <p className="text-gray-600 mt-2">
            {`${r.employees_without_login.length} employee(s) have no login. `}That is fine for staff who don&apos;t use the ERP;
            to give one a login use <b>+ Add User</b> and pick them from the employee directory.
          </p>
        )}
      </>}
    </HrDialog>
  );
}
