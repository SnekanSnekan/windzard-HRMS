import type { ReactNode } from "react";

import type { DateRule } from "@/fields/date-rules";
import type { FieldKind } from "@/fields/kinds";
import type { SessionUser } from "@/queries/dashboard";
import type { TableColumn } from "@/ui/data-table";
import type { SelectOption } from "@/ui/form-controls";
import type { Doc } from "./use-resource";
import type { AccessLike, Perm } from "@/lib/rbac/can";
import type { Action, ModuleKey } from "@/lib/rbac/catalogue";

/** string for every kind except multiselect/files, which hold string[] */
export type FormValue = string | string[];
export type FormValues = Record<string, FormValue>;

/** Read one value as a string (array kinds are joined) */
export const str = (value: FormValue | undefined) => (Array.isArray(value) ? value.join(",") : (value ?? ""));

export type OptionSource = {
  /** API list to read options from (shares the cache with that resource's page) */
  endpoint: string;
  value: (doc: Doc) => string;
  label: (doc: Doc) => string;
  /** keep only some documents (e.g. active employees) */
  filter?: (doc: Doc) => boolean;
  /**
   * The only fields this picker reads. The request then asks the API for just
   * those, instead of pulling every column of every row — a user document
   * carries fifty-odd fields and a picker needs two of them.
   */
  fields?: string[];
};

/**
 * Who is looking at the screen (LayoutProvider's current user) and what they
 * may do (RBAC blueprint §10). Screens decide with `can` / `canAny`, never
 * with the user type; the server re-checks every call regardless.
 */
export type Session = {
  user: SessionUser;
  access: AccessLike | null;
  can: (module: ModuleKey, action: Action) => boolean;
  canAny: (perms: readonly Perm[]) => boolean;
};

export type FieldConfig = {
  name: string;
  /** Label carried byte-for-byte from the legacy form (ICPR) */
  label: string;
  kind: FieldKind;
  required?: boolean;
  requiredMessage?: string;
  placeholder?: string;
  /** select/multiselect options from an API list */
  options?: OptionSource;
  /**
   * select only: an "Add …" button under the options that creates one in a
   * popup and picks it (src/features/master-data/quick-add.tsx). A key rather
   * than the config itself, so field lists the server reads stay UI-free.
   */
  quickAdd?: "states" | "cities" | "departments" | "designations" | "experiences" | "status" | "clients" | "salesStatus";
  /** select/multiselect options fixed in the legacy form */
  choices?: SelectOption[];
  /** Grid width out of 12 (legacy antd Col span) */
  span?: 3 | 4 | 6 | 8 | 12;
  multiline?: boolean;
  /** textarea rows (legacy TextArea rows) */
  rows?: number;
  /** files: verbatim Upload.Dragger text */
  prompt?: string;
  /** files kind only: which storage module the uploads belong to. */
  module?: import("@/lib/uploads").StorageModule;
  /** files: single file only */
  single?: boolean;
  /** hide the field for some values or users (e.g. admin-only fields) */
  hidden?: (values: FormValues, session: Session) => boolean;
  disabled?: boolean;
  /** date and datetime fields: no past dates, end after start */
  dateRule?: DateRule;
  /** text shown under the field */
  hint?: string;
  /** only in the Add form (an edit changes one record) */
  createOnly?: boolean;
};

/**
 * One config per CRUD screen. Strings marked "verbatim" are carried from the
 * legacy screen byte-for-byte, typos and double spaces included.
 */
