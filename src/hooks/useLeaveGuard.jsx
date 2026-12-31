"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { isListPath } from "@/lib/breadcrumbs";
import { unsaved } from "@/lib/unsavedTyping";

/**
 * Asks before typed data is lost.
 *   const { leave, dialog } = useLeaveGuard();
 *   leave((router) => router.push("/x"));   // at once, or after "Leave"
 *   {dialog}                                // somewhere in the output
 */
export function useLeaveGuard() {
  const router = useRouter();
  const [question, setQuestion] = useState(null);
  const leave = (go) => {
    if (!needsQuestion()) { go(router); return; }
    setQuestion({
      title: "Leave this page?",
      description: "What you typed here is not saved yet and will be lost.",
      confirmLabel: "Leave",
      variant: "destructive",
      onConfirm: () => go(router),
    });
  };
  return { leave, dialog: question && <ConfirmDialog state={question} onClose={() => setQuestion(null)} /> };
}

/** Something typed on a form is not saved yet (a search box on a list does not count). */
export const needsQuestion = () => unsaved.current && !isListPath(window.location.pathname);
