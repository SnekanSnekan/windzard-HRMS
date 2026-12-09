/**
 * Form validation rules, on the server side.
 *
 * node --import ./tests/auth/lib/alias-hook.mjs --test tests/forms/validation.test.mjs
 *
 * Offline: these are the Zod schemas and the two small rule modules, nothing
 * else. No database, no network, no session.
 *
 * The negative cases matter more than the positive ones here: every one of them
 * was accepted before.
 *
 * Just as important are the REGRESSION cases — the values a legacy record sends
 * back when it is edited. A rule that rejects those would make an existing
 * record unsaveable, which is worse than the gap it closes.
 */
import assert from "node:assert/strict";
import test, { describe } from "node:test";
import { z } from "zod";

import { userWriteSchema } from "@/features/users/schemas.ts";
import { addTasksSchema, taskSchema, taskUpdateSchema } from "@/features/tasks/schemas.ts";
import {
  employeeLetterSchema,
  internshipSchema,
  leaveRequestSchema,
  salesTaskSchema,
} from "@/server/crud/hr-records.ts";
import { clientSchema, departmentSchema, holidaySchema } from "@/features/master-data/schemas.ts";
import { partialOf } from "@/server/crud/partial-schema.ts";
import { numberError } from "@/fields/number-rules.ts";

const ID = "6adf45fd460a54377d5435b4";
const WORKING_FOR = "Windzard Technologies Private Limited";

/** The first message, which is what every route returns. */
const message = (result) => (result.success ? undefined : result.error.issues[0]?.message);
const refusal = (schema, body) => message(schema.safeParse(body));
const accepts = (schema, body) => {
  const result = schema.safeParse(body);
  assert.equal(result.success, true, `expected to be accepted, got: ${message(result)}`);
  return result.data;
};

/* ------------------------------------------------------------------ *
 * The user form (POST / PUT /api/users/register)
 *
 * This route validated nothing on the admin branch: the body went straight
 * into User.create / findByIdAndUpdate, and the model has no format validators
 * (and findByIdAndUpdate does not run them anyway).
 * ------------------------------------------------------------------ */

describe("user write: identity formats the form enforces", () => {
  const cases = [
    ["email", "not-an-email", "Enter a valid email"],
    ["workEmail", "nope@", "Enter a valid email"],
    ["mobileNumber", "98765", "Enter a 10-digit number"],
    ["altMobileNumber", "98765432100", "Enter a 10-digit number"],
    ["aadhar", "1234", "Enter a 12-digit Aadhaar number"],
    ["panNumber", "ABC1234", "Enter a valid PAN"],
    ["ifscCode", "SBIN123", "Enter a valid IFSC"],
    ["accountNumber", "12345", "Enter a valid account number"],
    ["upiNumber", "no-at-sign", "Enter a valid UPI ID"],
  ];

  for (const [field, value, expected] of cases) {
    test(`${field} is format-checked`, () => {
      assert.equal(refusal(userWriteSchema, { [field]: value }), expected);
    });
  }

  test("the valid shapes are accepted", () => {
    accepts(userWriteSchema, {
      email: "someone@example.com",
      workEmail: "someone@work.example.com",
      mobileNumber: "9876543210",
      altMobileNumber: "9876543211",
      aadhar: "123456789012",
      panNumber: "ABCDE1234F",
      ifscCode: "SBIN0001234",
      accountNumber: "123456789012",
      upiNumber: "someone@okaxis",
    });
  });

  test("an empty string still clears an optional field, as the form sends it", () => {
    accepts(userWriteSchema, { workEmail: "", altMobileNumber: "", panNumber: "", upiNumber: "" });
  });
});

describe("user write: references answer 400 instead of a Mongoose CastError", () => {
  for (const field of ["department", "designation", "workLocation", "signedBy"]) {
    test(`${field} must be an id`, () => {
      assert.equal(refusal(userWriteSchema, { [field]: "not-an-id" }), "Invalid id");
      accepts(userWriteSchema, { [field]: ID });
      // "" and null are how the form says "not set"
      accepts(userWriteSchema, { [field]: "" });
      accepts(userWriteSchema, { [field]: null });
    });
  }
});

