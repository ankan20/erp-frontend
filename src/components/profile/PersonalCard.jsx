"use client";

import { useState } from "react";
import { Cake, Pencil, User } from "lucide-react";
import { toast } from "sonner";
import DateField from "@/components/common/DateField";
import SearchableSelect from "@/components/common/SearchableSelect";
import { API_ENDPOINTS } from "@/config/api.config";
import { apiRequest } from "@/lib/apiClient";
import { getInputClass } from "@/lib/formStyles";
import { GENDERS, OLDEST_DOB, dobError, todayISO } from "@/lib/personal";

const show = (iso) => {
  if (!/^\d{4}-\d\d-\d\d$/.test(iso || "")) return "Not given";
  const [y, m, d] = iso.split("-");
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
};

/** My Details: own date of birth and gender, changed by the person. */
export default function PersonalCard({ me }) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dob, setDob] = useState(me.dateOfBirth || "");
  const [gender, setGender] = useState(me.gender || "");
  const error = dobError(dob);

  const cancel = () => { setDob(me.dateOfBirth || ""); setGender(me.gender || ""); setEditing(false); };
  const save = async (e) => {
    e.preventDefault();
    if (error) return;
    setSaving(true);
    try {
      await apiRequest({ url: API_ENDPOINTS.ME, method: "PUT", data: { dateOfBirth: dob || null, gender: gender || null } });
      toast.success("Your details are saved");
      setEditing(false);
      window.dispatchEvent(new Event("erp:profile-updated")); // this page and the navbar read them again
    } catch (err) {
      toast.error(err?.message || "Could not save your details");
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <>
        {[[Cake, "Date of birth", show(me.dateOfBirth)], [User, "Gender", me.gender || "Not given"]].map(([Icon, label, value]) => (
          <div key={label} className="flex items-start gap-2.5 py-1.5">
            <Icon size={15} className="mt-0.5 shrink-0 text-gray-400" />
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wide text-gray-500">{label}</p>
              <p className="text-sm text-gray-800">{value}</p>
            </div>
          </div>
        ))}
        {me.role !== "guest" && (
          <button type="button" onClick={() => setEditing(true)}
            className="mt-2 inline-flex min-h-8 cursor-pointer items-center gap-1.5 border border-[#8ea3bf] bg-white px-3 text-sm text-[#1f3864] hover:bg-[#ddebf7]">
            <Pencil size={13} /> Edit
          </button>
        )}
      </>
    );
  }
  return (
    <form onSubmit={save} className="space-y-3">
      <label className="block">
        <span className="mb-1 block text-[12px] text-[#1c3a5e]">Date of birth</span>
        <DateField value={dob} onChange={(e) => setDob(e.target.value)} min={OLDEST_DOB} max={todayISO()} showToday={false}
          data-no-year-autofill disabled={saving} className={`${getInputClass(!!error, saving)} w-full`} />
        {error && <span role="alert" className="mt-1 block text-[12px] text-red-600">{error}</span>}
      </label>
      <div>
        <span className="mb-1 block text-[12px] text-[#1c3a5e]">Gender</span>
        <SearchableSelect options={GENDERS} value={gender} onChange={(v) => setGender(v || "")} placeholder="Select gender"
          clearLabel="Not given" aria-label="Gender" disabled={saving} />
      </div>
      <div className="flex gap-2">
        <button type="submit" disabled={saving || !!error}
          className="min-h-8 cursor-pointer border border-[#1f3864] bg-[#2f5597] px-3 text-sm text-white hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60">
          {saving ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={cancel} disabled={saving}
          className="min-h-8 cursor-pointer border border-[#8ea3bf] bg-white px-3 text-sm text-[#1f3864] hover:bg-[#ddebf7]">Cancel</button>
      </div>
    </form>
  );
}
