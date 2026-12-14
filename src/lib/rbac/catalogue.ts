/*
 * RBAC module catalogue — the ONLY list of modules and the actions each one
 * supports (RBAC blueprint §3, §4, adapted to Windzard).
 *
 * Safe on both sides of the wire, like src/lib/upload-limits.ts: no server
 * imports, no secrets. The server validates every stored grant against this
 * list and the browser draws the role-editor grid from it, so the two can
 * never disagree about what a module can do.
 *
 * The database stores grants, never module definitions. A grant for a module
 * or action that is not in here is rejected on save and ignored on read.
 *
 * Adapted from the generic blueprint:
 *  - Only the actions this app actually has a use for. The blueprint's
 *    `import`, `run`, `lock` and `publish` have no screen or endpoint here;
 *    add them back when a module needs one.
 *  - Modules that do not exist in Windzard (payroll runs, salary structures,
 *    statutory, shifts, appraisals, onboarding, team approvals) are left out.
 *    Adding a module later = one entry here + one row in default-matrix.ts.
 *  - Windzard-only modules are added: tasks, sales tasks, letters, notices,
 *    and their master data.
 */

export const ACTIONS = ["view", "create", "edit", "delete", "approve", "export"] as const;
export type Action = (typeof ACTIONS)[number];

export const ACTION_LABELS: Record<Action, string> = {
  view: "View",
  create: "Create",
  edit: "Edit",
  delete: "Delete",
  approve: "Approve",
  export: "Export",
};

export type ModuleDef = {
  key: string;
  group: string;
  name: string;
  /** What the module covers, shown under its name in the role editor. */
  description: string;
  actions: readonly Action[];
  /** Granting or removing anything on it needs a reason in the audit (rule R8). */
  sensitive: boolean;
  /**
   * Self-service: only ever touches the caller's own record; the owner always
   * comes from the session, never from the request (blueprint §6.3).
   */
  selfService?: boolean;
};

const CRUD = ["view", "create", "edit", "delete"] as const satisfies readonly Action[];
const CRUD_X = ["view", "create", "edit", "delete", "export"] as const satisfies readonly Action[];

