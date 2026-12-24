// The eye button beside Download / Print in the page header (PageActionButtons) shows the same document in a
// pop-up. A page says what to show by the function it hands to onDownload / onPrint:
//
//   onDownload: uuid ? printPage(`/print/indent/${uuid}`) : undefined       // a print page
//   onDownload: rows.length ? pdfReport({ title, pdf: onPDF, excel: onExcel }) : undefined   // a PDF made in the browser
//
// Called, both do what the button always did (open the print page / download the PDF).

/** Opens the print page in a new tab; the eye shows the same page in the pop-up. */
export function printPage(path) {
  const open = () => window.open(path, "_blank");
  open.preview = { path };
  return open;
}

/** `pdf` and `excel` are the page's own download functions; `pdf` must save through savePdf(). */
export function pdfReport({ title, pdf, excel }) {
  const download = () => pdf();
  download.preview = { title, pdf, excel };
  return download;
}

let catcher = null;
/** Use instead of doc.save(name) (jsPDF): downloads the file, or hands it to the preview when that asked for it. */
export function savePdf(doc, name) {
  if (!catcher) return doc.save(name);
  const give = catcher;
  catcher = null;
  give({ blob: doc.output("blob"), name });
}

const WAIT_MS = 30000;
/** Runs a page's own PDF download and returns the file ({ blob, name }) instead of downloading it. */
export function catchPdf(run) {
  return new Promise((resolve, reject) => {
    const stop = (error) => {
      clearTimeout(timer);
      if (catcher === take) catcher = null;
      reject(error);
    };
    const take = (file) => { clearTimeout(timer); resolve(file); };
    const timer = setTimeout(() => stop(new Error("The PDF took too long.")), WAIT_MS);
    catcher = take;
    try { Promise.resolve(run()).catch(stop); } catch (error) { stop(error); }
  });
}

// ─── between a print page and the pop-up around it
// The print page keeps its download functions; shown in the pop-up it hides its own bar and hands them over.
export const PRINT_OPTIONS = "edox:print-options";
export const previewFrame = () => {
  try { return window.frameElement?.hasAttribute("data-print-preview") ? window.frameElement : null; } catch { return null; }
};
