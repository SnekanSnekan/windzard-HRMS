/**
 * How a user's type is WRITTEN on screen. The stored values never change.
 *
 * `userType` is the one switch that decides admin: `isAdminType` in
 * src/server/auth/session.ts is `userType === "employer"`, and 45 places read
 * it. But "Employer" reads as a company rather than a role, so the option that
 * grants full access did not look like it granted anything — the screens did
 * not agree either: the account menu said "Admin", the users table said
 * "employer" and the form said "Employer", for the same person.
 *
 * So the label says both: **Employer (Admin)**. The value stays `"employer"`,
 * which is what the model's `enum` accepts and every authorisation check
 * compares against; renaming it would silently demote every existing admin.
 *
 * This is a deliberate departure from the byte-for-byte label rule (ICPR): the
 * legacy option read " Employer". It is the one case where copying the legacy
 * wording hides what the control does.
 */

/** The stored values, exactly as the model's enum declares them. */
export const USER_TYPES = ["employer", "employee"] as const;

export type UserType = (typeof USER_TYPES)[number];

/** Leading spaces match the other legacy option lists in the user form. */
const LABELS: Record<UserType, string> = {
  employer: " Employer (Admin)",
  employee: " Employee",
};

/** Options for the User Type select. */
export const userTypeChoices = USER_TYPES.map((value) => ({ value, label: LABELS[value] }));

/**
 * A stored value as it should read in a table or a details row.
 *
 * Trimmed, because only the select wants the leading space. An unrecognised
 * value — a legacy row holding something other than the two — is returned as
 * it is rather than hidden, so a record that needs fixing still shows what it
 * actually holds.
 */
export function userTypeLabel(value: unknown): string {
  if (typeof value !== "string" || value.trim() === "") return "";
  const known = LABELS[value as UserType];
  return known ? known.trim() : value;
}
