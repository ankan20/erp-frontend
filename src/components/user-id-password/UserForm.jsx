"use client";

import FormWithDocuments from "@/components/common/erp-form/FormWithDocuments";
import { useState, useRef, useEffect } from "react";
import { X } from "lucide-react";
import { Controller } from "react-hook-form";
import DateField from "@/components/common/DateField";
import SearchableSelect from "@/components/common/SearchableSelect";
import { GENDERS, OLDEST_DOB, dobError, todayISO } from "@/lib/personal";
import AuthImage from "@/components/common/AuthImage";
import { userFileUrl } from "@/lib/userFiles";
import { Input } from "@/components/ui/input";
import HrLoginFields, { hrLoginError } from "./HrLoginFields";
import SaveButton from "@/components/common/SaveButton";
import EditButton from "@/components/common/EditButton";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { toast } from "sonner";

import { useFormWithToast as useForm } from "@/hooks/useFormWithToast";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { ROLE, roleMap } from "@/config/role.config";
import { getInputClass, labelClass } from "@/lib/formStyles";
import { useRouter } from "next/navigation";

// ---------------- SCHEMA ----------------
const MAX_SIZE = 5 * 1024 * 1024;

const hrValue = (h) => ({ hr: !!h?.hr, payroll: !!h?.payroll, email: h?.hr_email || "", password: "" });