export const MODULES = [
  // ── People ────────────────────────────────────────────────────────────
  { key: "HR-DIR", group: "People", name: "People directory", description: "Names, photos, designation and department of everyone", actions: ["view"], sensitive: false },
  { key: "HR-EMP", group: "People", name: "Employee records", description: "The full user record: personal, job and identity details", actions: CRUD_X, sensitive: true },
  { key: "HR-PAY", group: "People", name: "Salary & bank details", description: "Salary components, CTC and bank fields on the user record", actions: ["view", "edit"], sensitive: true },
  { key: "HR-DOC", group: "People", name: "Employee documents", description: "PAN, Aadhaar and the document checklist", actions: CRUD, sensitive: true },

  // ── Organisation ──────────────────────────────────────────────────────
  { key: "HR-ORG", group: "Organisation", name: "Org structure", description: "Departments, designations, states and cities", actions: CRUD, sensitive: false },
  { key: "LV-POL", group: "Organisation", name: "Holidays", description: "The holiday calendar", actions: CRUD, sensitive: false },

  // ── Attendance & Leave ────────────────────────────────────────────────
  { key: "AT-ATT", group: "Attendance & Leave", name: "Attendance (all)", description: "Every employee's punch register and corrections", actions: CRUD_X, sensitive: false },
  { key: "LV-REQ", group: "Attendance & Leave", name: "Leave requests (all)", description: "Every employee's leave requests; raise one for anyone, approve or reject", actions: ["view", "create", "edit", "delete", "approve", "export"], sensitive: false },

  // ── Payslips & Letters ────────────────────────────────────────────────
  { key: "PY-PSL", group: "Payslips & Letters", name: "Payslips (all)", description: "Every employee's payslips", actions: CRUD_X, sensitive: true },
  { key: "PY-REQ", group: "Payslips & Letters", name: "Payslip requests (all)", description: "Every employee's payslip requests; raise one for anyone, decide them", actions: ["view", "create", "edit", "delete", "approve", "export"], sensitive: false },
  { key: "LT-TPL", group: "Payslips & Letters", name: "Letter templates", description: "Letter wording, design and letterheads", actions: CRUD, sensitive: false },
  { key: "LT-ISS", group: "Payslips & Letters", name: "Letters", description: "Internship and employee letters, and issued snapshots", actions: CRUD_X, sensitive: true },

  // ── Tasks ─────────────────────────────────────────────────────────────
  { key: "TK-TSK", group: "Tasks", name: "Tasks (all)", description: "Every recruitment task; assign to anyone", actions: CRUD_X, sensitive: false },
  { key: "TK-MST", group: "Tasks", name: "Task master data", description: "Experiences and task statuses", actions: CRUD, sensitive: false },

  // ── Sales ─────────────────────────────────────────────────────────────
  { key: "SL-TSK", group: "Sales", name: "Sales tasks (all)", description: "Every sales task; assign to anyone", actions: CRUD_X, sensitive: false },
  { key: "SL-MST", group: "Sales", name: "Sales master data", description: "Sales statuses and clients", actions: CRUD, sensitive: false },

  // ── Recruitment ───────────────────────────────────────────────────────
  { key: "RC-JOB", group: "Recruitment", name: "Job postings", description: "Postings and their public apply links", actions: CRUD, sensitive: false },
  { key: "RC-CAN", group: "Recruitment", name: "Applicants", description: "Applications per posting and their status", actions: ["view", "edit", "delete", "export"], sensitive: false },

  // ── Communication ─────────────────────────────────────────────────────
  { key: "CM-NTC", group: "Communication", name: "Notices & events", description: "Manage company notices and events (everyone reads them on the dashboard)", actions: CRUD, sensitive: false },

  // ── Self-service ──────────────────────────────────────────────────────
  { key: "SS-PRF", group: "Self-service", name: "My profile", description: "Own profile; edit name, email, mobile and address only", actions: ["view", "edit"], sensitive: false, selfService: true },
  { key: "SS-ATT", group: "Self-service", name: "My attendance", description: "Own punch card and attendance", actions: ["view", "create"], sensitive: false, selfService: true },
  { key: "SS-LV", group: "Self-service", name: "My leave", description: "Own leave requests; edit or delete while undecided", actions: CRUD, sensitive: false, selfService: true },
  { key: "SS-PSL", group: "Self-service", name: "My payslips", description: "Own payslips and payslip requests", actions: CRUD, sensitive: false, selfService: true },
  { key: "SS-TSK", group: "Self-service", name: "My tasks", description: "Tasks assigned to me; add my own", actions: ["view", "create", "edit"], sensitive: false, selfService: true },
  { key: "SS-SLS", group: "Self-service", name: "My sales tasks", description: "Sales tasks assigned to me", actions: ["view", "edit"], sensitive: false, selfService: true },
  { key: "SS-LTR", group: "Self-service", name: "My letters", description: "Own issued letters", actions: ["view"], sensitive: false, selfService: true },

  // ── Administration ────────────────────────────────────────────────────
  { key: "AD-ROL", group: "Administration", name: "Roles & permissions", description: "This roles editor", actions: CRUD, sensitive: true },
  { key: "AD-USR", group: "Administration", name: "Users & access", description: "Activate, deactivate, assign roles, switch user", actions: CRUD, sensitive: true },
  { key: "AD-AUD", group: "Administration", name: "Audit log", description: "Every role, permission and assignment change", actions: ["view", "export"], sensitive: false },
] as const satisfies readonly ModuleDef[];

export type ModuleKey = (typeof MODULES)[number]["key"];

