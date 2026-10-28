/**
 * Which boxes on the user form actually block a save — as the legacy form did.
 *
 * The two apps marked and enforced different things, and the new form had
 * collapsed the two into one flag.
 *
 * Legacy `UserForm.js`, of its 70 `Form.Item`s:
 *   - 16 carried `rules={[{ required: true }]}` and were VALIDATED;
 *   - 49 carried the bare `required` prop, which in antd draws the asterisk
 *     and validates NOTHING — `<Form.Item required label="Employee Code"
 *     name="userCode">` is one of them;
 *   - 5 were unmarked.
 *
 * The blueprint's own audit says the same thing: "Validation is `required`
 * only, often not enforced." Ledger #49 then says which flags win when the
 * create and edit forms disagree — "default is the create form's flags" — and
 * is still marked Decision needed.
 *
 * The new form had `required: true` on most fields and used that single flag
 * for both the asterisk and the validation, so every asterisk blocked the
 * save. Creating a user meant filling in religion, blood group, spouse name
 * and both parents' names first.
 *
 * So the asterisks stay where legacy put them, and this is the list of fields
 * that actually stop a submit. `isRequired` in user-form.tsx consults it, and
 * keeps the edit-time leniency it already had: a legacy record whose field is
 * empty is not forced to gain a value.
 *
 * Nothing here relaxes the API or the model: `userWriteSchema` builds every
 * form field as `fieldSchema(kind, false).optional()`, so the server never
 * required any of them.
 */

/**
 * The four the legacy form genuinely validated.
 *
 * All API-backed pickers, and all four already carry `required: true` in
 * fields.ts, so nothing about how they look changes — only that they are the
 * ones that mean it. The legacy rules also covered the education and
 * previous-employment ROWS, which the repeater validates unconditionally in
 * user-form.tsx exactly as legacy did, so they need no entry here.
 */
export const LEGACY_ENFORCED = ["workLocation", "department", "designation", "signedBy"] as const;

/**
 * Enforced regardless of the legacy form, because the server would refuse it.
 *
 * `password` is `required: true` on the model with no default, so a create
 * without one is rejected by Mongoose. `email` is checked by the route itself:
 * "Email and password are required", a 400 (route.ts:70).
 *
 * Legacy validated neither, and failed the same way — with a refusal from the
 * API carrying a message attached to no field. Reproducing that would be
 * matching a bug rather than a rule, so both are checked on the box instead.
 *
 * `userType` and `userCode` are also `required` on the model but carry
 * defaults, so a blank one is filled in rather than refused.
 */
export const SERVER_ENFORCED = ["password", "email"] as const;

/**
 * Enforced because leaving them blank quietly breaks the person's record.
 *
 * Neither is refused by the server, so nothing would go wrong at save time —
 * the damage shows up later, somewhere else:
 *
 *   firstName     `fullName()` falls back to "Unassigned", so the person
 *                 appears under that name on every screen that lists people.
 *   activeStatus  `task-filters.tsx` offers only `activeStatus === "active"`
 *                 employees as assignees, and `services/users.ts` counts
 *                 anything else as inactive — so a blank one cannot be given
 *                 a task and does not show as active either.
 *
 *   userCode      the employee identifier every screen and payslip refers to.
 *                 It is only here now that it means something: the create
 *                 route used to overwrite whatever was typed with a generated
 *                 code, so requiring it would have forced somebody to fill a
 *                 box whose value was thrown away. The route keeps the typed
 *                 code now, and the generated one remains the fallback — which
 *                 the public sign-up still needs, since it collects no code at
 *                 all. Leaving the box blank on the admin form would hand a
 *                 person a code like "e031d30" instead of the company's own
 *                 scheme, and nothing afterwards would flag it.
 *
 * `mobileNumber` and `joinedDate` are NOT here: nothing was found that changes
 * behaviour when they are blank, so they stay marked and optional like the
 * rest.
 */
export const APP_ENFORCED = ["firstName", "activeStatus", "userCode"] as const;

const ENFORCED = new Set<string>([...LEGACY_ENFORCED, ...SERVER_ENFORCED, ...APP_ENFORCED]);

/** Does leaving this field empty stop the form being submitted? */
export const isEnforcedField = (name: string): boolean => ENFORCED.has(name);
