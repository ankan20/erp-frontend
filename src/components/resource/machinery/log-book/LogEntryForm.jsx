"use client";

import DateField from "@/components/common/DateField";
import { useCallback, useEffect, useState } from "react";
import { useFormWithToast as useForm } from "@/hooks/useFormWithToast";
import { Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import SaveButton from "@/components/common/SaveButton";
import EditButton from "@/components/common/EditButton";
import SaveDraftButton from "@/components/common/SaveDraftButton";
import SearchableSelect from "@/components/common/SearchableSelect";
import { apiRequest } from "@/lib/apiClient";
import { getLocalStorage } from "@/lib/localStorage";
import { getInputClass, labelClass as baseLabelClass } from "@/lib/formStyles";

const labelClass = `${baseLabelClass} shrink-0 min-w-[180px] w-[180px]`;
import { useRouter, useSearchParams } from "next/navigation";
import { zodDate, zodTime } from "@/lib/dateUtils";
import { useCopySource, copyLoadedToast } from "@/lib/copyRecord";
import { LB, LE, LOG_PATHS, atText, entryPeriod, minutesText, orderError } from "@/lib/logSheet";
import LastEntryNote from "./LastEntryNote";

const schema = z.object({
  logBookId: z.string().min(1, "Required"),
  runningDate: zodDate(z, "Running Date", true),
  runningStartTime: zodTime(z, "Running Start Time", true),
  runningFinishTime: zodTime(z, "Running Finish Time", true),
  projectSubLocation: z.string().optional(),
  segmentLayer: z.string().optional(),
  workMonitoringBy: z.string().optional(),
  operatorName: z.string().optional(),
});

const defaultValues = {
  logBookId: "",
  runningDate: "",
  runningStartTime: "",
  runningFinishTime: "",
  projectSubLocation: "",
  segmentLayer: "",
  workMonitoringBy: "",
  operatorName: "",
};

const FieldError = ({ children }) =>
  children ? <div className="text-xs text-red-600 sm:pl-[188px]">{children}</div> : null;

const pad = (n) => String(n).padStart(2, "0");
const nowAt = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export default function LogEntryForm({ mode = "create", entryId, onAfterSubmit }) {
  // Copy: /new?copy=<id> pre-fills this create form from that record.
  const copyFromId = useCopySource();
  const isCopy = mode === "create" && !!copyFromId;

  const [loading, setLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(mode === "create");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [allowSubmit, setAllowSubmit] = useState(mode === "edit");
  const [initialData, setInitialData] = useState(null);
  const [logUid, setLogUid] = useState("");
  const [logBooks, setLogBooks] = useState([]);
  // Auto-populated from selected log book
  const [autoFields, setAutoFields] = useState({ partyName: "", machineryName: "", machineryRegNo: "" });
  const router = useRouter();
  // /new?logBook=<id>: opened from that log book
  const fromLogBook = useSearchParams().get("logBook");

  const projectInfo = getLocalStorage("projectInfo");
  const projectCode = projectInfo?.projectCode;

  const form = useForm({ resolver: zodResolver(schema), defaultValues, mode: "onChange" });
  const { control, reset, watch, setValue, getValues, handleSubmit, register, formState: { errors, isSubmitting } } = form;

  const disabled = mode === "view" || mode === "approver" || !isEditing || isSubmitted || isSubmitting;

  // The last entry of the selected log book: this entry can only start after it
  const [logBookId, runningDate, startTime, finishTime] =
    watch(["logBookId", "runningDate", "runningStartTime", "runningFinishTime"]);
  const showLast = (mode === "create" || mode === "edit") && !isSubmitted;
  const [last, setLast] = useState(null);       // answer for `last.logBookId`
  const [lastFailed, setLastFailed] = useState(false);
  const [lastTry, setLastTry] = useState(0);
  const reloadLast = useCallback(() => setLastTry((n) => n + 1), []);

  useEffect(() => {
    if (!showLast || !projectCode || !logBookId) return;
    let stale = false;
    setLastFailed(false);
    apiRequest({
      url: `${LB.LAST_ENTRY}/${logBookId}`,
      method: "GET",
      params: { projectCode, ...(entryId ? { entryId } : {}) },
    })
      .then((res) => !stale && setLast(res?.data || null))
      .catch(() => { if (!stale) { setLast(null); setLastFailed(true); } });
    return () => { stale = true; };
  }, [showLast, projectCode, logBookId, entryId, lastTry]);

  const lastOfBook = last && String(last.logBookId) === logBookId ? last : null;
  const period = entryPeriod(runningDate, startTime, finishTime);
  const orderIssue = disabled ? null : orderError(runningDate, startTime, finishTime, lastOfBook);
  const issueOf = (field) => (orderIssue?.field === field ? orderIssue.message : null);

  // Fetch log books for searchable select
  useEffect(() => {
    if (!projectCode) return;
    apiRequest({ url: `${LB.LIST}?projectCode=${projectCode}`, method: "GET" })
      .then((res) => {
        const books = res.data || [];
        setLogBooks(books);
        const book = mode === "create" && !isCopy && books.find((b) => String(b.id) === fromLogBook);
        if (book && !getValues("logBookId")) {
          setValue("logBookId", String(book.id));
          setAutoFields({
            partyName: book.partyName || "",
            machineryName: book.machineryName || "",
            machineryRegNo: book.machineryRegNo || "",
          });
        }
      })
      .catch(() => {});
  }, [projectCode, fromLogBook, isCopy, mode, getValues, setValue]);

  // Load entry details for edit/view
  useEffect(() => {
    const loadId = isCopy ? copyFromId : entryId;
    if ((mode === "create" && !isCopy) || !loadId) return;

    const fetch = async () => {
      try {
        setLoading(true);
        const res = await apiRequest({ url: `${LE.DETAILS}/${loadId}`, method: "GET" });
        const d = res.data;
        setLogUid(isCopy ? "" : d.logUid || "");
        setAutoFields({
          partyName: d.partyName || "",
          machineryName: d.machineryName || "",
          machineryRegNo: d.machineryRegNo || "",
        });

        const fd = {
          logBookId: String(d.logBookId || ""),
          // a copy is a new entry: its time comes after the last entry, never the old one's
          runningDate: isCopy ? "" : d.runningDate || "",
          runningStartTime: isCopy ? "" : d.runningStartTime || "",
          runningFinishTime: isCopy ? "" : d.runningFinishTime || "",
          projectSubLocation: d.projectSubLocation || "",
          segmentLayer: d.segmentLayer || "",
          workMonitoringBy: d.workMonitoringBy || "",
          operatorName: d.operatorName || "",
        };

        reset(fd);
        setInitialData(fd);
        if (isCopy) {
          copyLoadedToast(d.logUid);
          return;
        }

        const st = (d.workflowStatus || "").toLowerCase();
        if (mode === "edit" && !["draft", "reback"].includes(st)) {
          setIsSubmitted(true);
          setIsEditing(false);
          if (st === "approved") toast.info("Log Entry already Approved");
          else if (st === "rejected") toast.info("Log Entry already Rejected");
          else toast.info("Log Entry already Submitted");
        } else {
          setIsEditing(false);
          setAllowSubmit(true);
        }
      } catch (err) {
        toast.error(err.message || "Failed to load Log Entry");
      } finally {
        setLoading(false);
      }
    };

    fetch();
  }, [copyFromId, entryId, mode, reset]);

  const buildPayload = () => {
    const v = getValues();
    return {
      projectCode,
      logBookId: Number(v.logBookId),
      runningDate: v.runningDate,
      runningStartTime: v.runningStartTime,
      runningFinishTime: v.runningFinishTime,
      ...(v.projectSubLocation ? { projectSubLocation: v.projectSubLocation } : {}),
      ...(v.segmentLayer ? { segmentLayer: v.segmentLayer } : {}),
      ...(v.workMonitoringBy ? { workMonitoringBy: v.workMonitoringBy } : {}),
      ...(v.operatorName ? { operatorName: v.operatorName } : {}),
    };
  };

  const handleSaveDraft = async () => {
    if (orderIssue) {
      toast.error(orderIssue.message, { duration: 5000 });
      return;
    }
    let toastId;
    try {
      toastId = toast.loading(mode === "create" ? "Creating Log Entry..." : "Updating Log Entry...");
      const res = await apiRequest({
        url: mode === "create" ? LE.CREATE : `${LE.EDIT}/${entryId}`,
        method: mode === "create" ? "POST" : "PUT",
        data: buildPayload(),
      });
      if (res?.data?.logUid) setLogUid(res.data.logUid);
      setInitialData(getValues());
      setIsEditing(false);
      setAllowSubmit(true);
      toast.success("Draft saved successfully", { id: toastId });
      if (mode === "create" && res.data?.entryId) {
        setTimeout(() => router.push(LOG_PATHS.entry(res.data.entryId)), 400);
      }
    } catch (err) {
      toast.error(err.message || "Failed to save draft", { id: toastId });
      reloadLast(); // someone may have added an entry to this log book meanwhile
    }
  };

  const onSubmit = async () => {
    let toastId;
    try {
      toastId = toast.loading("Submitting Log Entry...");
      await apiRequest({ url: `${LE.SUBMIT}/${entryId}`, method: "POST" });
      toast.success("Log Entry submitted successfully", { id: toastId });
      setIsSubmitted(true);
      setIsEditing(false);
      setAllowSubmit(false);
      onAfterSubmit?.();
    } catch (err) {
      toast.error(err.message || "Failed to submit", { id: toastId });
    }
  };

  const handleEdit = () => {
    if (isEditing) {
      if (initialData) reset(initialData);
      setIsEditing(false);
      setAllowSubmit(true);
      return;
    }
    setIsEditing(true);
    setAllowSubmit(false);
  };

  if (loading) {
    return (
      <div className="h-[300px] flex items-center justify-center">
        <EdoxMark size={32} />
      </div>
    );
  }

  return (
    <>
      {/* sections in PM-style panels: two columns on wide screens, stacked below */}
      <div className="p-3 grid grid-cols-1 xl:grid-cols-2 gap-3 max-w-[1200px] items-start">
      <div className="erp-panel flex flex-col gap-0.5">

        {/* LOG UID — always auto */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
          <div className={`${labelClass} max-sm:!w-full`}>Log UID</div>
          <Input value={logUid || "[Auto]"} disabled className={getInputClass(false, true)} />
        </div>

        {/* ── MACHINERY DETAILS ── */}
        <span className="erp-panel-title pt-2">Machinery Details:</span>

        <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
          <div className={`${labelClass} max-sm:!w-full`}>Log Book No<span className="text-red-500">*</span></div>
          <Controller
            name="logBookId"
            control={control}
            render={({ field }) => (
              <SearchableSelect
                options={logBooks}
                value={field.value}
                onChange={(val, item) => {
                  field.onChange(String(val));
                  setAutoFields({
                    partyName: item.partyName || "",
                    machineryName: item.machineryName || "",
                    machineryRegNo: item.machineryRegNo || "",
                  });
                }}
                disabled={disabled}
                placeholder="Select from Log Book"
                labelKey="logBookNo"
                valueKey="id"
                searchKeys={["logBookNo", "partyName", "machineryName", "machineryRegNo"]}
              />
            )}
          />
          {errors.logBookId && <span className="text-xs text-red-500">Required</span>}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
          <div className={`${labelClass} max-sm:!w-full`}>Party Name</div>
          <Input value={autoFields.partyName} disabled placeholder="[Auto]" className={`flex-1 ${getInputClass(false, true)}`} />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
          <div className={`${labelClass} max-sm:!w-full`}>Machinery Name</div>
          <Input value={autoFields.machineryName} disabled placeholder="[Auto]" className={getInputClass(false, true)} />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
          <div className={`${labelClass} max-sm:!w-full`}>Machinery Reg. Number</div>
          <Input value={autoFields.machineryRegNo} disabled placeholder="[Auto]" className={getInputClass(false, true)} />
        </div>

        {/* ── RUNNING DETAILS ── */}
      </div>
      <div className="erp-panel flex flex-col gap-0.5">
        <span className="erp-panel-title">Running Details:</span>

        {showLast && (
          <LastEntryNote
            logBookId={logBookId}
            last={lastOfBook}
            loading={!lastOfBook && !lastFailed}
            failed={lastFailed}
            onRetry={reloadLast}
          />
        )}

        <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
          <div className={`${labelClass} max-sm:!w-full`}>Running Date<span className="text-red-500">*</span></div>
          <DateField
            {...register("runningDate")}
            min={disabled ? undefined : (lastOfBook?.slot ? lastOfBook.slot.notBefore : lastOfBook?.nextStartFrom)?.slice(0, 10)}
            disabled={disabled}
            className={`${getInputClass(!!errors.runningDate || !!issueOf("date"), disabled)} w-full sm:w-auto`}
          />
        </div>
        <FieldError>{issueOf("date")}</FieldError>

        <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
          <div className={`${labelClass} max-sm:!w-full`}>Running Start Time<span className="text-red-500">*</span></div>
          <Input type="time" {...register("runningStartTime")} disabled={disabled} className={getInputClass(!!errors.runningStartTime || !!issueOf("start"), disabled)} />
        </div>
        <FieldError>{issueOf("start")}</FieldError>

        <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
          <div className={`${labelClass} max-sm:!w-full`}>Running Finish Time<span className="text-red-500">*</span></div>
          <Input type="time" {...register("runningFinishTime")} disabled={disabled} className={getInputClass(!!errors.runningFinishTime || !!issueOf("finish"), disabled)} />
        </div>
        <FieldError>{issueOf("finish")}</FieldError>

        {period.minutes > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
            <div className={`${labelClass} max-sm:!w-full`}>Running Time</div>
            <div className="text-[13px] text-[#1c3a5e]">
              {minutesText(period.minutes)}
              {period.overnight && <span className="text-amber-700"> · past midnight, finishes {atText(period.finishAt)}</span>}
            </div>
          </div>
        )}
        {!disabled && period.finishAt > nowAt() && (
          <div className="text-xs text-amber-700 sm:pl-[188px]">
            This time is not over yet. Please check it: later entries cannot start before it.
          </div>
        )}

        {/* ── JOB LOCATION ── */}
      </div>
      <div className="erp-panel flex flex-col gap-0.5">
        <span className="erp-panel-title">Job Location:</span>

        <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
          <div className={`${labelClass} max-sm:!w-full`}>Project Sub-Location</div>
          <Input {...register("projectSubLocation")} disabled={disabled} placeholder="Select Sub Location" className={getInputClass(false, disabled)} />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
          <div className={`${labelClass} max-sm:!w-full`}>Segment /Layer</div>
          <Input {...register("segmentLayer")} disabled={disabled} placeholder="Select Sub Location" className={getInputClass(false, disabled)} />
        </div>

        {/* ── HANDLING RECORD ── */}
      </div>
      <div className="erp-panel flex flex-col gap-0.5">
        <span className="erp-panel-title">Handling Record:</span>

        <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
          <div className={`${labelClass} max-sm:!w-full`}>Work Monitoring By</div>
          <Input {...register("workMonitoringBy")} disabled={disabled} placeholder="Text" className={getInputClass(false, disabled)} />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
          <div className={`${labelClass} max-sm:!w-full`}>Operator Name</div>
          <Input {...register("operatorName")} disabled={disabled} placeholder="Text" className={getInputClass(false, disabled)} />
        </div>

      </div>
      </div>

      {mode !== "view" && mode !== "approver" && (
        <div className="flex justify-end gap-3 mt-5 px-4">
          {((mode === "create" && isEditing) || (mode === "edit" && isEditing && !isSubmitted)) && (
            <SaveDraftButton
              onClick={() => handleSubmit(handleSaveDraft)()}
              loading={isSubmitting}
              disabled={isSubmitting}
              requireConfirmation
            />
          )}
          <SaveButton
            onClick={() => handleSubmit(onSubmit)()}
            loading={isSubmitting}
            disabled={!allowSubmit || isEditing || isSubmitted || isSubmitting}
            requireConfirmation
            confirmationTitle="Submit Log Entry?"
            confirmationMessage="Once submitted, this Log Entry will go for approval."
          >
            Submit
          </SaveButton>
          {mode === "edit" && !isSubmitted && (
            <EditButton onClick={handleEdit} disabled={isSubmitting}>
              {isEditing ? "Cancel" : "Edit"}
            </EditButton>
          )}
        </div>
      )}
    </>
  );
}
