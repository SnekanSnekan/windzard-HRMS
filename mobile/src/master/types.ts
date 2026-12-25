import type { IconName } from '../components/icon';

// One config per master-data screen, read from the web's src/features/master-data/configs.tsx
// and src/features/notices-events/configs.tsx. The shared CRUD routes (src/server/crud/
// resource-route.ts) answer the same way for all of them:
//
//   GET    {endpoint}?page&limit&q&sort   → { data: Row[], message, total, page, limit }
//   POST   {endpoint}            { ...values }        → { data, message }
//   PUT    {endpoint}            { _id, ...values }   → { data, message }
//   DELETE {endpoint}/{id}                            → { message }
//
// Permissions are the module's view / create / edit / delete (route-permissions.ts).

export type Row = Record<string, unknown> & { _id: string };

export type FieldKind = 'text' | 'multiline' | 'email' | 'phone' | 'pincode' | 'select' | 'multiselect' | 'datetime' | 'date';

export type OptionSource = {
  endpoint: string;
  value: (doc: Row) => string;
  label: (doc: Row) => string;
};

export type Field = {
  name: string;
  label: string;
  kind: FieldKind;
  required?: boolean;
  placeholder?: string;
  options?: OptionSource;
  /** An "Add …" button under the choices, opening this master-data screen's create form. */
  quickAdd?: () => MasterConfig;
  /** datetime / date: refuse a past date, as the web's dateRule.notPast */
  notPast?: boolean;
  /** Shown only when adding (an edit changes one record). */
  createOnly?: boolean;
  /** date: not before the day of this other field */
  notBefore?: string;
};

export type Values = Record<string, string | string[]>;

export type MasterConfig = {
  endpoint: string;
  /** RBAC module key, e.g. "HR-ORG" */
  module: string;
  title: string;
  subtitle?: string;
  icon: IconName;
  modalTitle: { create: string; update: string };
  searchPlaceholder?: string;
  /** Server sort, e.g. "name" (an allowed sortFields key) */
  sort?: string;
  fields: Field[];
  rowTitle: (row: Row) => string;
  rowSubtitle?: (row: Row) => string | undefined;
  rowMeta?: (row: Row) => string | undefined;
  /** Record → form values (default: each field's own key; refs become ids). */
  toFormValues?: (row: Row) => Values;
  /** Form values → request body (default: the values as they are). */
  toPayload?: (values: Values) => Record<string, unknown>;
  /** Create: turn the form into several request bodies (one POST each), e.g. one holiday per day. */
  createMany?: (values: Values) => Record<string, unknown>[];
  /** Other query keys that show this data (home cards, calendars): invalidated after a write. */
  alsoInvalidate?: readonly (readonly unknown[])[];
};
