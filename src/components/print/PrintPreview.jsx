"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Dialog } from "radix-ui";
import { ExternalLink, FileDown, FileSpreadsheet, FileText, Loader2, Minus, Plus, Printer, X } from "lucide-react";
import { toast } from "sonner";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { PRINT_OPTIONS, catchPdf } from "@/lib/printPreview";
import { isGuest } from "@/lib/guestMask";

const COLORS = {
  red: "bg-red-500 text-white hover:bg-red-600",
  green: "bg-green-600 text-white hover:bg-green-700",
  blue: "bg-blue-600 text-white hover:bg-blue-700",
  grey: "bg-gray-600 text-white hover:bg-gray-700",
  plain: "border border-[#8ea3bf] bg-white text-[#1f3864] hover:bg-[#ddebf7]",
};
// iPhone and iPad print the page around a frame, not the frame: there the print page opens by itself
const isApple = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

const ZOOM_BUTTON = "grid w-8 cursor-pointer place-items-center hover:bg-[#ddebf7] disabled:cursor-default disabled:opacity-40";
const ZOOMS = [0.5, 0.67, 0.8, 1, 1.25, 1.5, 2, 2.5, 3];
const nextZoom = (z, by) => ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, ZOOMS.indexOf(z) + by))];
/** Ctrl with + − 0 → 1, -1, 0 (back to 100%); anything else → null. */
const zoomKey = (e) => (!(e.ctrlKey || e.metaKey) || e.altKey ? null : e.key === "+" || e.key === "=" ? 1 : e.key === "-" || e.key === "_" ? -1 : e.key === "0" ? 0 : null);

