"use client";

import { useState } from "react";

const VALUES_AT_ONCE = 60;

/** The ticks of a column filter. A column can have thousands of values: more are drawn as the list is scrolled. */
export default function FilterValues({ values, selected, onToggle }) {
  const [shown, setShown] = useState(VALUES_AT_ONCE);
  const ticked = new Set(selected);
  const onScroll = (e) => {
    const box = e.currentTarget;
    if (shown < values.length && box.scrollTop + box.clientHeight > box.scrollHeight - 300) setShown((n) => n + VALUES_AT_ONCE);
  };
  return (
    <div className="max-h-[200px] overflow-y-auto" onScroll={onScroll}>
      {values.length === 0 ? (
        <div className="px-3 py-3 text-xs text-gray-400 text-center">No results</div>
      ) : (
        values.slice(0, shown).map((val) => (
          <div
            key={val}
            onClick={() => onToggle(val)}
            className="flex items-center gap-2 px-3 py-1.5 hover:bg-blue-50 cursor-pointer"
          >
            <input
              type="checkbox"
              readOnly
              checked={ticked.has(val)}
              className="cursor-pointer accent-blue-500 shrink-0"
            />
            <span className="text-xs text-gray-700 whitespace-normal break-words">{val}</span>
          </div>
        ))
      )}
    </div>
  );
}
