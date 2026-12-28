"use client";

import { memo, useEffect, useRef, useState } from "react";

const GROUP = 20;      // rows per <tbody>: even, so striped rows go on from one group to the next
const FIRST = 3;       // groups drawn at once: more than a screen holds
const AHEAD = 1200;    // px below the screen that are kept ready

/**
 * The rows of a long list without pages: the first ones are drawn at once, the others as the user scrolls towards
 * them. An empty row takes the place of those still to come, so the scroll bar has its full length and dragging it to
 * the end works. Use it in place of <tbody>:
 *
 *   <RowsAsNeeded rows={rows} rowHeight={29}>{(row, i) => <tr key={row.id}>…</tr>}</RowsAsNeeded>
 *
 * Rows come in groups, each its own <tbody>. Adding a row to one big <tbody> makes the browser style all its rows
 * again (striped rows), which took 30 ms and more; a new group leaves the others as they are.
 *
 * rowHeight: a first guess; the real one is measured from the rows drawn.
 * className: for every <tbody>.
 * all: draw everything, for when something has to find a row on the page (a report's Find button).
 */
export default function RowsAsNeeded({ rows, rowHeight = 28, all = false, className, children }) {
  const [drawn, setDrawn] = useState(FIRST);
  const [height, setHeight] = useState(rowHeight);
  const aheadRef = useRef(null);
  const total = Math.ceil(rows.length / GROUP);
  const groups = all ? total : Math.min(drawn, total);
  const waiting = groups < total;

  useEffect(() => {
    if (!waiting) return;
    let frame = 0;
    const check = () => {
      frame = 0;
      const rest = aheadRef.current;
      if (!rest) return;
      const top = rest.getBoundingClientRect().top;
      const missing = window.innerHeight + AHEAD - top;
      if (missing <= 0) return;
      let first = rest;
      for (let i = 0; i < groups && first.previousElementSibling; i++) first = first.previousElementSibling;
      const real = Math.max(12, (top - first.getBoundingClientRect().top) / (groups * GROUP));
      setHeight(real);
      setDrawn(groups + Math.ceil(missing / real / GROUP));
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(check); };
    schedule();
    // capture: the list may scroll in its own box or with the page
    document.addEventListener("scroll", schedule, { capture: true, passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("scroll", schedule, { capture: true });
      window.removeEventListener("resize", schedule);
    };
  }, [waiting, groups]);

  return (
    <>
      {Array.from({ length: groups }, (_, g) => <Group key={g} rows={rows} from={g * GROUP} draw={children} className={className} />)}
      {waiting && (
        <tbody ref={aheadRef} aria-hidden="true">
          <tr><td style={{ height: (rows.length - groups * GROUP) * height, padding: 0, border: 0 }} /></tr>
        </tbody>
      )}
    </>
  );
}

const Group = memo(function Group({ rows, from, draw, className }) {
  return <tbody className={className}>{rows.slice(from, from + GROUP).map((row, i) => draw(row, from + i))}</tbody>;
});
