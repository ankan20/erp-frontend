"use client";

// One page of the Document Register: the table of documents.
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Download, Eye, Link2, Loader2, Pencil, Plus, Trash2, Undo2, Users } from "lucide-react";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { call, canShow, day, dayTime, expiryState, matches, refreshRegisterStatus, size, startDownload } from "@/lib/documentRegister";
import { AddDialog, DeletedDialog, EditDialog, PageNameDialog, PreviewDialog } from "./DocumentDialogs";
import { AccessDialog, LinksDialog } from "./ShareDialogs";
import { BTN_PLAIN, BTN_PRIMARY, BTN_SMALL, INPUT, TD, TH, TickAll, toggle } from "./ui";

const HEADS = ["Sl. No.", "Document Name", "Document No.", "Category", "Issue Date", "Expiry Date", "Remarks", "File Size", "Added By", "Added On", "Action"];

export default function RegisterPage({ pageId }) {
  const router = useRouter();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [tickedRaw, setTicked] = useState(new Set());
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(null); // { what, doc }
  const [confirm, setConfirm] = useState(null);

  const load = useCallback(() => call(`/${pageId}`).then((d) => { setData(d); setError(""); }).catch((e) => setError(e.message)), [pageId]);
  useEffect(() => { load(); }, [load]);

  const all = useMemo(() => data?.documents || [], [data]);
  const ticked = useMemo(() => new Set(all.filter((d) => tickedRaw.has(d.id)).map((d) => d.id)), [all, tickedRaw]);
  const categories = useMemo(() => [...new Set(all.map((d) => d.category).filter(Boolean))].sort(), [all]);
  const close = useCallback(() => setOpen(null), []);
  const show = (what, doc) => setOpen({ what, doc });
  const get = (kind, ids) => startDownload(pageId, kind, ids).catch((e) => toast.error(e.message));

  if (error) return <div className="p-4 text-sm text-red-600">{error}</div>;
  if (!data) return <div className="flex items-center gap-2 p-4 text-sm text-gray-500"><Loader2 className="animate-spin" size={16} /> Loading…</div>;

  const page = data.register;
  const docs = all.filter((d) => matches(d, q));
  const what = open?.what;
  return (
    <div className="p-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-[15px] font-semibold">{page.name}</h1>
        {page.can_manage && <button type="button" className={BTN_SMALL} aria-label="Rename page" onClick={() => show("name")}><Pencil size={13} /></button>}
        <div className="flex-1" />
        {page.can_manage && <button type="button" className={BTN_PLAIN} onClick={() => show("access")}><Users size={15} /> Access</button>}
        {page.can_manage && <button type="button" className={BTN_PLAIN} onClick={() => show("links")}><Link2 size={15} /> Public links</button>}
        {page.can_manage && <button type="button" className={BTN_PLAIN} onClick={() => show("deleted")}><Undo2 size={15} /> Deleted</button>}
        {page.can_add && <button type="button" className={BTN_PRIMARY} onClick={() => show("add")}><Plus size={15} /> Add documents</button>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input className={`${INPUT} sm:w-64`} placeholder="Search in this page" aria-label="Search in this page" value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="flex-1 text-[12px] text-gray-500">{docs.length === all.length ? `${all.length} document${all.length === 1 ? "" : "s"}` : `${docs.length} of ${all.length}`}</span>
        {page.can_manage && ticked.size > 0 && <button type="button" className={BTN_PLAIN} onClick={() => show("newlink")}><Link2 size={15} /> Share ticked</button>}
        <button type="button" className={BTN_PRIMARY} disabled={!ticked.size} onClick={() => get("zip", [...ticked])}><Download size={15} /> Download ticked (ZIP){ticked.size > 0 && ` · ${ticked.size}`}</button>
        <button type="button" className={BTN_PLAIN} disabled={!all.length} onClick={() => get("zip", null)}><Download size={15} /> Download all (ZIP)</button>
      </div>

      <div className="overflow-x-auto bg-white">
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr>
              <th className={`${TH} text-center w-9`}><TickAll docs={docs} ticked={ticked} setTicked={setTicked} /></th>
              {HEADS.map((h) => <th key={h} className={`${TH} ${h === "Action" ? "sticky right-0 shadow-[-1px_0_0_#c4d1df]" : ""}`}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {docs.map((d, i) => {
              const exp = expiryState(d);
              const shown = canShow(d);
              return (
                <tr key={d.id} className={ticked.has(d.id) ? "bg-blue-50" : "hover:bg-gray-50"}>
                  <td className={`${TD} text-center`}><input type="checkbox" className="h-4 w-4 cursor-pointer" aria-label={`Tick ${d.title}`} checked={ticked.has(d.id)} onChange={() => setTicked(toggle(ticked, d.id))} /></td>
                  <td className={`${TD} text-center`}>{i + 1}</td>
                  <td className={`${TD} min-w-52`}><div className="font-medium break-words">{d.title}</div><div className="text-[11px] text-gray-500 break-all">{d.file_name}</div></td>
                  <td className={TD}>{d.doc_no}</td>
                  <td className={TD}>{d.category}</td>
                  <td className={`${TD} whitespace-nowrap`}>{day(d.issue_date)}</td>
                  <td className={`${TD} whitespace-nowrap`}>{day(d.expiry_date)}{exp && <div className={`text-[11px] font-semibold ${exp.className}`}>{exp.label}</div>}</td>
                  <td className={`${TD} min-w-32 break-words whitespace-pre-wrap`}>{d.remarks}</td>
                  <td className={`${TD} whitespace-nowrap text-right`}>{size(d.size)}</td>
                  <td className={TD}>{d.added_by}</td>
                  <td className={`${TD} whitespace-nowrap`}>{dayTime(d.added_at)}</td>
                  <td className={`${TD} sticky right-0 shadow-[-1px_0_0_#d5dde6] ${ticked.has(d.id) ? "bg-blue-50" : "bg-white"}`}>
                    <div className="flex gap-1">
                      <button type="button" className={BTN_SMALL} disabled={!shown} aria-label={`Preview ${d.title}`} title={shown ? "Preview" : "This file type can only be downloaded"} onClick={() => show("preview", d)}><Eye size={13} /> <span className="hidden md:inline">Preview</span></button>
                      <button type="button" className={BTN_SMALL} aria-label={`Download ${d.title}`} onClick={() => get("download", [d.id])}><Download size={13} /> <span className="hidden md:inline">Download</span></button>
                      {page.can_add && <button type="button" className={BTN_SMALL} aria-label={`Edit ${d.title}`} title="Edit details" onClick={() => show("edit", d)}><Pencil size={13} /></button>}
                      {page.can_manage && <button type="button" className={`${BTN_SMALL} text-red-600`} aria-label={`Delete ${d.title}`} title="Delete" onClick={() => setConfirm({
                        title: "Delete document?", description: `"${d.title}" will go from this page and from every public link. You can restore it within 30 days.`,
                        confirmLabel: "Delete", variant: "destructive",
                        onConfirm: () => call(`/${pageId}/documents/${d.id}`, "DELETE").then(() => { toast.success("Deleted"); load(); }).catch((e) => toast.error(e.message)),
                      })}><Trash2 size={13} /></button>}
                    </div>
                  </td>
                </tr>
              );
            })}
            {docs.length === 0 && (
              <tr><td colSpan={HEADS.length + 1} className={`${TD} py-6 text-center text-gray-500`}>
                {all.length ? "Nothing matches your search." : "No documents yet."}
                {!all.length && page.can_remove && <button type="button" className="ml-3 text-red-600 hover:underline cursor-pointer" onClick={() => setConfirm({
                  title: "Delete page?", description: `"${page.name}", its links and its access list will be deleted for ever.`, confirmLabel: "Delete", variant: "destructive",
                  onConfirm: () => call(`/${pageId}`, "DELETE").then(() => { refreshRegisterStatus(); router.push("/document-register"); }).catch((e) => toast.error(e.message)),
                })}>Delete this page</button>}
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      {what === "preview" && <PreviewDialog pageId={pageId} doc={open.doc} onClose={close} />}
      {what === "add" && <AddDialog pageId={pageId} categories={categories} onClose={close} onDone={load} />}
      {what === "edit" && <EditDialog pageId={pageId} doc={open.doc} categories={categories} onClose={close} onDone={load} />}
      {what === "name" && <PageNameDialog page={page} onClose={close} onSaved={load} />}
      {what === "access" && <AccessDialog pageId={pageId} onClose={close} />}
      {(what === "links" || what === "newlink") && <LinksDialog pageId={pageId} docs={all} ticked={ticked} startNew={what === "newlink"} onClose={close} confirm={setConfirm} />}
      {what === "deleted" && <DeletedDialog pageId={pageId} onClose={close} onDone={load} />}
      <ConfirmDialog state={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
}