export type ResourceConfig<T extends Doc = Doc> = {
  endpoint: string;
  /** Page title (the sidebar label) */
  title: string;
  description?: string;
  /** verbatim "Add …" button label */
  addLabel: string;
  /** verbatim modal titles */
  modalTitle: { create: string; update: string };
  modalSize?: "md" | "lg" | "xl";
  columns: TableColumn<T>[];
  fields: FieldConfig[];
  searchPlaceholder?: string;
  /** Record → form values (default: string fields as-is, populated refs → their _id) */
  toFormValues?: (record: T) => FormValues;
  /** Form values → request body; the default is the values plus `_id` on update */
  toPayload?: (values: FormValues, record: T | null, session: Session) => Record<string, unknown> | Promise<Record<string, unknown>>;
  /**
   * Add: turn the form into several request bodies, POSTed one by one (e.g.
   * a holiday range, saved as one holiday per day). One body is a normal create.
   */
  createMany?: (values: FormValues, session: Session) => Record<string, unknown>[];
  /** GET path for the list when it differs from `endpoint` (mutations always use `endpoint`) */
  listEndpoint?: string | ((session: Session) => string);
  /**
   * Let the API do the search, sorting and paging instead of the browser.
   * Only for endpoints that accept q / sort / page / limit and answer with a
   * `total`; a screen that filters its own rows (selectRows) must stay client-side.
   */
  server?: boolean;
  /**
   * Dropdown filters shown above the table, on top of the search box.
   *
   * For a column whose values are a short fixed set — an approval status, a
   * state — where typing into the search box is the wrong instrument: the
   * screen shows "Approved" while the record stores "yes", so no amount of
   * free text finds it. Each filter goes into the URL under its own `key` and
   * is sent to the API as that query parameter, which the resource's route
   * reads through its own `filters`.
   *
   * Server-driven screens only: a client-side list is already filtered in the
   * browser by the search box.
   */
  selectFilters?: {
    key: string;
    label: string;
    placeholder?: string;
    /** a short fixed set of choices ... */
    choices?: { value: string; label: string }[];
    /** ...or read from an API list, as a select field's `options` (e.g. departments) */
    options?: OptionSource;
  }[];
  /** narrow the list for this user (e.g. employees see their own requests) */
  selectRows?: (rows: T[], session: Session) => T[];
  /**
   * The RBAC module the screen's records belong to. With it, the Add / Edit /
   * Delete buttons follow that module's create / edit / delete permission;
   * `can` below can still narrow (or widen) them for screens with a
   * self-service twin.
   */
  module?: ModuleKey;
  /** which buttons this user gets (default: from `module`, else all) */
  can?: (session: Session) => { create?: boolean; update?: boolean; delete?: boolean };
  /**
   * Per-ROW delete permission, applied on top of `can().delete`.
   *
   * `can()` sees only the session, which is enough while a permission is purely
   * role-based. The leave and payslip screens are not: an employee may delete
   * their own request while it is In Processing and not after, so the answer
   * differs row by row. Returning false hides that row's button; the server
   * enforces the same rule regardless (src/server/crud/resource-route.ts).
   */
  canDeleteRow?: (row: T, session: Session) => boolean;
  /** extra per-row buttons, rendered before Edit/Delete */
  rowActions?: (row: T, session: Session) => ReactNode;
  /**
   * Bulk actions: when this returns something for the session, the table gets
   * a checkbox column and these controls show in the page header while rows
   * are ticked (the Tasks page's "Edit Selected" pattern). `clear` unticks
   * every row, for after a successful action.
   */
  bulkActions?: (selected: T[], session: Session, clear: () => void) => ReactNode;
  /** Who gets the checkbox column at all; without it, nobody (default). */
  canSelect?: (session: Session) => boolean;
  /** extra header buttons, rendered before "Add …" */
  headerActions?: (session: Session) => ReactNode;
  /** content between the header and the table (stats, filters) */
  above?: (rows: T[], session: Session) => ReactNode;
  /** verbatim delete confirm (shared legacy default below) */
  deleteConfirm?: { title: string; okText: string; cancelText: string };
  emptyText?: ReactNode;
};

export const legacyDeleteConfirm = {
  title: "Are you sure you want to delete this record?",
  okText: "Yes",
  cancelText: "No",
};
