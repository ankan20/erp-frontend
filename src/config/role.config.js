export  const ROLE ={
    SUPER_ADMIN : "super_admin",
    ADMIN:"admin",
    ADMIN2: "admin2", // IT & System Control: keeps the organization's departments and posts
    USER : "user",
    GUEST : "guest"
}

export const roleMap = {
  super_admin: "Super Admin",
  admin: "Admin",
  admin2: "Admin 2 (IT & System Control)",
  user: "General User",
  guest: "Guest",
};

// Logins that work on one area only start there; everyone else starts on their dashboard
export const ROLE_HOME = {
  super_admin: "/settings/company-details",
  admin: "/master/ledger-code",
  admin2: "/hr-management/org-structure",
};
