"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import { getPageActions } from "@/components/common/PageActionButtons";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { getPageAccess } from "@/helper/getPageAccess";
import { API_ENDPOINTS } from "@/config/api.config";
import { isHrLogin } from "@/lib/hrLogin";
import { Btn, Notice, hrCall, today } from "@/components/hr/common/HrKit";
import EmployeeForm, { EMP_SECTIONS, validateEmployee } from "@/components/hr/employee/EmployeeForm";

const E = API_ENDPOINTS.HR.EMPLOYEE;
const START = {
  employee_status: "Active",
  employment_type: "Full-time",
  date_of_joining: today(),
  nationality: "Indian",
  pf_applicable: true,
  esi_applicable: false,
  gratuity_eligible: true,
};

export default function NewEmployeePage() {
  const router = useRouter();
  const access = isHrLogin() ? getPageAccess({ pageCode: "employee_management", pageType: "ADD" }) : { allowed: false };
  const pageActions = getPageActions({ router });
  const [form, setForm] = useState(START);
  const [errors, setErrors] = useState({});
  const [departments, setDepartments] = useState([]);
  const [saving, setSaving] = useState(false);
  const [nextCode, setNextCode] = useState("");

  useEffect(() => {
    if (!access.allowed) return;
    hrCall({ url: E.DEPARTMENTS, method: "GET" }).then((r) => setDepartments(r?.data || []));
    hrCall({ url: E.NEXT_CODE, method: "GET" }).then((r) => setNextCode(r?.data?.emp_code || ""));
  }, [access.allowed]);

  if (!access.allowed) return <PageNotAvailable />;

  const save = async () => {
    const errs = validateEmployee(form);
    setErrors(errs);
    if (Object.keys(errs).length) return toast.error("Fill the fields marked in red");
    setSaving(true);
    const r = await hrCall({ url: E.CREATE, method: "POST", data: form }, { success: true });
    setSaving(false);
    if (r?.data?.id) router.push(`/hr-management/employee/${r.data.id}`);
  };

  // reporting manager is set later on the record (it is a login user)
  const sections = EMP_SECTIONS.map((s) => ({ ...s, fields: s.fields.filter((f) => f.key !== "reporting_manager") }));

  return (
    <HeaderWrapper header={<PageHeader actions={pageActions} />}>
      <div className="p-3 space-y-3">
        <Notice>
          Hired through Recruitment? Mark the candidate <b>Joined</b> there instead — the employee record and the onboarding checklist are made for you from the letters.
          {nextCode && <> Leave the code blank to use <b>{nextCode}</b>.</>}
        </Notice>
        <EmployeeForm form={form} setForm={setForm} editing isNew errors={errors} departments={departments} sections={sections} />
        <div className="flex justify-end gap-3 pt-2 border-t border-[#d0d0d0]">
          <Btn kind="plain" onClick={() => router.push("/hr-management/employee")}>Cancel</Btn>
          <Btn kind="submit" loading={saving} onClick={save} data-shortcut="submit">Save Employee</Btn>
        </div>
      </div>
    </HeaderWrapper>
  );
}