function Action({ label, short, Icon, color, shortcut, busy, disabled, onClick }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} title={label} aria-label={label} data-shortcut={shortcut}
      className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded px-2.5 text-[12px] font-medium transition disabled:cursor-default disabled:opacity-60 ${COLORS[color]}`}>
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="hidden h-4 w-4 sm:block" />}
      <span className="hidden sm:inline">{label}</span>
      <span className="sm:hidden">{short}</span>
    </button>
  );
}

/**
 * A document in a pop-up over the page it belongs to, with everything its print page offers.
 * preview = { path } (a print page) or { title, pdf, excel } (a PDF made in the browser), see lib/printPreview.
 */
export default function PrintPreview({ preview, onClose }) {
  const { path, pdf, excel } = preview;
  const frame = useRef(null);
  const [el, setEl] = useState(null); // the frame, once the pop-up is on the page
  const hold = useCallback((node) => { frame.current = node; setEl(node); }, []);
  const [options, setOptions] = useState(null); // what the print page offers: { title, pdf, excel, docx }
  const [file, setFile] = useState(null);       // { url, name } of a PDF made here
  const [shown, setShown] = useState(false);
  const [failed, setFailed] = useState("");
  const [zoom, setZoom] = useState(1); // 1 = as wide as fits
  const [busy, setBusy] = useState("");
  const [opener] = useState(() => document.activeElement);
  const [guest] = useState(isGuest);
  const [noViewer] = useState(() => !path && navigator.pdfViewerEnabled === false); // most Android phones

  // the print page hands over its download functions as soon as it has the document
  useEffect(() => {
    if (!path || !el) return;
    const take = (e) => setOptions(e.detail);
    el.addEventListener(PRINT_OPTIONS, take);
    el.src = path; // only now, so nothing it says is missed
    return () => el.removeEventListener(PRINT_OPTIONS, take);
  }, [path, el]);

  const [first] = useState(() => pdf); // the report as it was when the pop-up opened
  useEffect(() => {
    if (!first) return;
    let url = "";
    let alive = true;
    catchPdf(first).then(
      ({ blob, name }) => { if (alive) { url = URL.createObjectURL(blob); setFile({ url, name }); } },
      (error) => { if (alive) setFailed(error?.message || "The PDF could not be made."); },
    );
    return () => { alive = false; if (url) URL.revokeObjectURL(url); };
  }, [first]);

  const zoomBy = (by) => setZoom((z) => (by ? nextZoom(z, by) : 1));
  const onZoomKey = (e) => {
    const by = path ? zoomKey(e) : null;
    if (by === null) return;
    e.preventDefault(); // not the zoom of the whole browser page
    zoomBy(by);
  };
  // the print page does the zooming (PrintFitViewport); what is in the middle stays in the middle
  useEffect(() => {
    const win = path && shown && el?.contentWindow;
    if (!win) return;
    const page = win.document.scrollingElement;
    const x = (win.scrollX + win.innerWidth / 2) / page.scrollWidth, y = (win.scrollY + win.innerHeight / 2) / page.scrollHeight;
    const atTop = win.scrollY < 4;
    el.dataset.zoom = zoom;
    win.dispatchEvent(new win.Event("resize"));
    win.scrollTo(x * page.scrollWidth - win.innerWidth / 2, atTop ? 0 : y * page.scrollHeight - win.innerHeight / 2);
  }, [zoom, shown, path, el]);

  const print = () => {
    if (isApple()) return window.open(path || file.url, "_blank");
    frame.current.contentWindow.focus();
    frame.current.contentWindow.print();
  };
  const onLoad = () => {
    setShown(true);
    // the keys also work after a click into the document
    try {
      const win = frame.current.contentWindow;
      let turned = 0;
      win.addEventListener("wheel", (e) => { // Ctrl + wheel, or two fingers on a touchpad
        if (!path || !e.ctrlKey) return;
        e.preventDefault();
        if (e.timeStamp - turned < 110 || Math.abs(e.deltaY) < 2) return;
        turned = e.timeStamp;
        zoomBy(e.deltaY < 0 ? 1 : -1);
      }, { passive: false });
      win.addEventListener("keydown", (e) => {
        if (e.key === "Escape" || (e.altKey && e.code === "KeyV")) { e.preventDefault(); onClose(); }
        onZoomKey(e);
        if ((e.ctrlKey || e.metaKey) && e.code === "KeyP") { e.preventDefault(); print(); }
      });
    } catch { /* the browser's own PDF viewer keeps its keys */ }
  };
  const run = async (key, fn) => {
    setBusy(key);
    try { await fn(); } catch (error) { toast.error(error?.message || "That did not work. Please try again."); } finally { setBusy(""); }
  };
  const save = () => {
    const a = document.createElement("a");
    a.href = file.url;
    a.download = file.name;
    a.click();
  };

  const ready = path ? !!options : !!file;
  const title = options?.title || preview.title || "Document";
  const getExcel = path ? options?.excel : guest ? null : excel;
  const actions = [
    ready && (path ? options.pdf : true) && { key: "pdf", label: path ? "Save as PDF" : "Download PDF", short: "PDF", Icon: FileDown, color: "red", shortcut: "download", act: path ? (isApple() ? print : options.pdf) : save },
    ready && getExcel && { key: "excel", label: "Download Excel", short: "Excel", Icon: FileSpreadsheet, color: "green", act: getExcel },
    ready && options?.docx && { key: "docx", label: "Download DOCX", short: "DOCX", Icon: FileText, color: "blue", act: options.docx },
    ready && !noViewer && { key: "print", label: "Print", short: "Print", Icon: Printer, color: "grey", shortcut: "print", act: print },
    (path || file) && { key: "open", label: path ? "Open print page" : "Open in new tab", short: "Open", Icon: ExternalLink, color: "plain", act: () => { window.open(path || file.url, "_blank"); } },
  ].filter(Boolean);

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay data-slot="print-preview-overlay" className="fixed inset-0 z-[9998] bg-black/60" />
        <Dialog.Content aria-describedby={undefined} data-sync-ignore onKeyDown={onZoomKey} onCloseAutoFocus={(e) => { e.preventDefault(); opener?.focus?.(); }}
          className="fixed inset-0 z-[9999] m-auto flex h-dvh w-full flex-col overflow-hidden bg-white shadow-2xl outline-none sm:h-[94dvh] sm:w-[min(96vw,1060px)] sm:rounded-lg">
          {/* small screens: title and close on one line, the buttons below */}
          <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-[#c4d1df] bg-[#f4f7fb] px-3 py-2">
            <Dialog.Title className="min-w-0 flex-1 truncate text-[14px] font-semibold text-[#1c3a5e]" title={title}>{title}</Dialog.Title>
            {path && (
              <div role="group" aria-label="Zoom" className="flex h-8 shrink-0 items-stretch overflow-hidden rounded border border-[#8ea3bf] bg-white text-[#1f3864]">
                <button type="button" aria-label="Zoom out" title="Zoom out (Ctrl+−)" disabled={!shown || zoom === ZOOMS[0]} onClick={() => zoomBy(-1)} className={ZOOM_BUTTON}><Minus size={15} /></button>
                <button type="button" aria-label={`Zoom ${Math.round(zoom * 100)}%, back to 100%`} title="Back to 100% (Ctrl+0)" disabled={!shown} onClick={() => zoomBy(0)} className="w-12 cursor-pointer border-x border-[#8ea3bf] text-[12px] font-medium tabular-nums hover:bg-[#ddebf7] disabled:cursor-default">{Math.round(zoom * 100)}%</button>
                <button type="button" aria-label="Zoom in" title="Zoom in (Ctrl+＋)" disabled={!shown || zoom === ZOOMS.at(-1)} onClick={() => zoomBy(1)} className={ZOOM_BUTTON}><Plus size={15} /></button>
              </div>
            )}
            <div className="order-last flex basis-full flex-wrap items-center gap-1.5 lg:order-none lg:basis-auto">
              {actions.map(({ key, act, ...look }) => <Action key={key} {...look} busy={busy === key} disabled={!!busy} onClick={() => run(key, act)} />)}
            </div>
            <Dialog.Close className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded text-gray-600 hover:bg-black/5" data-shortcut="preview" aria-label="Close preview" title="Close (Esc)"><X size={18} /></Dialog.Close>
          </div>
          <div className="relative min-h-0 flex-1 bg-gray-100">
            {!shown && !failed && !(noViewer && file) && <div className="absolute inset-0 grid place-items-center"><EdoxMark size={36} /></div>}
            {failed && <p role="alert" className="grid h-full place-items-center px-6 text-center text-[14px] text-gray-700">{failed} Close this and try again.</p>}
            {noViewer && file && <p className="grid h-full place-items-center px-6 text-center text-[14px] text-gray-700">This browser cannot show a PDF inside a page. Use the buttons above to open or download it.</p>}
            {path
              ? <iframe ref={hold} data-print-preview="" title={title} onLoad={(e) => { if (e.currentTarget.contentWindow.location.href !== "about:blank") onLoad(); }} className={`h-full w-full border-0 ${shown ? "" : "opacity-0"}`} />
              : file && !noViewer && <iframe ref={frame} src={file.url} title={title} onLoad={onLoad} className="h-full w-full border-0" />}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
