"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { Highlight } from "@/components/common/SearchCombobox";
import SaveButton from "@/components/common/SaveButton";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { ALL_KEYS, EDIT, NONE, RIGHTS_ROWS, VIEW, levelOf, pageTitle, sameRights, withLevel } from "@/lib/designationRights";
import { FOUND, matchesAll, searchWords } from "./search";

const rightsUrl = (project, n) =>
  `${API_ENDPOINTS.SETTINGS.DESIGNATION_RIGHTS}/${encodeURIComponent(project.projectCode)}/${n.teamId}/${n.designationId}`;
const loadRights = async (project, node) => {
  const r = await apiRequest({ url: rightsUrl(project, node) });
  return new Set(r.data.granted);
};

const GRID = "grid grid-cols-[minmax(0,1fr)_70px_90px]";
const HEADING = ["bg-[#c8e3ef] font-bold", "bg-[#d7ebcd] font-semibold", "bg-[#f5f0d9] font-semibold"];

function SelectAll({ on, onClick, disabled, name }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={`${on ? "Deselect" : "Select"} all in ${name}`}
      className={`shrink-0 px-2 py-0.5 text-[10px] font-semibold border rounded-sm transition disabled:opacity-50 ${
        on ? "bg-red-100 border-red-400 text-red-700 hover:bg-red-200" : "bg-white border-[#5b6b8c] text-[#5b6b8c] hover:bg-blue-50"
      }`}
    >
      {on ? "Deselect All" : "Select All"}
    </button>
  );
}

