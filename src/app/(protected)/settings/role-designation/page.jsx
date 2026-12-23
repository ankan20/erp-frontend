"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MapPin, Search } from "lucide-react";
import { toast } from "sonner";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import { getPageActions } from "@/components/common/PageActionButtons";
import SearchableSelect from "@/components/common/SearchableSelect";
import { LABEL, PageLoader, Tabs } from "@/components/hr/common/HrKit";
import AddLocationModal from "@/components/settings/project-location/AddLocationModal";
import ApproverSection from "@/components/settings/role-designation/ApproverSection";
import DesignationSection from "@/components/settings/role-designation/DesignationSection";
import RightsDialog from "@/components/settings/role-designation/RightsDialog";
import { FOUND } from "@/components/settings/role-designation/search";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";

const S = API_ENDPOINTS.SETTINGS;
const PROJECT_LABEL = ["projectCode", "projectName"];

function RoleDesignation() {
  const router = useRouter();
  const [projectCode, setProjectCode] = useState(useSearchParams().get("project") || "");
  const [projects, setProjects] = useState([]);
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState("team");
  const [approvalOpened, setApprovalOpened] = useState(false); // its three calls wait for the first visit
  const [approvalKey, setApprovalKey] = useState(0);
  const [query, setQuery] = useState("");
  const [rightsId, setRightsId] = useState(null);
  const [locationOpen, setLocationOpen] = useState(false);
  const latest = useRef(0);

  useEffect(() => {
    apiRequest({ url: S.GET_ALL_PROJECTS }).then((r) => setProjects(r?.data || []))
      .catch((err) => toast.error(err.message || "Could not load projects"));
  }, []);

  // a slower answer for a project left behind must not replace the current one
  const load = useCallback(async (code) => {
    const ticket = ++latest.current;
    try {
      const r = await apiRequest({ url: `${S.PROJECT_DESIGNATIONS}/${encodeURIComponent(code)}` });
      if (ticket === latest.current) setProject(r?.data || null);
    } catch (err) {
      if (ticket === latest.current) toast.error(err.message || "Could not load the project");
    } finally {
      if (ticket === latest.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!projectCode) return;
    setLoading(true);
    load(projectCode);
  }, [projectCode, load]);

  const pickProject = (code) => {
    if (String(code || "") === projectCode) return;
    latest.current++;
    setProject(null);
    setQuery("");
    setTab("team");
    setApprovalOpened(false);
    setLoading(false);
    setProjectCode(String(code || ""));
    router.replace(code ? `/settings/role-designation?project=${encodeURIComponent(code)}` : "/settings/role-designation", { scroll: false });
  };

  const old = project?.nodes.filter((n) => !n.onChart) || [];
  const rightsNode = project?.nodes.find((n) => n.id === rightsId);

  return (
    <HeaderWrapper header={<PageHeader actions={getPageActions({ router })} />}>
      <div className="h-full flex flex-col p-3 min-h-0">
        <div className="flex flex-wrap items-center gap-2 pb-3">
          <div className="flex items-stretch w-full sm:w-[520px]">
            <div className={LABEL}>Project Code</div>
            <SearchableSelect
              markClassName={FOUND}
              aria-label="Project"
              options={projects}
              value={projectCode}
              onChange={pickProject}
              labelKey={PROJECT_LABEL}
              valueKey="projectCode"
              placeholder="Choose a project"
            />
          </div>
          {project && (
            <>
              <div className="flex items-stretch min-w-0">
                <div className={LABEL}>Client Name</div>
                <p className="px-2 self-center text-[13px] truncate max-w-[320px]" title={project.clientName}>{project.clientName || "-"}</p>
              </div>
              <span className="flex-1" />
              <button type="button" onClick={() => setLocationOpen(true)} className="erp-btn-quiet inline-flex items-center gap-1.5">
                <MapPin size={14} /> Locations
              </button>
            </>
          )}
        </div>

        {!projectCode && (
          <p className="py-16 text-center text-[14px] text-[#475569]">
            Choose a project to set the page rights of its designations.
          </p>
        )}
        {loading && !project && <PageLoader />}

        {project && (
          <>
            <Tabs
              value={tab}
              onChange={(t) => { setTab(t); if (t === "approval") setApprovalOpened(true); }}
              tabs={[
                { value: "team", label: "Page rights", count: project.nodes.length },
                { value: "approval", label: "Approval path" },
              ]}
            />
            <div className={tab === "team" ? "" : "hidden"}>
              <div className="relative max-w-[380px] mb-3">
                <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Find a designation or person"
                  aria-label="Find a designation or person"
                  className="w-full h-[30px] pl-7 pr-2 text-[13px] bg-white border border-[#8f8f8f] rounded-sm outline-none focus:border-[#2b78c5]"
                />
              </div>
              <div className="grid gap-3 items-start xl:grid-cols-2">
                {project.teams.map((t) => (
                  <DesignationSection
                    key={t.id}
                    title={`${t.name} team`}
                    nodes={project.nodes.filter((n) => n.onChart && n.teamId === t.id)}
                    departments={project.departments}
                    query={query}
                    onRights={setRightsId}
                  />
                ))}
              </div>
              {old.length > 0 && (
                <div className="mt-3">
                  <DesignationSection
                    title="Old designations"
                    note="From before the organization chart. Their people keep these rights until Admin 2 moves them onto the chart."
                    nodes={old}
                    departments={project.departments}
                    query={query}
                    onRights={setRightsId}
                  />
                </div>
              )}
            </div>
            {approvalOpened && (
              <div className={tab === "approval" ? "" : "hidden"}>
                <ApproverSection projectCode={projectCode} projectData={project} refetchKey={approvalKey} />
              </div>
            )}
          </>
        )}
      </div>

      {rightsNode && (
        <RightsDialog
          key={rightsNode.id}
          node={rightsNode}
          project={project}
          onClose={() => setRightsId(null)}
          onSaved={() => {
            setRightsId(null);
            setApprovalKey((k) => k + 1);
            load(projectCode);
          }}
        />
      )}
      <AddLocationModal open={locationOpen} onOpenChange={setLocationOpen} projectCode={projectCode} projectData={project} />
    </HeaderWrapper>
  );
}

export default function RoleDesignationPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <RoleDesignation />
    </Suspense>
  );
}
