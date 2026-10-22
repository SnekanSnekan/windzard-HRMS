/**
 * Frontend-only demo mode: the app runs on in-memory mock data, with no MongoDB
 * and no real authentication.
 *
 * - `isDemoMode` is OFF unless NEXT_PUBLIC_DASHBOARD_DEMO is exactly "true". It
 *   is opt-in on purpose: the flag is a NEXT_PUBLIC_ one, so it is inlined at
 *   BUILD time, and a deploy that forgot to set it used to come up serving mock
 *   data with a demo admin anyone could sign in as. Forgetting it now gives the
 *   real backend, which is the safe way round. A demo deployment sets
 *   NEXT_PUBLIC_DASHBOARD_DEMO=true in its build environment.
 * - A demo session is chosen on the login page ("Demo Admin" / "Demo User"). It
 *   is stored twice, on purpose: in localStorage (what the pages read) and in the
 *   `wz_demo` cookie (what the proxy reads, since it cannot see localStorage).
 *   Each one restores the other, so a refresh or a cleared half never leaves the
 *   proxy and the page disagreeing. The cookie carries only the role name,
 *   never a credential, and is never sent to an API.
 *
 * Plain TypeScript with no browser-only imports, so proxy.ts (server runtime)
 * can import it.
 */
export const isDemoMode = process.env.NEXT_PUBLIC_DASHBOARD_DEMO === "true";

export const DEMO_SESSION_KEY = "wz-demo-session";
export const DEMO_COOKIE = "wz_demo";

export type DemoRole = "admin" | "employee";

export type DemoUser = {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  userType: string;
  role: string;
  isActive: boolean;
  mobileNumber: string;
  address: string;
};

export type DemoAccount = {
  role: DemoRole;
  label: string;
  description: string;
  email: string;
  password: string;
  user: DemoUser;
};

export const demoAccounts: DemoAccount[] = [
  {
    role: "admin",
    label: "Demo Admin",
    description: "Full admin menu and every screen",
    email: "admin@demo.com",
    password: "Admin@123",
    user: {
      _id: "demo-admin",
      firstName: "Demo",
      lastName: "Admin",
      email: "admin@demo.com",
      userType: "employer",
      role: "admin",
      isActive: true,
      mobileNumber: "9840012345",
      address: "Windzard Technologies, Chennai",
    },
  },
  {
    role: "employee",
    label: "Demo User",
    description: "Employee menu: tasks, leave and payslip requests",
    email: "employee@demo.com",
    password: "Employee@123",
    user: {
      _id: "u-arun",
      firstName: "Arun",
      lastName: "Kumar",
      email: "employee@demo.com",
      userType: "employee",
      role: "employee",
      isActive: true,
      mobileNumber: "9884012345",
      address: "Windzard Technologies, Chennai",
    },
  },
];

/** True only for a known role name, so a junk cookie value can never count as a session. */
export const isDemoRole = (value: unknown): value is DemoRole =>
  demoAccounts.some((account) => account.role === value);

/** The demo account matching a login attempt (case-insensitive email), or null. */
export function findDemoAccount(email: string, password: string): DemoAccount | null {
  const wanted = String(email ?? "").trim().toLowerCase();
  return demoAccounts.find((account) => account.email === wanted && account.password === password) ?? null;
}

const cookieRole = (): string | null => {
  const match = document.cookie.split("; ").find((part) => part.startsWith(`${DEMO_COOKIE}=`));
  return match ? decodeURIComponent(match.slice(DEMO_COOKIE.length + 1)) : null;
};

const writeCookie = (role: DemoRole) => {
  document.cookie = `${DEMO_COOKIE}=${role}; path=/; SameSite=Lax; max-age=${60 * 60 * 24 * 30}`;
};

/**
 * The signed-in demo account (browser only). localStorage wins; if only the
 * cookie survived, the session is restored from it, and vice versa, so both
 * stay in step.
 */
export function readDemoAccount(): DemoAccount | null {
  /*
   * Outside a demo build there is no demo session, whatever the browser holds.
   * The cookie and the localStorage key are both things a visitor can write
   * themselves, so honouring them in a real deployment would hand anyone the
   * admin shell (and switch the app onto mock data) without a login.
   */
  if (!isDemoMode) return null;
  if (typeof window === "undefined") return null;
  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem(DEMO_SESSION_KEY);
  } catch {
    // storage blocked: fall through to the cookie
  }
  const cookie = cookieRole();
  const role = isDemoRole(stored) ? stored : isDemoRole(cookie) ? cookie : null;
  if (!role) return null;

  if (stored !== role) {
    try {
      window.localStorage.setItem(DEMO_SESSION_KEY, role);
    } catch {}
  }
  if (cookie !== role) writeCookie(role);
  return demoAccounts.find((account) => account.role === role) ?? null;
}

export function startDemoSession(account: DemoAccount) {
  try {
    window.localStorage.setItem(DEMO_SESSION_KEY, account.role);
  } catch {}
  writeCookie(account.role);
}

export function endDemoSession() {
  try {
    window.localStorage.removeItem(DEMO_SESSION_KEY);
  } catch {}
  document.cookie = `${DEMO_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
}

/** True while mock data should answer API calls (demo mode, or a demo session). */
export const isDemoActive = () => isDemoMode || readDemoAccount() !== null;