/** { "LV-REQ": ["view", "approve"], … } — the wire and storage shape of a role's matrix. */
export type Grants = Partial<Record<ModuleKey, Action[]>>;

const BY_KEY = new Map<string, ModuleDef>(MODULES.map((m) => [m.key, m]));

export const MODULE_GROUPS: string[] = [...new Set(MODULES.map((m) => m.group))];

export const getModule = (key: string): ModuleDef | undefined => BY_KEY.get(key);

export const isModuleKey = (key: string): key is ModuleKey => BY_KEY.has(key);

export const isAction = (action: string): action is Action => (ACTIONS as readonly string[]).includes(action);

export const supports = (moduleKey: string, action: string): boolean =>
  getModule(moduleKey)?.actions.includes(action as Action) ?? false;

/** Every supported (module, action) pair: what the built-in Admin role holds. */
export function allGrants(): Grants {
  const grants: Grants = {};
  for (const m of MODULES) grants[m.key] = [...m.actions];
  return grants;
}

export class GrantError extends Error {
  code: "UNKNOWN_MODULE" | "UNSUPPORTED_ACTION";
  details: { module: string; action?: string };
  constructor(code: GrantError["code"], details: GrantError["details"]) {
    super(
      code === "UNKNOWN_MODULE"
        ? `Unknown module "${details.module}".`
        : `"${details.action}" is not supported on ${getModule(details.module)?.name ?? details.module}.`
    );
    this.code = code;
    this.details = details;
  }
}

/**
 * Validates and normalises a matrix someone is SAVING (strict).
 *  - an unknown module or unsupported action throws (rule R3);
 *  - any action implies `view` (rule A1 / R2);
 *  - an empty row is dropped; actions come back in catalogue order, de-duplicated.
 */
export function normaliseGrants(input: Record<string, readonly string[]>): Grants {
  const out: Grants = {};
  for (const [moduleKey, actions] of Object.entries(input)) {
    const def = getModule(moduleKey);
    if (!def) throw new GrantError("UNKNOWN_MODULE", { module: moduleKey });
    for (const action of actions) {
      if (!def.actions.includes(action as Action)) {
        throw new GrantError("UNSUPPORTED_ACTION", { module: moduleKey, action });
      }
    }
    if (actions.length === 0) continue;
    const wanted = new Set<string>([...actions, "view"]);
    out[moduleKey as ModuleKey] = def.actions.filter((a) => wanted.has(a));
  }
  return out;
}

/** One stored grant: how a role's matrix is kept in MongoDB (`roles.permissions`). */
export type GrantPair = { module: string; action: string };

/** Grants → stored pairs, in catalogue order (stable, so diffs and audits stay readable). */
export function grantsToPairs(grants: Grants): GrantPair[] {
  const pairs: GrantPair[] = [];
  for (const m of MODULES) {
    const actions = grants[m.key];
    if (!actions) continue;
    for (const a of m.actions) if (actions.includes(a)) pairs.push({ module: m.key, action: a });
  }
  return pairs;
}

/** Stored pairs → grants, dropping anything no longer in the catalogue. */
export function pairsToGrants(pairs: readonly GrantPair[] | null | undefined): Grants {
  const raw: Record<string, string[]> = {};
  for (const { module, action } of pairs ?? []) (raw[module] ??= []).push(action);
  return intersectCatalogue(raw);
}

/**
 * Trims a matrix someone is READING (lenient): grants for modules or actions
 * no longer in the catalogue are dropped silently (blueprint §6.1 "∩ catalogue"),
 * so removing a module from code never breaks a stored role.
 */
export function intersectCatalogue(input: Record<string, readonly string[]>): Grants {
  const out: Grants = {};
  for (const [moduleKey, actions] of Object.entries(input)) {
    const def = getModule(moduleKey);
    if (!def) continue;
    const kept = def.actions.filter((a) => actions.includes(a));
    if (kept.length) out[moduleKey as ModuleKey] = kept;
  }
  return out;
}