/** Module Permission Mapping of one designation. Mount it only while open. */
export default function RightsDialog({ node, project, onClose, onSaved }) {
  const [saved, setSaved] = useState(null);     // rights in the database; null = loading
  const [granted, setGranted] = useState(null); // rights as edited
  const [failed, setFailed] = useState(false);
  const [everywhere, setEverywhere] = useState(false); // save for all projects, also new ones
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [onlyGranted, setOnlyGranted] = useState(false);
  const [confirm, setConfirm] = useState(null);

  useEffect(() => {
    let live = true;
    loadRights(project, node)
      .then((g) => { if (live) { setSaved(g); setGranted(g); } })
      .catch((err) => { if (live) { setFailed(true); toast.error(err.message || "Could not load the rights"); } });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mounted anew for every designation
  }, [node.id]);

  const team = project.teams.find((t) => t.id === node.teamId)?.name;
  const dirty = !!granted && !sameRights(saved, granted);
  const words = useMemo(() => searchWords(query), [query]);
  const filtering = words.length > 0 || onlyGranted;

  // pages that match, with the headings above them; a matching heading shows all its pages
  const rows = useMemo(() => {
    if (!granted || !filtering) return RIGHTS_ROWS;
    const names = new Map(RIGHTS_ROWS.map((r) => [r.serial, r.title]));
    const pages = RIGHTS_ROWS.filter((r) => r.isPage
      && (!onlyGranted || levelOf(granted, r.keys[0]) > NONE)
      && matchesAll([...r.trail.map((s) => names.get(s)), r.title].join(" "), words));
    const show = new Set(pages.flatMap((r) => [r.serial, ...r.trail]));
    return RIGHTS_ROWS.filter((r) => show.has(r.serial));
  }, [granted, filtering, onlyGranted, words]);

  const isAll = (keys) => keys.every((k) => levelOf(granted, k) === EDIT);
  const set = (keys, level) => setGranted((g) => withLevel(g, keys, level));
  const count = granted ? ALL_KEYS.filter((k) => levelOf(granted, k) > NONE).length : 0;

  const close = () => {
    if (busy) return;
    if (!dirty) { onClose(); return; }
    setConfirm({
      title: "Discard unsaved rights?",
      description: `The changes to ${node.name} have not been saved.`,
      confirmLabel: "Discard",
      variant: "destructive",
      onConfirm: onClose,
    });
  };

  const copyFrom = async (id) => {
    if (!id) return;
    setBusy(true);
    try {
      setGranted(await loadRights(project, project.nodes.find((n) => n.id === id)));
      toast.success("Rights copied. Save to apply them.");
    } catch (err) {
      toast.error(err.message || "Could not copy the rights");
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    setBusy(true);
    try {
      const r = await apiRequest({ url: rightsUrl(project, node), method: "PUT", data: { permissions: [...granted], ...(everywhere ? { allProjects: true } : {}) } });
      const skipped = r.data?.skippedPages || [];
      if (skipped.length) {
        toast.warning(`Saved, except ${skipped.map(pageTitle).join(", ")}: not set up on the server yet.`, { duration: 8000 });
      } else {
        toast.success(`Rights of ${node.name} saved${everywhere ? ` in all ${r.data.projects} projects` : ""}`);
      }
      onSaved();
    } catch (err) {
      toast.error(err.message || "Could not save the rights");
      setBusy(false);
    }
  };

  return (
    <>
      <Dialog open onOpenChange={(v) => !v && close()}>
        <DialogContent
          showCloseButton={false}
          className="!w-[95vw] !max-w-[900px] !p-0 !gap-0 !overflow-hidden !rounded-sm !border !border-[#cfcfcf] bg-[#efefef]"
        >
          <DialogHeader className="flex flex-row items-center gap-2 border-b border-[#cfcfcf] bg-white px-3 py-2 space-y-0">
            <DialogTitle className="flex-1 min-w-0 truncate text-[14px] font-bold text-black">
              Module Permission Mapping: {node.name} ({team})
            </DialogTitle>
            {granted && !filtering && <SelectAll name="every module" on={isAll(ALL_KEYS)} disabled={busy} onClick={() => set(ALL_KEYS, isAll(ALL_KEYS) ? NONE : EDIT)} />}
            <button type="button" onClick={close} aria-label="Close" className="rounded-sm border border-[#cfcfcf] p-1 hover:bg-gray-100">
              <X className="h-4 w-4" />
            </button>
          </DialogHeader>

          <div className="flex flex-wrap items-center gap-3 px-3 pt-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={13} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Find a module or page"
                aria-label="Find a module or page"
                className="w-full h-[30px] pl-7 pr-2 text-[13px] bg-white border border-[#8f8f8f] rounded-sm outline-none focus:border-[#2b78c5] focus:ring-1 focus:ring-[#2b78c5]/40"
              />
            </div>
            <label className="flex items-center gap-1.5 text-[12px] text-[#334155] cursor-pointer select-none">
              <input type="checkbox" checked={onlyGranted} onChange={(e) => setOnlyGranted(e.target.checked)} />
              Granted only ({count} of {ALL_KEYS.length})
            </label>
            <select
              aria-label="Copy rights from another designation"
              value=""
              disabled={!granted || busy}
              onChange={(e) => copyFrom(e.target.value)}
              className="h-[30px] max-w-[220px] px-1 text-[12px] border border-[#8f8f8f] rounded-sm bg-white"
            >
              <option value="">Copy rights from…</option>
              {project.teams.map((t) => (
                <optgroup key={t.id} label={t.name}>
                  {project.nodes.filter((n) => n.teamId === t.id && n.id !== node.id)
                    .map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
                </optgroup>
              ))}
            </select>
          </div>

          <div className="h-[62vh] overflow-y-auto m-3 border border-[#cfcfcf] bg-white text-[12px]">
            <div className={`${GRID} sticky top-0 z-10 border-b border-[#cfcfcf] bg-[#c8e3ef] font-bold text-center`}>
              <div className="border-r border-[#cfcfcf] px-2 py-1">Module/Sub Module</div>
              <div className="border-r border-[#cfcfcf] px-2 py-1">View</div>
              <div className="px-2 py-1">Add/Edit</div>
            </div>
            {!granted && (
              <p className="flex items-center justify-center gap-2 py-16 text-gray-500">
                {failed ? "Rights could not be loaded. Close and open again." : <><Loader2 size={14} className="animate-spin" /> Loading rights</>}
              </p>
            )}
            {granted && rows.length === 0 && (
              <p className="py-16 text-center text-gray-500">{words.length ? "No module or page matches this search." : "No rights granted yet."}</p>
            )}
            {granted && rows.map((r) => {
              const label = <>{r.serial}{r.depth === 0 ? "." : ""} <Highlight text={r.title} words={words} markClassName={FOUND} /></>;
              if (!r.isPage) {
                return (
                  <div key={r.serial} className={`flex items-center justify-between gap-2 border-b border-[#cfcfcf] px-2 py-1 ${HEADING[Math.min(r.depth, 2)]}`}>
                    <span>{label}</span>
                    {!filtering && <SelectAll name={r.title} on={isAll(r.keys)} disabled={busy} onClick={() => set(r.keys, isAll(r.keys) ? NONE : EDIT)} />}
                  </div>
                );
              }
              const level = levelOf(granted, r.keys[0]);
              return (
                <div key={r.serial} className={`${GRID} border-b border-[#cfcfcf] hover:bg-[#f6fafd]`}>
                  <div className="border-r border-[#cfcfcf] px-2 py-1">{label}</div>
                  <label className="flex items-center justify-center border-r border-[#cfcfcf] cursor-pointer">
                    <input
                      type="checkbox" aria-label={`View ${r.title}`} className="h-3.5 w-3.5"
                      checked={level >= VIEW} disabled={busy || level === EDIT}
                      title={level === EDIT ? "Add/Edit includes View" : undefined}
                      onChange={(e) => set(r.keys, e.target.checked ? VIEW : NONE)}
                    />
                  </label>
                  <label className="flex items-center justify-center cursor-pointer">
                    <input
                      type="checkbox" aria-label={`Add/Edit ${r.title}`} className="h-3.5 w-3.5"
                      checked={level === EDIT} disabled={busy}
                      onChange={(e) => set(r.keys, e.target.checked ? EDIT : VIEW)}
                    />
                  </label>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[#cfcfcf] bg-white px-3 py-2">
            {node.onChart && (
              <label className="mr-auto flex items-center gap-1.5 text-[12px] text-[#334155] cursor-pointer select-none">
                <input type="checkbox" checked={everywhere} disabled={busy} onChange={(e) => setEverywhere(e.target.checked)} />
                Same rights in all projects, also new ones
              </label>
            )}
            <button type="button" onClick={close} disabled={busy} className="erp-btn-quiet">Cancel</button>
            <SaveButton onClick={save} loading={busy && (dirty || everywhere)} disabled={!(dirty || (granted && everywhere)) || busy} />
          </div>
        </DialogContent>
      </Dialog>
      <ConfirmDialog state={confirm} onClose={() => setConfirm(null)} />
    </>
  );
}