export default function UserForm({ mode = "create", data }) {
  const schema = z.object({
    username: z.string().min(1, "Required"),
    role: z.string().min(1, "Please SingleSelect Role"),
    employeeCode: z.string().min(1, "Required"),
    email: z.string().email("Invalid"),
    mobile: z.string().min(10, "Invalid"),
    whatsapp: z.string().min(10, "Invalid"),
    password:
      mode === "create" ? z.string().min(1, "Required") : z.string().optional(),
    status: z.string().min(1, "Required"),
    dateOfBirth: z.string().optional().refine((v) => !dobError(v), "Invalid"),
    gender: z.string().optional(),
  });
  const [isEditing, setIsEditing] = useState(mode === "create");
  const [signatureName, setSignatureName] = useState("");
  const [signatureError, setSignatureError] = useState("");
  const [previewSignature, setPreviewSignature] = useState("");
  const router = useRouter();

  const signatureRef = useRef(null);

  // Profile photo (upload only — no preview)
  const [photoName, setPhotoName] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [previewPhoto, setPreviewPhoto] = useState("");
  const photoRef = useRef(null);

  // Employee record: new | existing (from the employee directory) | none | keep (edit only)
  const [empLink, setEmpLink] = useState(mode === "create" ? "new" : "keep");
  const [empId, setEmpId] = useState("");
  const [empOptions, setEmpOptions] = useState([]);
  const linkedEmp = data?.employee || null;

  useEffect(() => {
    let alive = true;
    apiRequest({ url: API_ENDPOINTS.SETTINGS.EMPLOYEE_OPTIONS, method: "GET" })
      .then((r) => { if (alive) setEmpOptions(r?.data || []); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  // HR login (mail ID + password). Sent only when it was changed here.
  const savedHr = data?.hrLogin;
  const [hrLogin, setHrLogin] = useState(() => hrValue(savedHr));
  const [hrTouched, setHrTouched] = useState(false);

  // Delete flags — sent on save when the user removes an existing file
  const [removeSignature, setRemoveSignature] = useState(false);
  const [removePhoto, setRemovePhoto] = useState(false);

  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      username: "",
      role: "",
      employeeCode: "",
      email: "",
      mobile: "",
      whatsapp: "",
      password: "",
      status: "",
      dateOfBirth: "",
      gender: "",
    },
  });

  const {
    register,
    handleSubmit,
    control,
    setValue,
    reset,
    formState: { errors, isSubmitting },
    getValues,
  } = form;

  //  LOAD EDIT DATA
  useEffect(() => {
    const apiCall = () => {
      if (data) {
        reset({
          username: data.username || "",
          role: data.role || "",
          employeeCode: data.employeeCode || "",
          email: data.email || "",
          mobile: data.mobile || "",
          whatsapp: data.whatsapp || "",
          password: "", // never prefill password
          status: String(data.status ? "true" : "false"), // boolean → string
          dateOfBirth: data.dateOfBirth || "",
          gender: data.gender || "",
        });

        // signature preview (use URL)
        setPreviewSignature(userFileUrl(data.id, "signature", data.signatureUrl));
        setPreviewPhoto(userFileUrl(data.id, "profile", data.profilePictureUrl));
      }
    };
    apiCall();
  }, []);

  //  FILE HANDLER

  const handleFileChange = (file) => {
    if (!file) {
      setSignatureName("");
      return;
    }

    const allowedTypes = ["image/png", "image/jpeg", "image/jpg"];

    if (!allowedTypes.includes(file.type)) {
      setSignatureError("Only PNG/JPG allowed");
      return;
    }

    if (file.size > MAX_SIZE) {
      setSignatureError("File ≤ 5MB");
      return;
    }

    setSignatureError("");
    setSignatureName(file.name);
    setPreviewSignature(URL.createObjectURL(file));
    setRemoveSignature(false);
  };

  const handleRemoveSignature = () => {
    if (signatureRef.current) signatureRef.current.value = "";
    setSignatureName("");
    setSignatureError("");
    setPreviewSignature("");
    setRemoveSignature(true);
  };

  //  PROFILE PHOTO HANDLER
  const handlePhotoChange = (file) => {
    if (!file) {
      setPhotoName("");
      return;
    }
    const allowed = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
    if (!allowed.includes(file.type)) {
      setPhotoError("Only PNG/JPG/WEBP allowed");
      if (photoRef.current) photoRef.current.value = "";
      setPhotoName("");
      return;
    }
    if (file.size > MAX_SIZE) {
      setPhotoError("File ≤ 5MB");
      if (photoRef.current) photoRef.current.value = "";
      setPhotoName("");
      return;
    }
    setPhotoError("");
    setPhotoName(file.name);
    setPreviewPhoto(URL.createObjectURL(file));
    setRemovePhoto(false);
  };

  const handleRemovePhoto = () => {
    if (photoRef.current) photoRef.current.value = "";
    setPhotoName("");
    setPhotoError("");
    setPreviewPhoto("");
    setRemovePhoto(true);
  };

  //  SUBMIT
  const onSubmit = async () => {
    let toastId;

    try {
      const values = getValues();
      if (mode === "create" && !values.password) {
        toast.error("Password is required");
        return;
      }
      if (empLink === "existing" && !empId) {
        toast.error("Pick the employee from the employee directory");
        return;
      }
      const wrongHr = hrTouched && hrLoginError(hrLogin, savedHr?.ready);
      if (wrongHr) {
        toast.error(wrongHr);
        return;
      }
      toastId = toast.loading("Saving...");
      values.status = values.status === "true";
      const formData = new FormData();

      Object.entries(values).forEach(([k, v]) => {
        //skip empty password in edit mode
        if (k === "password" && mode === "edit" && !v) return;
        formData.append(k, v);
      });

      if (empLink !== "keep") {
        formData.append("employeeLink", empLink);
        if (empLink === "existing") formData.append("employeeId", empId);
      }

      if (hrTouched) {
        formData.append("hrLogin", hrLogin.hr);
        formData.append("hrPayroll", hrLogin.payroll);
        formData.append("hrEmail", hrLogin.email.trim());
        formData.append("hrPassword", hrLogin.password);
      }

      const file = signatureRef.current?.files?.[0];
      if (file) formData.append("signature", file);

      const photo = photoRef.current?.files?.[0];
      if (photo) formData.append("profilePicture", photo);

      if (mode === "edit") {
        if (!file && removeSignature) formData.append("removeSignature", "true");
        if (!photo && removePhoto) formData.append("removeProfilePicture", "true");
      }

      let res = await apiRequest({
        url:
          mode === "create"
            ? API_ENDPOINTS.SETTINGS.CREATE_USER
            : `${API_ENDPOINTS.SETTINGS.GET_USER_BY_ID}/${data.id}`,
        method: mode === "create" ? "POST" : "PUT",
        data: formData,
      });

      toast.success("Saved successfully", { id: toastId });

      setIsEditing(false);
      setPreviewSignature(userFileUrl(res.data[0].id, "signature", res.data[0].signatureUrl));
      setPreviewPhoto(userFileUrl(res.data[0].id, "profile", res.data[0].profilePictureUrl));
      setPhotoName("");
      setRemoveSignature(false);
      setRemovePhoto(false);
      setEmpLink(mode === "create" ? "new" : "keep");
      setEmpId("");
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("erp:profile-updated"));
      }
      if (mode == "create" || mode == "edit") {
        setTimeout(() => {
          router.push("/settings/user-id-password/");
        }, 400);
      }
    } catch (err) {
      toast.error(err.message || "Failed", { id: toastId });
    }
  };

  // ---------------- CANCEL ----------------
  const handleEdit = () => {
    if (isEditing && mode === "edit") {
      reset({
        username: data.username || "",
        role: data.role || "",
        employeeCode: data.employeeCode || "",
        email: data.email || "",
        mobile: data.mobile || "",
        whatsapp: data.whatsapp || "",
        password: "", // never prefill password
        status: String(data.status ? "true" : "false"), // boolean → string
        dateOfBirth: data.dateOfBirth || "",
        gender: data.gender || "",
      });

      // signature preview (use URL)
      setPreviewSignature(userFileUrl(data.id, "signature", data.signatureUrl));
      setSignatureName("");
      setSignatureError("");
      if (signatureRef.current) {
        signatureRef.current.value = "";
      }
      setPhotoName("");
      setPhotoError("");
      setPreviewPhoto(userFileUrl(data.id, "profile", data.profilePictureUrl));
      if (photoRef.current) {
        photoRef.current.value = "";
      }
      setRemoveSignature(false);
      setRemovePhoto(false);
      setEmpLink("keep");
      setEmpId("");
      setHrLogin(hrValue(savedHr));
      setHrTouched(false);
    }
    setIsEditing((prev) => !prev);
  };

  // STYLE
  const errorText = "text-red-500 text-[10px] h-[14px] mt-[2px]";

  return (
    <FormWithDocuments
      documents={
      <div className="erp-panel space-y-2">
      <span className="erp-panel-title">Documents</span>
      <div>
        <div className="flex items-center gap-2">
          <div className="w-[104px] shrink-0 min-h-[30px] py-1 text-[13px] text-[#1c3a5e] flex items-center">
            Signature
          </div>

          <button
            onClick={() => signatureRef.current.click()}
            disabled={!isEditing || isSubmitting}
            className="h-[28px] px-3 border border-[#93b5cc] bg-[#dce9f3] text-[#1c3a5e] text-[12px] font-medium rounded-[2px] hover:bg-[#c6daea] cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
          >
            @
          </button>

          {signatureName && (
            <span className="text-[10px]">{signatureName}</span>
          )}

          {previewSignature && (
            <button
              type="button"
              title="Remove signature"
              onClick={handleRemoveSignature}
              disabled={!isEditing || isSubmitting}
              className="p-1 rounded-sm border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <X size={14} />
            </button>
          )}

          <input
            ref={signatureRef}
            type="file"
            hidden
            accept="image/png, image/jpeg, image/jpg"
            onChange={(e) => handleFileChange(e.target.files?.[0])}
          />
        </div>

        <p className={errorText}>{signatureError}</p>

        {/* PREVIEW */}
        {previewSignature && (
          <div className="mt-4">
            <AuthImage
              src={previewSignature}
              alt="Signature"
              className="h-[120px]"
              fallback={<p className="text-[11px] text-red-500">Signature uploaded but could not be loaded</p>}
            />
          </div>
        )}
      </div>

      {/* PROFILE PHOTO (upload only) */}
      <div>
        <div className="flex items-center gap-2">
          <div className="w-[104px] shrink-0 min-h-[30px] py-1 text-[13px] text-[#1c3a5e] flex items-center">
            Profile Photo
          </div>

          <button
            type="button"
            onClick={() => photoRef.current.click()}
            disabled={!isEditing || isSubmitting}
            className="h-[28px] px-3 border border-[#93b5cc] bg-[#dce9f3] text-[#1c3a5e] text-[12px] font-medium rounded-[2px] hover:bg-[#c6daea] cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
          >
            @
          </button>

          {photoName && (
            <span className="text-[10px]">{photoName}</span>
          )}

          {previewPhoto && (
            <button
              type="button"
              title="Remove profile photo"
              onClick={handleRemovePhoto}
              disabled={!isEditing || isSubmitting}
              className="p-1 rounded-sm border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <X size={14} />
            </button>
          )}

          <input
            ref={photoRef}
            type="file"
            hidden
            accept="image/png, image/jpeg, image/jpg, image/webp"
            onChange={(e) => handlePhotoChange(e.target.files?.[0])}
          />
        </div>

        <p className={errorText}>{photoError}</p>

        {/* PREVIEW */}
        {previewPhoto && (
          <div className="mt-2">
            <AuthImage
              src={previewPhoto}
              alt="Profile photo"
              className="h-[120px] w-[120px] object-cover rounded-full border border-[#cfcfcf]"
              fallback={<p className="text-[11px] text-red-500">Photo uploaded but could not be loaded</p>}
            />
          </div>
        )}
      </div>

      </div>
      }
      actions={<>
        <SaveButton
          onClick={() => handleSubmit(onSubmit)()}
          loading={isSubmitting}
          disabled={!isEditing || isSubmitting}
        />

        {mode === "edit" && (
          <EditButton onClick={handleEdit} disabled={isSubmitting}>
            {isEditing ? "Cancel" : "Edit"}
          </EditButton>
        )}
      </>}
      footer={
      <div className="text-[12px] text-gray-600">
        <p>(User Name | EC)</p>
        <div className="border-t w-[200px] my-0.5" />
        <p>(Authorised Signatory)</p>
      </div>
      }
    >
      {/* LOGIN (PM-style panel) */}
      <div className="erp-panel space-y-1">
      <span className="erp-panel-title">Login</span>
      {/* USERNAME + ROLE */}
      <div className="md:flex md:items-center">
        <div className={labelClass}>User Name</div>

        <Input
          {...register("username")}
          disabled={!isEditing || isSubmitting}
          className={`${getInputClass(errors.username, !isEditing || isSubmitting)} flex-1 min-w-0`}
        />

        <select
          {...register("role")}
          disabled={!isEditing || isSubmitting}
          className={`
                ${getInputClass(errors.role, !isEditing || isSubmitting)}
                ml-2 w-[160px] shrink-0
                h-7.5
                px-2
                text-sm
                border border-[#8f8f8f]
                bg-white
                rounded-sm
                outline-none
                focus:ring-1 focus:ring-blue-400
                cursor-pointer
                0 disabled:cursor-not-allowed
          `}
        >
          <option value="">Select Type</option>
          <option value={ROLE.USER}>General User</option>
          <option value={ROLE.SUPER_ADMIN}>Super Admin</option>
          <option value={ROLE.ADMIN}>Admin</option>
          <option value={ROLE.ADMIN2}>{roleMap.admin2}</option>
          <option value={ROLE.GUEST}>Guest</option>
        </select>
      </div>
      {/* <p className={errorText}>{errors.username?.message}</p> */}

      {/* OTHER FIELDS */}
      {[
        ["Employee Code", "employeeCode"],
        ["Email", "email"],
        ["Mobile Number", "mobile"],
        ["WhatsApp Number", "whatsapp"],
        ["Password", "password"],
      ].map(([label, key]) => {
        const finalLabel =
          key === "password"
            ? mode === "edit"
              ? "Password"
              : "Password"
            : label;

        return (
          <div
            key={key}
            className=""
          >
            <div className="md:flex md:items-center">
              <div className={labelClass}>{finalLabel}</div>

              {(() => {
                // Employee code is locked once saved (backend rejects changes too).
                const locked = key === "employeeCode" && ((mode === "edit" && !!data?.employeeCode) || (mode === "create" && empLink === "existing" && !!empId));
                const off = !isEditing || isSubmitting || locked;
                return (
                  <Input
                    {...register(key)}
                    readOnly={locked}
                    disabled={!isEditing || isSubmitting}
                    title={locked ? "Employee code cannot be changed once saved" : undefined}
                    className={`${getInputClass(errors[key], off)} flex-1 min-w-0`}
                  />
                );
              })()}
            </div>

            {/* <p className={errorText}>{errors[key]?.message}</p> */}
          </div>
        );
      })}
      {/* STATUS FIELD */}
      <div>
        <div className="md:flex md:items-center">
          <div className={labelClass}>Status</div>

          <select
            {...register("status")}
            disabled={!isEditing || isSubmitting}
            className={`${getInputClass(errors.status, !isEditing || isSubmitting)} flex-1 min-w-0 focus:ring-1 focus:ring-blue-400
                cursor-pointer
                 disabled:cursor-not-allowed`}
          >
            <option value="true">Active</option>
            <option value="false">Suspended</option>
          </select>
        </div>

        {/* <p className={errorText}>{errors.status?.message}</p> */}
      </div>

      {/* DATE OF BIRTH + GENDER (kept on the employee record when there is one) */}
      <div className="md:flex md:items-center">
        <div className={labelClass}>Date of Birth</div>
        <DateField
          {...register("dateOfBirth")}
          min={OLDEST_DOB}
          max={todayISO()}
          showToday={false}
          data-no-year-autofill
          aria-label="Date of birth"
          disabled={!isEditing || isSubmitting}
          className={`${getInputClass(errors.dateOfBirth, !isEditing || isSubmitting)} flex-1 min-w-0`}
        />
      </div>
      <div className="md:flex md:items-center">
        <div className={labelClass}>Gender</div>
        <Controller
          name="gender"
          control={control}
          render={({ field }) => (
            <SearchableSelect
              options={GENDERS}
              value={field.value}
              onChange={(v) => field.onChange(v || "")}
              placeholder="Select gender"
              clearLabel="Not given"
              aria-label="Gender"
              disabled={!isEditing || isSubmitting}
              className="flex-1 min-w-0"
              buttonClassName={getInputClass(errors.gender, !isEditing || isSubmitting)}
            />
          )}
        />
      </div>

      </div>

      {/* HR LOGIN: a second login of the same person */}
      <div className="erp-panel">
        <span className="erp-panel-title">HR Login</span>
        <HrLoginFields value={hrLogin} hasPassword={savedHr?.ready} disabled={!isEditing || isSubmitting}
          onChange={(v) => { setHrLogin(v); setHrTouched(true); }} />
      </div>

      {/* EMPLOYEE RECORD (link with HR > Employee Management) */}
      <div className="erp-panel">
        <div className="md:flex md:items-start">
          <div className={labelClass}>Employee Record</div>
          <div className="flex-1 border border-[#8f8f8f] rounded-sm bg-white px-2 py-1.5 -ml-px text-[13px] space-y-1">
            {mode === "edit" && (
              <div className="pb-1 border-b border-[#e3e3e3]">
                {linkedEmp ? (
                  <span>Linked to <b>{linkedEmp.empCode}</b> {linkedEmp.name}
                    {linkedEmp.department ? ` · ${linkedEmp.department}` : ""}
                    {linkedEmp.status && linkedEmp.status !== "Active" ? ` (${linkedEmp.status})` : ""}</span>
                ) : data?.employeeOptOut
                  ? <span className="text-gray-600">No employee record (this login is used without one)</span>
                  : <span className="text-[#9c2b27]">Not linked to an employee</span>}
              </div>
            )}
            {[
              mode === "edit" && ["keep", "Leave as it is"],
              !(mode === "edit" && linkedEmp) && ["new", "Create a new employee from this login (same name, code, e-mail, mobile)"],
              ["existing", mode === "edit" && linkedEmp ? "Link to a different employee from the employee directory" : "Pick from the employee directory (employees who have no login yet)"],
              ["none", mode === "edit" && linkedEmp ? "Remove the link (both the login and the employee stay)" : "No employee record (outside staff, test or system login)"],
            ].filter(Boolean).map(([v, label]) => (
              <label key={v} className={`flex items-start gap-2 ${isEditing ? "cursor-pointer" : "opacity-70"}`}>
                <input type="radio" className="mt-[3px]" name="employeeLink" value={v} checked={empLink === v}
                  disabled={!isEditing || isSubmitting} onChange={() => { setEmpLink(v); setEmpId(""); }} />
                <span>{label}</span>
              </label>
            ))}
            {empLink === "existing" && (
              <div className="pl-5 pt-1">
                <select
                  value={empId}
                  disabled={!isEditing || isSubmitting}
                  onChange={(e) => {
                    const id = e.target.value;
                    setEmpId(id);
                    const emp = empOptions.find((o) => String(o.id) === id);
                    // both are kept on the employee record: show what HR already has
                    setValue("dateOfBirth", emp?.date_of_birth || "", { shouldValidate: true });
                    setValue("gender", emp?.gender || "");
                    if (emp && mode === "create") {
                      setValue("employeeCode", emp.emp_code, { shouldValidate: true });
                      if (!getValues("username")) setValue("username", emp.full_name, { shouldValidate: true });
                      if (!getValues("email") && (emp.work_email || emp.personal_email)) setValue("email", emp.work_email || emp.personal_email, { shouldValidate: true });
                      if (!getValues("mobile") && emp.mobile) setValue("mobile", emp.mobile, { shouldValidate: true });
                      if (!getValues("whatsapp") && emp.mobile) setValue("whatsapp", emp.mobile, { shouldValidate: true });
                    }
                  }}
                  className="h-[28px] w-full border border-[#8f8f8f] rounded-sm px-1 bg-white text-[13px]"
                >
                  <option value="">Select employee ({empOptions.length} without a login)</option>
                  {empOptions.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.emp_code} — {o.full_name}{o.designation ? `, ${o.designation}` : ""}{o.department ? ` (${o.department})` : ""}{o.employee_status && o.employee_status !== "Active" ? ` [${o.employee_status}]` : ""}
                    </option>
                  ))}
                </select>
                {mode === "create" && <p className="text-[11px] text-gray-600 mt-0.5">The login takes the employee&apos;s code; empty fields are filled from the employee.</p>}
              </div>
            )}
          </div>
        </div>
      </div>

    </FormWithDocuments>
  );
}
