// MIS guides. The words come from config/guideContent.js (the MIS Smart
// Guide), so the F1 guide and the in-page "?" help never disagree.

import { GUIDE } from "@/config/guideContent";

const fromMis = (key, id, routes) => {
  const t = GUIDE[key];
  return {
    id,
    module: "MIS",
    title: t.title,
    routes,
    overview: t.purpose,
    steps: t.tour,
    tips: t.help,
  };
};

export const MIS_GUIDES = [
  fromMis("tasks", "mis.self-task", ["/task-management/todo"]),
  fromMis("followups", "mis.followup-board", ["/task-management/task-tracker"]),
  fromMis("compliance", "mis.schedule-compliance", ["/task-management/schedule-compliance"]),
];
