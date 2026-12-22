"use client";

// Add or edit one designation of the project: its name, HO / SITE section and the person who
// holds it. Its page rights are set by super admin in Settings › Role & Designation.

import { useEffect, useState } from "react";
import SearchableSelect from "@/components/common/SearchableSelect";
import { Btn, Field, HrDialog, Notice, TextInput, hrCall } from "@/components/hr/common/HrKit";
import { API_ENDPOINTS } from "@/config/api.config";
import { roleKey } from "./orgTree";

const nameKey = (s) => String(s || "").trim().replace(/\s+/g, " ").toLowerCase();
const PERSON_LABEL = ["name", "empCode"];
const PERSON_SEARCH = ["name", "empCode", "loginName"];

/**
 * role  = the designation to edit, or null for a new one
 * roles = every designation of the project (names are used once per section)
 * onSave({ designationName?, teamId, userId? }) and onDelete() → true when saved
 */
export default function DesignationDialog({ projectCode, role, roles, teams, title, busy, onSave, onDelete, onClose }) {
  const holder = role?.users[0];
  const [name, setName] = useState(role?.designation || "");
  const [teamId, setTeamId] = useState(role?.teamId ?? teams[0]?.id);
  const [userId, setUserId] = useState(holder?.id ?? "");
  const [people, setPeople] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    hrCall({ url: API_ENDPOINTS.HR.ORG.PEOPLE, method: "GET", params: { projectCode } }).then((r) => setPeople(r?.data || []));
  }, [projectCode]);

  // the present holder stays selectable even when the login is now inactive
  const options = !people ? [] : holder && !people.some((p) => p.id === holder.id)
    ? [{ ...holder, name: `${holder.name} (inactive)` }, ...people] : people;
  const team = teams.find((t) => t.id === teamId)?.name;
  const taken = roles.find((r) => r.teamId === teamId && (!role || roleKey(r) !== roleKey(role)) && nameKey(r.designation) === nameKey(name));
  const renamed = nameKey(name) && name.trim().replace(/\s+/g, " ") !== role?.designation;
  const reassigned = String(userId || "") !== String(holder?.id ?? "");
  const ready = nameKey(name) && !(renamed && taken) && (!role || renamed || reassigned);

  const save = () => {
    if (!ready || busy) return;
    onSave({
      teamId,
      ...(renamed ? { designationName: name } : {}),
      ...(reassigned ? { userId: userId || null } : {}),
    });
  };

  if (deleting) {
    return (
      <HrDialog
        open title={`Delete ${role.designation}?`} onClose={() => !busy && setDeleting(false)}
        footer={(
          <>
            <Btn kind="plain" disabled={busy} onClick={() => setDeleting(false)}>Cancel</Btn>
            <Btn kind="danger" loading={busy} onClick={onDelete}>Delete</Btn>
          </>
        )}
      >
        <p>
          {holder ? `${role.users.map((u) => u.name).join(", ")} will lose this designation and its page rights. ` : "Its page rights are deleted too. "}
          Anyone directly below it in the structure moves up one level. This cannot be undone.
        </p>
      </HrDialog>
    );
  }

  return (
    <HrDialog
      open title={title || (role ? "Edit designation" : "New designation")} onClose={() => !busy && onClose()}
      footer={(
        <>
          {role && <Btn kind="danger" className="mr-auto" disabled={busy} onClick={() => setDeleting(true)}>Delete</Btn>}
          <Btn kind="plain" disabled={busy} onClick={onClose}>Cancel</Btn>
          <Btn data-shortcut="submit" loading={busy} disabled={!ready} onClick={save}>{role ? "Save" : "Create"}</Btn>
        </>
      )}
    >
      <Field label="Section" required>
        {role ? <span className="px-2">{team}</span> : (
          <div className="flex gap-4 px-2">
            {teams.map((t) => (
              <label key={t.id} className="flex items-center gap-1.5 cursor-pointer">
                <input type="radio" name="org-section" checked={t.id === teamId} onChange={() => setTeamId(t.id)} /> {t.name}
              </label>
            ))}
          </div>
        )}
      </Field>
      <Field label="Designation" required>
        <TextInput
          value={name} onChange={setName} error={renamed && taken} maxLength={100} autoFocus aria-label="Designation"
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); save(); } }}
        />
      </Field>
      {renamed && taken && <p role="status" className="text-red-600 text-[12px]">“{taken.designation}” already exists in {team}.</p>}
      <Field label="Person">
        <SearchableSelect
          aria-label="Person" options={options} loading={!people} value={userId} onChange={(v) => setUserId(v || "")}
          labelKey={PERSON_LABEL} searchKeys={PERSON_SEARCH} valueKey="id" placeholder="Vacant" clearLabel="Vacant"
        />
      </Field>
      {role?.users.length > 1 && (
        <Notice tone="warn">Held by {role.users.map((u) => u.name).join(", ")}. Choosing another person replaces all of them.</Notice>
      )}
      <Notice>
        {role ? "The person gets the page rights of this designation. " : "A new designation has no page rights yet. "}
        Super admin sets them in Settings › Role &amp; Designation.
      </Notice>
    </HrDialog>
  );
}
