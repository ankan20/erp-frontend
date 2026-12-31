"use client";

// Add / edit / preview / deleted documents, and the page name.
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Download, Loader2, Undo2 } from "lucide-react";
import { call, dayTime, startDownload, ticket, uploadDoc } from "@/lib/documentRegister";
import { BTN_PLAIN, BTN_PRIMARY, BTN_SMALL, Field, INPUT, Window } from "./ui";

const EMPTY = { title: "", doc_no: "", category: "", issue_date: "", expiry_date: "", remarks: "" };
const clean = (f) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v || null]));

function Details({ form, setForm, categories, many }) {
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {!many && <Field label="Document Name" wide><input className={INPUT} maxLength={200} value={form.title} onChange={set("title")} /></Field>}
      {!many && <Field label="Document No."><input className={INPUT} maxLength={100} value={form.doc_no} onChange={set("doc_no")} /></Field>}
      <Field label="Category">
        <input className={INPUT} maxLength={100} list="document-register-categories" value={form.category} onChange={set("category")} />
        <datalist id="document-register-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
      </Field>
      <Field label="Issue Date"><input type="date" className={INPUT} value={form.issue_date} onChange={set("issue_date")} /></Field>
      <Field label="Expiry Date"><input type="date" className={INPUT} value={form.expiry_date} onChange={set("expiry_date")} /></Field>
      <Field label="Remarks (people with a public link also see this)" wide>
        <textarea rows={2} className={INPUT} maxLength={500} value={form.remarks} onChange={set("remarks")} />
      </Field>
    </div>
  );
}

