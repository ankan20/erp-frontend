"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import SearchSection from "@/components/common/SearchSection";
import DataTable from "@/components/common/DataTable";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { toast } from "sonner";
import { roleMap } from "@/config/role.config";
import PageHeader from "@/components/layout/PageHeader";
import { getPageActions } from "@/components/common/PageActionButtons";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import HrAccess from "@/components/user-id-password/HrAccess";
import UserEmployeeSync from "@/components/user-id-password/UserEmployeeSync";

export default function Page() {
  const router = useRouter();

  const [data, setData] = useState([]);
  const [filteredData, setFilteredData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncOpen, setSyncOpen] = useState(false);
  const [hrOpen, setHrOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const res = await apiRequest({
          url: API_ENDPOINTS.SETTINGS.GET_ALL_USERS,
          method: "GET",
        });

        // adjust based on your backend response
        const users = res.data || [];

        // map API → table format
        const formatted = users.map((item, index) => ({
          createdTs: item.createdTs,
          id: item.id,
          sl: index + 1,
          username: item.userName,
          category: roleMap[item.role] || item.role, // or map if needed
          email: item.email,
          mobile: item.mobile,
          whatsapp: item.whatsapp,
          status: item.status ? "ACTIVE" : "SUSPENDED",
          employee: item.employee
            ? `${item.employee.empCode} — ${item.employee.name}`
            : item.employeeOptOut ? "No employee record" : "Not linked",
        }));

        setData(formatted);
        setFilteredData(formatted);
      } catch (err) {
        toast.error(err?.message || "Failed to fetch users");
      } finally {
        setLoading(false);
      }
    };

    fetchUsers();
  }, [reloadKey]);

  // SEARCH HANDLER
  const handleSearch = ({ search }) => {
    //  TODO: Replace with API search call

    if (!search) {
      setFilteredData(data);
      return;
    }

    const filtered = data.filter((item) =>
      Object.values(item).some((val) =>
        String(val).toLowerCase().includes(search.toLowerCase()),
      ),
    );

    setFilteredData(filtered);
  };

  const actions = getPageActions({
    router,
  });

  //  TABLE COLUMNS
  const columns = [
    { header: "Sl. no", accessor: "sl" },
    { header: "User Name", accessor: "username" },
    { header: "User Category", accessor: "category" },
    { header: "Email", accessor: "email" },
    { header: "Mobile", accessor: "mobile" },
    { header: "WhatsApp", accessor: "whatsapp" },
    { header: "Employee", accessor: "employee" },
    { header: "Status", accessor: "status", width: "85px" },
  ];

  // LOADER
  if (loading) {
    return (
      <div className="flex justify-center items-center h-75">
        <EdoxMark size={32} />
      </div>
    );
  }

  return (
    <>
      <HeaderWrapper header={<PageHeader actions={actions} />}>
        <div className="p-3">
          {/*  SEARCH SECTION */}
          <SearchSection
            onSearch={handleSearch}
            actions={[
              {
                label: "+ Add User",
                onClick: () => router.push("/settings/user-id-password/new"),
              },
              {
                label: "Sync with Employees",
                onClick: () => setSyncOpen(true),
              },
              {
                label: "HR Logins",
                onClick: () => setHrOpen(true),
              },
            ]}
          />

          {/*  TABLE */}
          <DataTable
            columns={columns}
            data={filteredData}
            onRowClick={(row) => {
              router.push(`/settings/user-id-password/${row.id}`);
            }}
          />
        </div>
        {hrOpen && <HrAccess onClose={() => setHrOpen(false)} />}
        {syncOpen && (
          <UserEmployeeSync
            onClose={() => setSyncOpen(false)}
            onApplied={() => setReloadKey((k) => k + 1)}
          />
        )}
      </HeaderWrapper>
    </>
  );
}
