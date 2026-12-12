"use client";

// Wraps the first case-insensitive match of `term` in `text` in a highlight.
export default function Highlight({ text, term }) {
  const str = text == null ? "" : String(text);
  if (!term) return str;
  const i = str.toLowerCase().indexOf(term.toLowerCase());
  if (i < 0) return str;
  return (
    <>
      {str.slice(0, i)}
      <mark className="bg-[#fde68a] text-inherit rounded-[2px] px-0.5">{str.slice(i, i + term.length)}</mark>
      {str.slice(i + term.length)}
    </>
  );
}