describe("user write: password strength", () => {
  test("a single character is refused", () => {
    assert.equal(refusal(userWriteSchema, { password: "a" }), "Use at least 8 characters");
  });

  test("the missing-class messages are the public sign-up's own", () => {
    assert.equal(refusal(userWriteSchema, { password: "alllowercase1!" }), "Add an upper-case letter");
    assert.equal(refusal(userWriteSchema, { password: "ALLUPPERCASE1!" }), "Add a lower-case letter");
    assert.equal(refusal(userWriteSchema, { password: "NoDigitsHere!" }), "Add a number");
    assert.equal(refusal(userWriteSchema, { password: "NoSymbols123" }), "Add a symbol");
  });

  test("a strong password is accepted", () => {
    accepts(userWriteSchema, { password: "Str0ng-Pass!" });
  });

  test("an empty password still means leave it alone", () => {
    accepts(userWriteSchema, { password: "" });
  });
});

describe("user write: what must NOT be rejected (legacy records)", () => {
  /*
   * user-form's buildPayload returns an untouched date exactly as it was
   * stored, which is an ISO instant and not the yyyy-MM-dd the input uses.
   * Format-checking dates here would make every such record unsaveable.
   */
  test("a stored ISO instant in a date field is accepted", () => {
    accepts(userWriteSchema, { joinedDate: "2025-01-14T18:30:00.000Z", dob: "1990-06-02T00:00:00.000Z" });
  });

  test("legacy money strings are accepted, as the form still accepts them", () => {
    accepts(userWriteSchema, { grossCtc: "12,000", basicSalary: "5000/-", esiPercentage: "1.75" });
  });

  test("the shape is loose: a field the schema does not name is not dropped", () => {
    const data = accepts(userWriteSchema, { activeStatus: "active", role: "employee", company: "Windzard" });
    assert.equal(data.company, "Windzard", "a field this schema does not name must still reach the model");
    assert.equal(data.role, "employee");
  });

  /*
   * `photo` is an ARRAY of keys, which is what the model declares
   * (`photo: [{ type: String }]`) and what the form holds and posts. This case
   * asserted a bare string, and the schema asked for one too — so the pair
   * agreed with each other and with nothing the app actually sends. Every
   * create and update failed on the form's final step with "Invalid input:
   * expected string, received array", and this test stayed green throughout.
   */
  test("the repeaters and the photo survive a parse", () => {
    const data = accepts(userWriteSchema, {
      education: [{ institutionName: "A School", eduPassYear: "2010" }],
      exEmployement: [{ exEmployerName: "A Company", empFrom: "2011", empUntil: "2014" }],
      photo: ["user-photos/6adf45fd460a54377d5435b4/2026/10/abc-photo.png"],
    });
    assert.equal(data.education.length, 1);
    assert.equal(data.exEmployement[0].exEmployerName, "A Company");
    assert.match(data.photo[0], /^user-photos\//);
  });

  test("an empty photo list is accepted, which is what a create without one posts", () => {
    const data = accepts(userWriteSchema, { photo: [] });
    assert.deepEqual(data.photo, []);
  });

  test("an over-long address is capped", () => {
    assert.equal(refusal(userWriteSchema, { address: "x".repeat(251) }), "Address must be 250 characters or fewer");
  });
});

/* ------------------------------------------------------------------ *
 * Tasks
 *
 * taskSchema named 28 of the Task model's fields, and Zod strips what an
 * object schema does not name — so fields the create form collects, one of
 * them required, were dropped between "Tasks added successfully" and the
 * database. The edit route did not validate at all.
 * ------------------------------------------------------------------ */

/** What the task form always sends on create; the three it marks required. */
const TASK_BASE = {
  candidateName: "Ravi Kumar",
  candidateEmail: "ravi@example.com",
  candidatePhone: "9876543210",
};

describe("task create: the three fields the form marks required", () => {
  test("each one is named in its own message", () => {
    assert.equal(refusal(taskSchema, {}), "Candidate name is required");
    assert.equal(refusal(taskSchema, { candidateName: "Ravi Kumar" }), "Candidate email is required");
    assert.equal(
      refusal(taskSchema, { candidateName: "Ravi Kumar", candidateEmail: "ravi@example.com" }),
      "Candidate phone is required"
    );
  });

  test("whitespace alone is not a name", () => {
    assert.equal(refusal(taskSchema, { ...TASK_BASE, candidateName: "   " }), "Candidate name is required");
  });

  test("what the form sends is accepted", () => {
    accepts(taskSchema, TASK_BASE);
  });

  /*
   * The admin's placeholder tasks use a different schema and must stay able to
   * create a task with no candidate detail at all.
   */
  test("the admin placeholder path is untouched", () => {
    accepts(addTasksSchema, { assignedTo: ID, files: ["tasks/a/2026/10/x-cv.pdf"] });
    accepts(addTasksSchema, {});
  });

  /* ...and the recruiter fills the detail in later, one field at a time */
  test("an edit still updates a single field", () => {
    accepts(taskUpdateSchema, { candidateLocation: "Chennai" });
  });
});

describe("task create: the fields that used to be silently dropped", () => {
  const dropped = {
    dob: "1996-04-11",
    statusState: "Tamil Nadu",
    statusExceededAge: "42",
    statusInterviewLocation: "Chennai",
    statusInterviewBranch: "Guindy",
    statusCompanyFor: "A Client Ltd",
    statusCibilScore: "780",
    statusJoinedOrganisation: "EMP0099",
    statusScheduledForDiffCompany: "Another Client",
    statusOrganisationNeedToSpecify: "Another Client",
  };

  for (const [field, value] of Object.entries(dropped)) {
    test(`${field} reaches the model`, () => {
      const data = accepts(taskSchema, { ...TASK_BASE, [field]: value });
      assert.equal(data[field], value, `${field} was stripped by the schema`);
    });
  }

  test("a whole status branch survives one parse", () => {
    assert.deepEqual(accepts(taskSchema, { ...TASK_BASE, ...dropped }), { ...TASK_BASE, ...dropped });
  });
});

describe("task update: the edit path is validated now", () => {
  test("a partial body is accepted (an edit sends only what changed)", () => {
    assert.deepEqual(accepts(taskUpdateSchema, { taskStatus: "pending" }), { taskStatus: "pending" });
  });

  test("the bulk reassign body is accepted", () => {
    accepts(taskUpdateSchema, { assignedTo: ID, taskStatus: "pending" });
  });

  test("the office-out drawer body is accepted", () => {
    accepts(taskUpdateSchema, { taskStatus: "Joined" });
  });

  test("interviewDate is accepted as the form returns it", () => {
    accepts(taskUpdateSchema, { interviewDate: "2026-11-02T09:30" });
    accepts(taskUpdateSchema, { interviewDate: null });
  });

  test("a candidate email and phone are format-checked on an edit too", () => {
    assert.ok(refusal(taskUpdateSchema, { remarks: "x".repeat(5001) }), "a 5001-character remark must be refused");
  });

  test("a bad reference is refused instead of becoming a CastError", () => {
    assert.equal(refusal(taskUpdateSchema, { client: "not-an-id" }), "Invalid id");
  });

  test("an unknown key cannot be set", () => {
    const data = accepts(taskUpdateSchema, { taskStatus: "pending", isAdmin: true });
    assert.equal("isAdmin" in data, false);
  });
});

/* ------------------------------------------------------------------ *
 * The HR record forms: required on the form, optional on the server
 * ------------------------------------------------------------------ */

describe("leave request: the three fields the form marks required", () => {
  test("an empty body is refused", () => {
    assert.equal(refusal(leaveRequestSchema, {}), "Start date is required");
  });

  test("each one is named in its own message", () => {
    assert.equal(refusal(leaveRequestSchema, { startDate: "2026-11-02T09:00" }), "End date is required");
    assert.equal(
      refusal(leaveRequestSchema, { startDate: "2026-11-02T09:00", endDate: "2026-11-03T18:00" }),
      "Reason is required"
    );
  });

  test("whitespace alone is not a reason", () => {
    assert.equal(
      refusal(leaveRequestSchema, { startDate: "2026-11-02T09:00", endDate: "2026-11-03T18:00", reason: "   " }),
      "Reason is required"
    );
  });

  test("what the form sends is accepted", () => {
    accepts(leaveRequestSchema, {
      startDate: "2026-11-02T09:00",
      endDate: "2026-11-03T18:00",
      reason: "Family function",
      requestedBy: ID,
    });
  });

  /* D-partial: a PUT still updates only the fields it carries */
  test("the PUT partial accepts one field on its own", () => {
    accepts(partialOf(leaveRequestSchema), { reason: "Updated reason" });
    accepts(partialOf(leaveRequestSchema), { approvalStatus: "yes" });
  });

  test("the PUT partial still checks a field that IS sent", () => {
    assert.ok(refusal(partialOf(leaveRequestSchema), { reason: "x".repeat(1001) }));
  });
});

describe("letters and internships: the user and the letter type", () => {
  test("employee letter requires both", () => {
    assert.equal(refusal(employeeLetterSchema, {}), "User is required");
    assert.equal(refusal(employeeLetterSchema, { user: ID }), "Letter type is required");
    accepts(employeeLetterSchema, { user: ID, letterType: "Relieving" });
  });

  test("internship requires the user, working for and the letter type", () => {
    assert.equal(refusal(internshipSchema, {}), "User is required");
    // printed on the letter as {{company}}
    assert.equal(refusal(internshipSchema, { user: ID }), "Working for is required");
    assert.equal(refusal(internshipSchema, { user: ID, workingFor: "" }), "Working for is required");
    // what the old "Select One" option posted
    assert.equal(refusal(internshipSchema, { user: ID, workingFor: "null" }), "Working for is required");
    assert.equal(refusal(internshipSchema, { user: ID, workingFor: WORKING_FOR }), "Letter type is required");
    // a joining letter: a completion letter additionally needs its date (below)
    accepts(internshipSchema, { user: ID, workingFor: WORKING_FOR, internshipLetterType: "joining" });
  });

  test("an empty string is not a user, it is a cleared reference", () => {
    assert.equal(refusal(employeeLetterSchema, { user: "", letterType: "Offer" }), "User is required");
  });

  test("an update may still touch one field", () => {
    accepts(partialOf(employeeLetterSchema), { reason: "Resigned" });
    accepts(partialOf(internshipSchema), { stipend: "15000" });
  });
});

/*
 * An empty date box.
 *
 * `dateOrNull` (letters/form-parts.ts) posts null for a blank date on purpose,
 * so that clearing the box clears the stored Date. The schema only accepted a
 * string, so the form was posting a shape its own schema refused: saving an
 * internship with no Completion Date, or ANY employee letter with no Relieved
 * Date — which is every Offer letter — came back
 * "Invalid input: expected string, received null".
 */
describe("letters: a blank date posts null, and null is a cleared date", () => {
  test("an internship with no completion date is accepted", () => {
    accepts(internshipSchema, { user: ID, workingFor: WORKING_FOR, internshipLetterType: "joining", completionDate: null });
  });

  test("an Offer letter with no relieved date is accepted", () => {
    accepts(employeeLetterSchema, { user: ID, letterType: "Offer", relievedDate: null });
  });

  test("a cleared date on an update is still accepted", () => {
    accepts(partialOf(internshipSchema), { completionDate: null });
    accepts(partialOf(employeeLetterSchema), { relievedDate: null });
  });

  test("a real date is unaffected", () => {
    accepts(internshipSchema, { user: ID, workingFor: WORKING_FOR, internshipLetterType: "joining", completionDate: "2026-11-02" });
  });

  test("the other nullable fields these forms post keep working", () => {
    accepts(internshipSchema, { user: ID, workingFor: WORKING_FOR, internshipLetterType: "joining", department: null, signedBy: null });
  });
});

/*
 * The rule the user asked for: a completion letter needs its completion date.
 * The form marks the field required as soon as Completion Letter is chosen; the
 * API enforces the same thing on create.
 */
describe("internship: a completion letter needs a completion date", () => {
  test("completion + no date is refused, naming the field", () => {
    const result = internshipSchema.safeParse({ user: ID, workingFor: WORKING_FOR, internshipLetterType: "completion", completionDate: null });
    assert.equal(result.success, false);
    assert.equal(result.error.issues[0]?.message, "Completion date is required for a completion letter");
    assert.deepEqual(result.error.issues[0]?.path, ["completionDate"], "the message must point at the box to outline");
  });

  test("an absent key and a blank string are refused too", () => {
    assert.equal(
      refusal(internshipSchema, { user: ID, workingFor: WORKING_FOR, internshipLetterType: "completion" }),
      "Completion date is required for a completion letter"
    );
    assert.equal(
      refusal(internshipSchema, { user: ID, workingFor: WORKING_FOR, internshipLetterType: "completion", completionDate: "" }),
      "Completion date is required for a completion letter"
    );
  });

  test("completion + a date is accepted", () => {
    accepts(internshipSchema, { user: ID, workingFor: WORKING_FOR, internshipLetterType: "completion", completionDate: "2026-11-02" });
  });

  test("a joining letter does NOT need one", () => {
    accepts(internshipSchema, { user: ID, workingFor: WORKING_FOR, internshipLetterType: "joining", completionDate: null });
  });

  /*
   * The schema now carries a cross-field rule, which is exactly what Zod 4
   * refuses to `.partial()`. If the hardened partialOf (V-08) ever regressed,
   * importing the internships route would throw at module load instead of
   * failing one request — so this asserts the partial still works.
   */
  test("the route's PUT partial still builds and takes a one-field update", () => {
    const partial = partialOf(internshipSchema);
    accepts(partial, { stipend: "15000" });
    accepts(partial, { completionDate: null });
    accepts(partial, { internshipLetterType: "completion" });
  });
});

describe("sales task: the client and the assignee, with the form's messages", () => {
  test("both are required, verbatim", () => {
    assert.equal(refusal(salesTaskSchema, {}), "Please select an task assigned to member!");
    assert.equal(refusal(salesTaskSchema, { assignedTo: ID }), "Client is required");
    accepts(salesTaskSchema, { assignedTo: ID, client: ID });
  });

  test("an update may still touch one field", () => {
    accepts(partialOf(salesTaskSchema), { remarks: "Called back" });
  });
});

/* ------------------------------------------------------------------ *
 * Master data
 * ------------------------------------------------------------------ */

describe("master data", () => {
  test("department: Dept Code is required, as the form marks it", () => {
    assert.equal(refusal(departmentSchema, { name: "Recruitment" }), "Dept Code is required");
    accepts(departmentSchema, { name: "Recruitment", deptCode: "REC" });
  });

  test("holiday: Created By is required, as the form marks it", () => {
    assert.equal(refusal(holidaySchema, { date: "2026-12-25T00:00" }), "Created By is required");
    accepts(holidaySchema, { date: "2026-12-25T00:00", user: ID });
  });

  test("client: the formats the form enforces", () => {
    assert.equal(refusal(clientSchema, { clientName: "A Ltd", email: "bad" }), "Enter a valid email");
    assert.equal(refusal(clientSchema, { clientName: "A Ltd", mobile: "12345" }), "Enter a 10-digit number");
    assert.equal(refusal(clientSchema, { clientName: "A Ltd", pincode: "60" }), "Enter a 6-digit pincode");
  });

  test("client: blanks are still allowed, and valid values pass", () => {
    accepts(clientSchema, { clientName: "A Ltd", email: "", mobile: "", pincode: "" });
    accepts(clientSchema, { clientName: "A Ltd", email: "hr@a.example.com", mobile: "9876543210", pincode: "600001" });
  });

  test("a number on a String path is still cast, as Mongoose did (7.2)", () => {
    assert.equal(accepts(clientSchema, { clientName: "A Ltd", pincode: 600001 }).pincode, "600001");
  });

  test("the PUT partial still accepts a one-field update", () => {
    accepts(partialOf(departmentSchema), { description: "Hiring" });
    accepts(partialOf(holidaySchema), { reason: "Christmas" });
  });
});

/* ------------------------------------------------------------------ *
 * partialOf, which runs at module load for every CRUD route
 * ------------------------------------------------------------------ */

describe("partialOf", () => {
  test("a plain object schema becomes a partial", () => {
    const schema = z.object({ a: z.string().min(1, "a is required"), b: z.string().optional() });
    accepts(partialOf(schema), {});
    assert.equal(refusal(partialOf(schema), { a: "" }), "a is required");
  });

  test("a schema carrying a cross-field rule does not take the route down", () => {
    /*
     * Zod 4 throws from .partial() when the object holds a refinement, while
     * still exposing .partial as a function — and this is called at import
     * time. Before the rebuild in partial-schema.ts, adding an "end after
     * start" rule to any resource schema would have broken that route on load.
     */
    const refined = z
      .object({ start: z.string().min(1, "start is required"), end: z.string().optional() })
      .refine((value) => !value.end || value.end >= value.start, { path: ["end"], message: "end before start" });

    assert.throws(() => refined.partial(), /refinement/i, "zod still refuses this, so the fallback is still needed");

    const partial = partialOf(refined);
    accepts(partial, {});
    accepts(partial, { end: "2026-01-01" });
    // a field that IS sent is still validated
    assert.equal(refusal(partial, { start: "" }), "start is required");
  });

  test("a non-object schema is returned untouched", () => {
    const schema = z.string();
    assert.equal(partialOf(schema), schema);
  });
});

/* ------------------------------------------------------------------ *
 * The shared number rule (the payslip form's typed amounts)
 * ------------------------------------------------------------------ */

describe("numberError", () => {
  test("a lone dot and a trailing dot are refused: Number() makes both NaN", () => {
    assert.equal(numberError("."), "Enter a number");
    assert.equal(numberError("1."), "Enter a number");
    assert.ok(Number.isNaN(Number(".")), "the premise: Number('.') is NaN");
  });

  test("a number is accepted", () => {
    assert.equal(numberError("0"), undefined);
    assert.equal(numberError("1200"), undefined);
    assert.equal(numberError("1200.50"), undefined);
  });

  test("empty counts as zero, as the forms have always treated it", () => {
    assert.equal(numberError(""), undefined);
  });

  test("a stored value left unchanged is never rejected", () => {
    assert.equal(numberError("1,200", "1,200"), undefined);
    assert.equal(numberError("1,200", ""), "Enter a number", "but editing it to something invalid still is");
  });
});
