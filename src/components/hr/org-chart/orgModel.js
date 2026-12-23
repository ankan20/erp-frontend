// The organization chart as the backend sends it (GET /hr/org-structure), and what may be done with it.
// The backend checks every rule again; here they only decide which buttons are shown.
import {
  Award, BriefcaseBusiness, Building2, CalendarCheck, Cog, Coins, HardHat, MonitorCog, Network, ShieldCheck,
  ShoppingCart, TrendingUp, Truck, UserRound, UserRoundCheck, UsersRound,
} from "lucide-react";

export const NAVY = "#0b2a63";
const MAROON = "#8e1430";

// Head office departments are solid; the same department at site is the light version of its colour.
export const TYPES = {
  director: { label: "Director", Icon: UserRound, solid: NAVY, tint: "#dbe6f7" },
  planning: { label: "Planning & billing", Icon: CalendarCheck, solid: "#1b6e2f", tint: "#dcf2d9" },
  finance: { label: "Finance & accounts", Icon: Coins, solid: "#c2500a", tint: "#fde5cf" },
  purchase: { label: "Purchases & store", Icon: ShoppingCart, solid: "#5b2291", tint: "#e8dcf7" },
  plant: { label: "Plant, machinery, logistics", Icon: Truck, solid: "#0b6e7d", tint: "#d3f1f5" },
  hr: { label: "HR & administration", Icon: UsersRound, solid: "#c0284f", tint: "#fbdbe3" },
  engineering: { label: "Engineering", Icon: Cog, solid: "#1a4f9c", tint: "#d9e7fa" },
  safety: { label: "Health, safety, environment", Icon: ShieldCheck, solid: "#4a6b12", tint: "#e3f2cd" },
  it: { label: "IT & system control", Icon: MonitorCog, solid: "#123f86", tint: "#d5e3f8" },
  business: { label: "Business development", Icon: TrendingUp, solid: "#43207a", tint: "#e2d9f3" },
  coordinator: { label: "Coordinator", Icon: Network, solid: NAVY, tint: "#dbe6f7" },
  site: { label: "Site in-charge", Icon: HardHat, solid: NAVY, tint: "#dbe6f7" },
  execution: { label: "Execution", Icon: UserRoundCheck, solid: "#1f5fa8", tint: "#d3e6fb" },
  supervision: { label: "Supervision", Icon: HardHat, solid: "#1f5fa8", tint: "#d3e6fb" },
  quality: { label: "Quality (QA/QC)", Icon: Award, solid: "#4b3a94", tint: "#e4defa" },
  general: { label: "Other", Icon: BriefcaseBusiness, solid: "#44546a", tint: "#e5eaf0" },
};
export const HeadOfficeIcon = Building2;

export const SCOPES = {
  organisation: { label: "One person for the whole organisation", hint: "MD, CEO: the same person in every project." },
  company: { label: "Whole company", hint: "People work for every project, or only for the ones you choose." },
  project: { label: "Per project", hint: "People are always assigned to chosen projects." },
};

export const typeOf = (p) => TYPES[p.icon] || TYPES.general;
export const isDepartment = (p) => p.kind === "department";

/** Colours of one card: { background, color, solid } */
export function paint(p, siteTeamId) {
  const t = typeOf(p);
  if (p.level === 1) return { background: MAROON, color: "#fff", solid: MAROON };
  if (isDepartment(p) && p.teamId === siteTeamId) return { background: t.tint, color: "#14213a", solid: t.solid };
  return { background: t.solid, color: "#fff", solid: t.solid };
}

/** Lookups over the flat list, which is already in chart order. */
export function buildModel(data) {
  const byId = new Map(data.positions.map((p) => [p.id, p]));
  const kids = new Map();
  data.positions.forEach((p) => {
    const key = byId.has(p.parentId) ? p.parentId : null;
    if (!kids.has(key)) kids.set(key, []);
    kids.get(key).push(p);
  });
  const siteTeamId = data.teams.find((t) => /^site$/i.test(t.name))?.id;
  const { access } = data;
  const lowest = Math.min(...Object.values(access.projectRanks), Infinity);
  const roles = new Map();          // userId → every designation and post the person holds
  data.positions.forEach((p) => p.people.forEach((person) => {
    if (!roles.has(person.userId)) roles.set(person.userId, []);
    roles.get(person.userId).push({ position: p, department: byId.get(p.departmentId) || null, person });
  }));
  const canAssign = (p, projectId) => {
    if (isDepartment(p)) return false;
    if (access.manage) return true;
    const own = projectId === null ? access.allRank : access.projectRanks[projectId];
    return own != null && p.rank >= own && p.scope !== "organisation";
  };
  return {
    ...data, byId, siteTeamId,
    children: (id) => kids.get(id ?? null) || [],
    teamName: (p) => data.teams.find((t) => t.id === p.teamId)?.name,
    projectById: new Map(data.projects.map((p) => [p.id, p])),
    /** designations of a department, top to bottom, with how deep they sit in it */
    inside: (dept) => data.positions.filter((p) => p.departmentId === dept.id)
      .map((p) => ({ ...p, depth: p.level - dept.level - 1 })),
    isBelow: (id, topId) => {
      for (let cur = byId.get(id), i = 0; cur && i < 99; cur = byId.get(cur.parentId), i++) if (cur.id === topId) return true;
      return false;
    },
    canAssign,
    /** what else a person does: [{ position, department | null, person }] */
    rolesOf: (userId, exceptId) => (roles.get(userId) || []).filter((r) => r.position.id !== exceptId),
    /** who p reports to: the first designation or post above it (departments are no persons) */
    boss: (p) => {
      let cur = byId.get(p.parentId);
      while (cur && isDepartment(cur)) cur = byId.get(cur.parentId);
      return cur || null;
    },
    /** projects this user may choose for p, and whether "all projects" is one of the choices */
    choices: (p) => ({
      all: p.scope !== "project" && canAssign(p, null),
      projects: p.scope === "organisation" ? [] : data.projects.filter((x) => canAssign(p, x.id)),
    }),
    canAdd: (dept) => access.manage || dept.rank >= lowest,
    canShape: (p) => access.manage || (p.departmentId != null && access.allRank != null && p.rank >= access.allRank),
  };
}

/** People of p in one project (null = everywhere) */
export const peopleIn = (p, projectId) =>
  projectId == null ? p.people : p.people.filter((x) => x.all || x.projectIds.includes(projectId));

/** "All projects" / "P1, P2 and 3 more" */
export function whereText(person, projectById, max = 3) {
  if (person.all) return "All projects";
  const codes = person.projectIds.map((id) => projectById.get(id)?.code).filter(Boolean).sort();
  return codes.length > max ? `${codes.slice(0, max).join(", ")} and ${codes.length - max} more` : codes.join(", ");
}
