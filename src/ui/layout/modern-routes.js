/**
 * Routes rebuilt in the new UI (src/app/(app)). LayoutProvider renders these
 * without the legacy antd sidebar. Add a route here when its module ships.
 */
export const modernRoutes = [
  "/dashboard",
  "/states",
  "/cities",
  "/departments",
  "/designations",
  "/experiences",
  "/status",
  "/sales-tasks/status",
  "/clients",
  "/holidays",
  "/allusers",
  "/attendance",
  "/leave-requests",
  "/tasks",
  "/tasks/admin",
  "/tasks/Search",
  "/sales-tasks",
  "/notices",
  "/events",
  "/firebaseuploads",
  "/payslips",
  "/payslip-requests",
  "/internships",
  "/employee-letters",
];

export const isModernRoute = (pathname) => modernRoutes.includes(pathname);