export function AddDialog({ pageId, categories, onClose, onDone }) {
  const [files, setFiles] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [progress, setProgress] = useState(null);
  const many = files.length > 1;
  const busy = progress !== null;

  const submit = async (e) => {
    e.preventDefault();
    const failed = [];
    let why = "";
    for (let i = 0; i < files.length; i++) {
      setProgress({ i, part: 0 });
      try {
        await uploadDoc(pageId, files[i], clean(many ? { ...form, title: "", doc_no: "" } : form), (part) => setProgress({ i, part }));
      } catch (err) {
        failed.push(files[i]);
        why = err.message;
      }
    }
    setProgress(null);
    onDone();
    if (failed.length) {
      setFiles(failed);
      toast.error(`${failed.length} file${failed.length > 1 ? "s" : ""} not added: ${why}`);
    } else {
      toast.success(many ? `${files.length} documents added` : "Document added");
      onClose();
    }
  };

  return (
    <Window title="Add documents" onClose={busy ? undefined : onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="File (you can choose more than one)">
          <input type="file" multiple disabled={busy} className={INPUT} onChange={(e) => {
            const list = [...e.target.files];
            setFiles(list);
            if (list.length === 1) setForm((f) => ({ ...f, title: list[0].name.replace(/\.[^.]+$/, "") }));
          }} />
        </Field>
        {many && <p className="text-[12px] text-gray-500">{files.length} files. Each takes its file name as the document name, and the details below go to all of them. You can edit each one later.</p>}
        <Details form={form} setForm={setForm} categories={categories} many={many} />
        {busy && (
          <div>
            <div className="h-2 rounded bg-gray-200 overflow-hidden"><div className="h-full bg-[#4f86b9]" style={{ width: `${((progress.i + progress.part) / files.length) * 100}%` }} /></div>
            <p className="text-[12px] text-gray-500 mt-1">Uploading {progress.i + 1} of {files.length}: {files[progress.i].name}</p>
          </div>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className={BTN_PLAIN} disabled={busy} onClick={onClose}>Cancel</button>
          <button className={BTN_PRIMARY} disabled={busy || !files.length}>{busy ? "Uploading…" : "Add"}</button>
        </div>
      </form>
    </Window>
  );
}

// a small form window that saves once and closes
function SaveForm({ onSave, onClose, disabled, label = "Save", children }) {
  const [busy, setBusy] = useState(false);
  return (
    <form className="space-y-3" onSubmit={async (e) => {
      e.preventDefault();
      setBusy(true);
      try {
        await onSave();
        onClose();
      } catch (err) {
        toast.error(err.message);
        setBusy(false);
      }
    }}>
      {children}
      <div className="flex justify-end gap-2">
        <button type="button" className={BTN_PLAIN} onClick={onClose}>Cancel</button>
        <button className={BTN_PRIMARY} disabled={busy || disabled}>{label}</button>
      </div>
    </form>
  );
}

export function EditDialog({ pageId, doc, categories, onClose, onDone }) {
  const [form, setForm] = useState(() => Object.fromEntries(Object.keys(EMPTY).map((k) => [k, doc[k] || ""])));
  return (
    <Window title="Edit details" onClose={onClose}>
      <SaveForm onClose={onClose} disabled={!form.title.trim()}
        onSave={() => call(`/${pageId}/documents/${doc.id}`, "PATCH", clean(form)).then(() => { toast.success("Saved"); onDone(); })}>
        <Details form={form} setForm={setForm} categories={categories} />
      </SaveForm>
    </Window>
  );
}

export function PageNameDialog({ page, onClose, onSaved }) {
  const [name, setName] = useState(page?.name || "");
  const [description, setDescription] = useState(page?.description || "");
  return (
    <Window title={page ? "Rename page" : "New document page"} onClose={onClose} className="sm:max-w-md">
      <SaveForm onClose={onClose} disabled={!name.trim()} label={page ? "Save" : "Create"}
        onSave={() => call(page ? `/${page.id}` : "", page ? "PATCH" : "POST", { name, description }).then((d) => onSaved(d.register))}>
        <Field label="Page name (for example Company Documents)"><input autoFocus className={INPUT} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Note (optional, staff only)"><input className={INPUT} maxLength={300} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
      </SaveForm>
    </Window>
  );
}

export function PreviewDialog({ pageId, doc, onClose }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let live = true;
    ticket(pageId, "view", [doc.id]).then((u) => live && setUrl(u)).catch((e) => { toast.error(e.message); onClose(); });
    return () => { live = false; };
  }, [pageId, doc.id, onClose]);
  const kind = (doc.mime_type || "").split("/")[0];
  return (
    <Window title={doc.title} onClose={onClose} className="sm:max-w-5xl">
      <div className="h-[72vh] flex items-center justify-center bg-gray-100 rounded">
        {!url && <Loader2 className="animate-spin text-gray-500" />}
        {url && kind === "image" && <img src={url} alt={doc.title} className="max-h-full max-w-full object-contain" />}
        {url && kind === "video" && <video src={url} controls className="max-h-full max-w-full" />}
        {url && kind === "audio" && <audio src={url} controls />}
        {url && !["image", "video", "audio"].includes(kind) && <iframe src={url} title={doc.title} className="w-full h-full bg-white rounded" />}
      </div>
      <div className="flex justify-end">
        <button type="button" className={BTN_PLAIN} onClick={() => startDownload(pageId, "download", [doc.id]).catch((e) => toast.error(e.message))}><Download size={15} /> Download</button>
      </div>
    </Window>
  );
}

export function DeletedDialog({ pageId, onClose, onDone }) {
  const [data, setData] = useState(null);
  const load = useCallback(() => call(`/${pageId}/deleted`).then(setData).catch((e) => toast.error(e.message)), [pageId]);
  useEffect(() => { load(); }, [load]);
  return (
    <Window title="Deleted documents" onClose={onClose}>
      <p className="text-[12px] text-gray-500">Kept for {data?.days ?? 30} days, then deleted for ever. A restored document is not in any public link until you tick it again.</p>
      <ul className="max-h-80 overflow-auto divide-y divide-gray-200">
        {data?.documents.length === 0 && <li className="py-3 text-[13px] text-gray-500">Nothing here.</li>}
        {(data?.documents || []).map((d) => (
          <li key={d.id} className="flex items-center gap-3 py-2">
            <div className="flex-1 min-w-0">
              <div className="text-[13px] font-medium truncate">{d.title}</div>
              <div className="text-[12px] text-gray-500">Deleted by {d.deleted_by}, {dayTime(d.deleted_at)}</div>
            </div>
            <button type="button" className={BTN_SMALL} onClick={() => call(`/${pageId}/documents/${d.id}/restore`, "POST")
              .then(() => { toast.success("Restored"); load(); onDone(); }).catch((e) => toast.error(e.message))}><Undo2 size={13} /> Restore</button>
          </li>
        ))}
      </ul>
    </Window>
  );
}
