/**
 * Demo mode: the app runs without a database or a login, signed in as a demo user.
 *
 * Turned on by NEXT_PUBLIC_DASHBOARD_DEMO=true (.env.local locally, a Vercel
 * environment variable when deployed). Off by default; with it off, login works
 * exactly as before.
 */
export const isDemoMode = process.env.NEXT_PUBLIC_DASHBOARD_DEMO === "true";

export const demoUser = {
  _id: "demo-admin",
  firstName: "Demo",
  lastName: "Admin",
  email: "demo@windzard.local",
  userType: "employer",
  role: "admin",
  isActive: true,
};
