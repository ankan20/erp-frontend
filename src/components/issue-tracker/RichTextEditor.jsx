"use client";

// Small rich-text box: bold, italic, underline, strike, heading, lists, quote, link.
// Give onUploadImage(file) => Promise<url | null> to allow pictures too (button, paste, drop).
// Uncontrolled contentEditable; remount with a new `key` to reset it.
// The backend sanitizes whatever HTML comes out of here.
import { useEffect, useRef, useState } from "react";
import {
  Bold, Italic, Underline, Strikethrough, Heading, List, ListOrdered, Quote, Link2, RemoveFormatting, ImagePlus, Loader2,
} from "lucide-react";

const TOOLS = [
  { icon: Bold, cmd: "bold", title: "Bold (Ctrl+B)" },
  { icon: Italic, cmd: "italic", title: "Italic (Ctrl+I)" },
  { icon: Underline, cmd: "underline", title: "Underline (Ctrl+U)" },
  { icon: Strikethrough, cmd: "strikeThrough", title: "Strike" },
  { icon: Heading, cmd: "formatBlock", arg: "h3", title: "Heading" },
  { icon: List, cmd: "insertUnorderedList", title: "Bullet list" },
  { icon: ListOrdered, cmd: "insertOrderedList", title: "Numbered list" },
  { icon: Quote, cmd: "formatBlock", arg: "blockquote", title: "Quote" },
  { icon: Link2, cmd: "createLink", title: "Link" },
  { icon: RemoveFormatting, cmd: "removeFormat", title: "Clear formatting" },
];

// Same look for the editor and for saved items
export const RICH_CLASS =
  "text-sm break-words [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 " +
  "[&_a]:text-blue-600 [&_a]:underline [&_h1]:text-lg [&_h1]:font-semibold [&_h2]:text-base [&_h2]:font-semibold " +
  "[&_h3]:font-semibold [&_h4]:font-semibold [&_blockquote]:border-l-4 [&_blockquote]:border-gray-300 " +
  "[&_blockquote]:pl-2 [&_blockquote]:text-gray-600 [&_pre]:bg-gray-100 [&_pre]:p-2 [&_code]:bg-gray-100 [&_img]:max-w-full [&_img]:h-auto [&_img]:my-2";

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export default function RichTextEditor({ initialHtml = "", onChange, placeholder = "Write here…", onUploadImage, label }) {
  const ref = useRef(null);
  const fileRef = useRef(null);
  const caret = useRef(null); // where a picture goes: the caret before the file window opened
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (ref.current) ref.current.innerHTML = initialHtml || "";
    // initial value only — the box is uncontrolled afterwards
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const run = (tool) => {
    ref.current?.focus();
    if (tool.cmd === "createLink") {
      const url = window.prompt("Link address (https://…)");
      if (!url) return;
      document.execCommand("createLink", false, /^(https?:|mailto:)/i.test(url) ? url : `https://${url}`);
    } else {
      document.execCommand(tool.cmd, false, tool.arg);
    }
    onChange?.(ref.current?.innerHTML || "");
  };

  const rememberCaret = () => {
    const sel = window.getSelection();
    caret.current = sel?.rangeCount && ref.current?.contains(sel.anchorNode) ? sel.getRangeAt(0).cloneRange() : null;
  };

  const addImages = async (files) => {
    const pictures = [...files].filter((f) => f.type.startsWith("image/"));
    if (!onUploadImage || !pictures.length || uploading) return;
    setUploading(true);
    for (const f of pictures) {
      const url = await onUploadImage(f);
      if (!url || !ref.current) continue;
      const img = document.createElement("img");
      img.src = url;
      img.alt = "";
      const at = caret.current;
      if (at && ref.current.contains(at.startContainer)) {
        at.collapse(false);
        at.insertNode(img);
        at.setStartAfter(img);
        at.collapse(true);
      } else {
        ref.current.appendChild(img);
      }
      onChange?.(ref.current.innerHTML);
    }
    setUploading(false);
  };

  const onPaste = (e) => {
    const { files } = e.clipboardData;
    if (onUploadImage && files.length && !e.clipboardData.getData("text/plain")) {
      e.preventDefault();
      rememberCaret();
      addImages(files);
      return;
    }
    // text copied from an AI chat often carries **bold** marks
    const text = e.clipboardData.getData("text/plain");
    if (!e.clipboardData.getData("text/html") && /\*\*[^*\n]+\*\*/.test(text)) {
      e.preventDefault();
      const html = esc(text).replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>").replace(/\r?\n/g, "<br>");
      document.execCommand("insertHTML", false, html);
    }
  };

  const onDrop = (e) => {
    if (!onUploadImage || !e.dataTransfer.files.length) return;
    e.preventDefault();
    rememberCaret();
    addImages(e.dataTransfer.files);
  };

  return (
    <div className="border border-gray-300 rounded bg-white">
      <div className="flex flex-wrap gap-0.5 border-b border-gray-200 bg-gray-50 px-1 py-1">
        {TOOLS.map((t) => (
          <button
            key={t.title}
            type="button"
            title={t.title}
            onMouseDown={(e) => e.preventDefault()} // keep the text selection
            onClick={() => run(t)}
            className="p-1.5 rounded hover:bg-gray-200 text-gray-700 cursor-pointer"
          >
            <t.icon size={15} />
          </button>
        ))}
        {onUploadImage && (
          <>
            <button
              type="button"
              title="Add picture (JPG, PNG or WEBP, up to 5 MB)"
              disabled={uploading}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => { rememberCaret(); fileRef.current?.click(); }}
              className="p-1.5 rounded hover:bg-gray-200 text-gray-700 cursor-pointer disabled:opacity-50"
            >
              {uploading ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />}
            </button>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
              onChange={(e) => { addImages([...e.target.files]); e.target.value = ""; }} />
          </>
        )}
      </div>
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={label}
        data-placeholder={placeholder}
        onPaste={onPaste}
        onDrop={onDrop}
        onInput={() => onChange?.(ref.current?.innerHTML || "")}
        className={`${RICH_CLASS} min-h-[90px] max-h-[320px] overflow-y-auto px-3 py-2 outline-none
          empty:before:content-[attr(data-placeholder)] empty:before:text-gray-400`}
      />
    </div>
  );
}
