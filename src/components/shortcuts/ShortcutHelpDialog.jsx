"use client";

// Quick list of shortcuts — opened with ? (F1 opens the page guide). The full guide with examples
// is the /shortcuts page.

import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SHORTCUT_CATEGORIES, SHORTCUT_GROUPS, SHORTCUTS } from "@/config/shortcuts.config";
import { useEffect, useState } from "react";
import Kbd from "./Kbd";
import { KEY_HINTS_EVENT, keyHintsEnabled, setKeyHintsEnabled } from "./KeyHintBar";

export default function ShortcutHelpDialog({ open, onClose }) {
  const router = useRouter();
  const [hints, setHints] = useState(true);
  useEffect(() => {
    const sync = () => setHints(keyHintsEnabled());
    sync();
    window.addEventListener(KEY_HINTS_EVENT, sync);
    return () => window.removeEventListener(KEY_HINTS_EVENT, sync);
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="flex max-h-[88vh] flex-col gap-3 sm:max-w-4xl" data-sync-ignore>
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto pr-1">
          {SHORTCUT_CATEGORIES.map((cat) => (
            <div key={cat.id} className="mb-4">
              <h2 className="mb-2 rounded-sm bg-[#144664] px-2 py-1 text-[12.5px] font-semibold text-white">{cat.title}</h2>
              <div className="grid grid-cols-1 gap-x-6 gap-y-4 md:grid-cols-2">
                {SHORTCUT_GROUPS.filter((g) => g.category === cat.id).map((group) => (
                  <section key={group.id}>
                    <h3 className="mb-1 border-b border-[#d8e1ea] pb-1 text-[12px] font-semibold uppercase tracking-wide text-[#144664]">
                      {group.title}
                    </h3>
                    <ul>
                      {SHORTCUTS.filter((s) => s.group === group.id).map((s) => (
                        <li key={s.id} className="flex items-center justify-between gap-3 py-[3px] text-[12.5px]">
                          <span className="text-gray-800">{s.label}</span>
                          <span className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                            {(s.keyLabels || s.keys).map((k, i) => (
                              <span key={k} className="flex items-center gap-1.5">
                                {i > 0 && <span className="text-[11px] text-gray-400">or</span>}
                                <Kbd combo={k} macControl={s.macControl} />
                              </span>
                            ))}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between border-t border-[#d8e1ea] pt-3 text-[12.5px]">
          <span className="flex items-center gap-3 text-gray-500">
            <span>On a Mac the keys show as ⌘ (Cmd), ⌥ (Option), ⇧ (Shift); ⌃ is the Control key.</span>
            <label className="flex cursor-pointer items-center gap-1.5 text-gray-700">
              <input type="checkbox" checked={hints} onChange={(e) => setKeyHintsEnabled(e.target.checked)} />
              Key hints bar
            </label>
          </span>
          <button
            type="button"
            onClick={() => {
              onClose();
              router.push("/shortcuts");
            }}
            className="cursor-pointer rounded-sm border border-[#4d8ea3] bg-[#7fc3d4] px-3 py-1 font-medium text-black hover:bg-[#6bb3c6]"
          >
            Open full guide with examples
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
