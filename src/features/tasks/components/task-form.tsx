"use client";

import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { cn } from "@/lib/cn";
import { http } from "@/lib/http";
import { toDateInput } from "@/lib/dates";
import { dateError, dateMin, type DateRule } from "@/fields/date-rules";
import { fieldSchema, normaliseValue, type FieldKind } from "@/fields/kinds";
import { useResourceList, type Doc } from "@/features/resources/use-resource";
import { useSession } from "@/features/resources/use-session";
import { ReviewList, useStepper, type StepDef } from "@/ui/stepper";
import { FormGrid, FormSection, StepperForm } from "@/ui/stepper-form";
import { FieldShell, FileField, Select, TextArea, TextInput, type SelectOption } from "@/ui/form-controls";
import { useTaskMutation } from "../api";
import { fetchResumeDrafts, isResume } from "../resume-drafts";
import {
  ADMIN_STATUSES,
  CREATE_SOURCES,
  EDIT_SOURCES,
  EMPLOYEE_STATUSES,
  TOTAL_YEARS,
  WORKING_STATUS,
  ctcChoices,
  statusShows,
} from "../constants";
import type { Task } from "../types";


/*
 * One form for the two legacy task forms (they differ only by role and mode):
 *  - "edit"   = taskForm.js: every role edits a task here (admin also reassigns
 *               it), then a status-tracker entry is posted; shows Status History.
 *  - "create" = taskFormEmployee.js: an employee adds a candidate, with up to
 *               five files, via POST /api/tasks/employee-tasks.
 * Labels, red asterisks, native `required` flags and option lists follow
 * whichever legacy file the mode comes from.
 */

type Mode = "edit" | "create";
type Values = Record<string, string>;
type Span = 3 | 4 | 6 | 12;

type Spec = {
  name: string;
  label: string;
  kind: FieldKind;
  span: Span;
  /** red asterisk in the label */
  star?: boolean;
  /** native `required` (the only validation the legacy forms had) */
  required?: boolean;
  options?: SelectOption[];
  placeholder?: string;
  rows?: number;
  /** no past dates (follow-ups, interview) and ordering between them */
  dateRule?: DateRule;
};

const spans: Record<Span, string> = { 3: "sm:col-span-3", 4: "sm:col-span-4", 6: "sm:col-span-6", 12: "sm:col-span-12" };

const DATE_FIELDS = ["dob", "statusFollowUpDate", "statusecondFollowUpDate", "statusLastFollowUpDate", "statusInterviewDate"];
const PHONE_FIELDS = ["candidatePhone", "candidateAlternatePhone"];
const NIL: SelectOption = { value: "Nil", label: "Nil" };

const idOf = (value: unknown) =>
  value && typeof value === "object" && "_id" in value ? String((value as Doc)._id) : typeof value === "string" ? value : "";

/** Stored task → form values. Dates and phones holding the schema default "Nil" start empty, as the legacy date/number inputs showed them. */
function initialValues(task: Task | null): Values {
  if (!task) return { candidateLocation: "Nil" };
  const values: Values = {};
  for (const [key, raw] of Object.entries(task)) {
    if (typeof raw === "string") values[key] = raw;
  }
  for (const key of DATE_FIELDS) values[key] = toDateInput(task[key] as string | undefined);
  for (const key of PHONE_FIELDS) if (values[key] === "Nil") values[key] = "";
  values.client = idOf(task.client);
  values.assignedTo = idOf(task.assignedTo);
  values.experienceIn = idOf(task.experienceIn);
  return values;
}

const uniqueOptions = (options: SelectOption[]) => {
  const seen = new Set<string>();
  return options.filter((option) => (seen.has(option.value) ? false : (seen.add(option.value), true)));
};

type TaskFormProps = { mode: Mode; task: Task | null; onClose: () => void };

export function TaskForm({ mode, task, onClose }: TaskFormProps) {
  const { user, isAdmin } = useSession();
  const edit = mode === "edit";
  const [initial] = useState(() => initialValues(task));
  const [values, setValues] = useState<Values>(initial);
  const [files, setFiles] = useState<string[]>([]);
  const [reading, setReading] = useState(false);
  const [resumeNote, setResumeNote] = useState<string>();
  /** résumés already read, so re-rendering or removing a file never re-reads one */
  const [readKeys] = useState(() => new Set<string>());

  /*
   * Résumé auto-fill.
   *
   * This form has the candidate fields on screen already, so an extracted
   * résumé fills them in place rather than opening the review cards that
   * AddTaskForm uses — the editing IS the review, and Submit saves what is in
   * the fields. The extraction request itself is the shared one
   * (../resume-drafts), so both screens read résumés the same way.
   *
   * Only EMPTY fields are filled: a value already typed is never overwritten,
   * so a correction survives a second upload. This form saves one task, so the
   * first résumé that yields anything is the one that fills it; any further
   * files are kept as attachments.
   */
  const onFilesChange = async (next: string[]) => {
    const capped = next.slice(0, 5);
    setFiles(capped);

    const fresh = capped.filter((key) => isResume(key) && !readKeys.has(key));
    if (fresh.length === 0) return;
    for (const key of fresh) readKeys.add(key);

    setReading(true);
    setResumeNote(undefined);
    try {
      const drafts = await fetchResumeDrafts(fresh);
      const useful = drafts.find((draft) => draft.extracted && Object.keys(draft.fields).length > 0);

      if (!useful) {
        setResumeNote(drafts[0]?.error ?? "Could not read that résumé. Please enter the details.");
        return;
      }

      /*
       * Only fields this form actually shows are filled. The parser also
       * returns `candidateState`, which TaskForm does not render — writing it
       * would save a value nobody could see or correct, so it is skipped here
       * rather than filled invisibly.
       */
      const fillable = new Set(visible.map((spec) => spec.name));

      let filledCount = 0;
      setValues((current) => {
        const updated = { ...current };
        for (const [name, value] of Object.entries(useful.fields)) {
          if (!fillable.has(name)) continue;
          if (typeof value !== "string" || value.trim() === "") continue;
          if ((updated[name] ?? "").trim() !== "") continue; // never overwrite a typed value
          updated[name] = value;
          filledCount += 1;
        }
        return updated;
      });

      setResumeNote(
        filledCount > 0
          ? `Filled ${filledCount} field${filledCount === 1 ? "" : "s"} from ${useful.filename}. Please check them before saving.`
          : "Nothing new was found in that résumé. Please enter the details."
      );
    } finally {
      setReading(false);
    }
  };

  const { data: users = [] } = useResourceList("/api/users/allusers");
  const { data: clients = [] } = useResourceList("/api/clients");
  const { data: cities = [] } = useResourceList("/api/cities");
  const { data: states = [] } = useResourceList("/api/states");
  const { data: experiences = [] } = useResourceList("/api/experiences");
  const { data: apiStatuses = [] } = useResourceList("/api/status", edit);

  const update = useTaskMutation((body: Record<string, unknown>) => http.put("/api/tasks", body));
  const track = useTaskMutation((body: Record<string, unknown>) => http.post("/api/tasks/tracker", body));
  const create = useTaskMutation((body: Record<string, unknown>) => http.post("/api/tasks/employee-tasks", body));

  const options = useMemo(() => {
    const docs = (list: Doc[], value: string, label: string) =>
      list.map((doc) => ({ value: String(doc[value] ?? ""), label: String(doc[label] ?? "") }));
    const statusList = (isAdmin ? ADMIN_STATUSES : EMPLOYEE_STATUSES).map((status) => ({ value: status, label: status }));
    return {
      experiences: [NIL, ...docs(experiences, "_id", "name")],
      cityNames: [NIL, ...docs(cities, "name", "name")],
      cityIds: [NIL, ...docs(cities, "_id", "name")],
      stateIds: docs(states, "_id", "name"),
      clients: [NIL, ...docs(clients, "_id", "clientName")],
      clientsNoNil: docs(clients, "_id", "clientName"),
      users: [NIL, ...docs(users, "_id", "email")],
      // edit adds the /api/status names after the fixed list; create had the fixed list only
      statuses: uniqueOptions([NIL, ...statusList, ...(edit ? docs(apiStatuses, "name", "name") : [])]),
    };
  }, [experiences, cities, states, clients, users, apiStatuses, isAdmin, edit]);

  const status = values.taskStatus ?? "";
  const show = {
    others: values.sourcedFrom === "others" || task?.sourcedFrom === "others",
    followups: statusShows.followups(status),
    expectedHighPackage: statusShows.expectedHighPackage(status),
    noOpenings: statusShows.noOpenings(status),
    ageLimit: statusShows.ageLimit(status),
    interview: statusShows.interviewNeedsScheduling(status),
    higherPackage: statusShows.expectingHigherPackage(status),
    differentCompany: statusShows.scheduledForDifferentCompany(status),
    joined: statusShows.joinedOrganisation(status),
  };

  /* ---------- field specs, per mode (E = taskForm.js, C = taskFormEmployee.js) ---------- */
  const ctc = { span: 4 as const, kind: "select" as const, placeholder: "Select a Source", star: edit };
  const sub = { star: edit, required: edit };
  const specs = {
    manualTask: { name: "manualTask", label: "Task ", kind: "notes", span: 12, rows: 15, placeholder: "Enter a description" },
    candidateName: { name: "candidateName", label: "Candidate Name", kind: "name", span: 4, star: true, required: edit },
    candidatePhone: { name: "candidatePhone", label: "Candidate Phone", kind: "phone", span: 4, star: true, required: true },
    candidateAlternatePhone: { name: "candidateAlternatePhone", label: "Candidate Alternative Number", kind: "phone", span: 4 },
    candidateEmail: { name: "candidateEmail", label: "Candidate Email", kind: "email", span: 4, star: true, required: edit },
    dob: { name: "dob", label: "Candidate DOB", kind: "date", span: 4, star: !edit, required: !edit },
    experienceIn: {
      name: "experienceIn",
      label: edit ? "Experienced In / interested In " : "Experience In",
      kind: "select",
      span: 3,
      star: edit,
      options: options.experiences,
      placeholder: "Select Your Experience",
    },
    candidateLocation: { name: "candidateLocation", label: "Candidate Location", kind: "select", span: 3, star: edit, options: options.cityNames, placeholder: "Select a City" },
    totalYearsOfExp: {
      name: "totalYearsOfExp",
      label: edit ? "Total Years Of Experience" : "Total Years OF Experience",
      kind: "select",
      span: 3,
      star: edit,
      options: TOTAL_YEARS,
      placeholder: "Select a Source",
    },
    sourcedFrom: { name: "sourcedFrom", label: "Sourced From", kind: "select", span: 3, star: edit, options: edit ? EDIT_SOURCES : CREATE_SOURCES, placeholder: "Select a Source" },
    sourcedFromOthers: { name: "sourcedFromOthers", label: "Other Sources", kind: "text", span: 3, required: edit },
    currentCtc: { ...ctc, name: "currentCtc", label: "Current CTC", options: ctcChoices("Nil", "30 Lakhs Plus") },
    expectedCtc: { ...ctc, name: "expectedCtc", label: "Expected CTC", options: ctcChoices("Nil", "30 Lakhs PLUS") },
    workingStatus: { name: "workingStatus", label: "Working Status", kind: "select", span: 4, star: edit, options: WORKING_STATUS, placeholder: "" },
    CurrentOrganisation: {
      name: "CurrentOrganisation",
      label: edit ? "Current Organisation / Last Organisation" : "Current Organisation",
      kind: "text",
      span: 4,
      star: edit,
      required: edit,
    },
    client: { name: "client", label: "Select Client", kind: "select", span: 4, star: edit, options: options.clients, placeholder: "Select a client name" },
    assignedTo: { name: "assignedTo", label: "Assigned To", kind: "select", span: 4, star: true, options: options.users, placeholder: "Select a Assigned To" },
    taskStatus: { name: "taskStatus", label: isAdmin ? "Admin Status " : "Status", kind: "select", span: 12, star: edit, options: options.statuses, placeholder: "Select a Task Status" },
    // status sub-forms
    statusFollowUpDate: { name: "statusFollowUpDate", label: "Followup Date", kind: "date", span: 4, star: true, required: true, dateRule: { notPast: true } },
    statusecondFollowUpDate: { name: "statusecondFollowUpDate", label: "2nd Followup Date", kind: "date", span: 4, dateRule: { notPast: true, after: "statusFollowUpDate", afterLabel: "the first follow-up" } },
    statusLastFollowUpDate: { name: "statusLastFollowUpDate", label: "Final Followup Date", kind: "date", span: 4, dateRule: { notPast: true, after: "statusecondFollowUpDate", afterLabel: "the 2nd follow-up" } },
    highCurrentCtc: { ...ctc, name: "currentCtc", label: "CURRENT CTC", span: 3, options: ctcChoices("Select One", "30 Lakhs PLUS") },
    highExpectedCtc: { ...ctc, name: "expectedCtc", label: "Expected CTC ", span: 3, options: ctcChoices("Select One", "30 Lakhs Plus") },
    statusCity: { name: "statusCity", label: "Select City ", kind: "select", span: 3, star: edit, options: options.cityIds, placeholder: "Select a City" },
    statusState: { name: "statusState", label: "Select State ", kind: "select", span: 3, star: edit, options: options.stateIds, placeholder: "Select a State" },
    statusExceededAge: { name: "statusExceededAge", label: "Enter Age ", kind: "integer", span: 4, star: edit, required: true },
    statusInterviewLocation: { name: "statusInterviewLocation", label: "Interview Location", kind: "select", span: 4, star: edit, options: options.cityNames, placeholder: "Select a City" },
    statusInterviewDate: { name: "statusInterviewDate", label: "Interview Date", kind: "date", span: 4, star: edit, required: true, dateRule: { notPast: true } },
    statusInterviewBranch: { name: "statusInterviewBranch", label: "Interview Branch", kind: "text", span: 4, ...sub },
    statusCompanyFor: { name: "statusCompanyFor", label: "Company", kind: "text", span: 4, ...sub },
    statusCibilScore: { name: "statusCibilScore", label: "Cibil Score", kind: "integer", span: 4, ...sub },
    statusCurrentCtc: { ...ctc, name: "statusCurrentCtc", label: "Current CTC", options: ctcChoices("Nil", "30 Lakhs Plus") },
    differentCompany: { name: "scheduledForDiffCompany", label: "Select Company", kind: "select", span: 4, options: options.clientsNoNil, placeholder: "Select a Company Name" },
    statusExpectedCtc: { ...ctc, name: "statusExpectedCtc", label: "Expected CTC", options: ctcChoices("Nil", "30 Lakhs Plus") },
    statusJoinedOrganisation: { name: "statusJoinedOrganisation", label: "Employee Code", kind: "code", span: 4, ...sub },
    joinedClient: { name: "scheduledForDiffCompany", label: "Select Client", kind: "select", span: 3, star: edit, options: options.clients, placeholder: "Select a Company" },
    remarks: { name: "remarks", label: "Remarks", kind: "notes", span: 12, star: edit, rows: 3, placeholder: "Input your Description Here" },
  } satisfies Record<string, Spec>;

  /* ---------- the visible fields, in the legacy order ---------- */
  const s = specs;
  const main: Spec[] = [
    ...(edit && task?.manualTask ? [s.manualTask] : []),
    s.candidateName,
    s.candidatePhone,
    s.candidateAlternatePhone,
    s.candidateEmail,
    s.dob,
    s.experienceIn,
    s.candidateLocation,
    s.totalYearsOfExp,
    s.sourcedFrom,
    ...(show.others ? [s.sourcedFromOthers] : []),
    s.currentCtc,
    s.expectedCtc,
    s.workingStatus,
    s.CurrentOrganisation,
    s.client,
    ...(edit && isAdmin ? [s.assignedTo] : []),
    s.taskStatus,
  ];
  const statusFields: Spec[] = [
    ...(show.followups ? [s.statusFollowUpDate, s.statusecondFollowUpDate, s.statusLastFollowUpDate] : []),
    ...(show.expectedHighPackage ? [s.highCurrentCtc, s.highExpectedCtc] : []),
    ...(show.noOpenings ? [s.statusCity, s.statusState] : []),
    ...(show.ageLimit ? [s.statusExceededAge] : []),
    ...(show.interview
      ? [s.statusInterviewLocation, s.statusInterviewDate, s.statusInterviewBranch, s.statusCompanyFor, s.statusCibilScore]
      : []),
    ...(show.higherPackage ? [s.statusCurrentCtc] : []),
    ...(show.differentCompany ? [s.differentCompany] : []),
    ...(show.higherPackage ? [s.statusExpectedCtc] : []),
    ...(show.joined ? [s.statusJoinedOrganisation, s.joinedClient] : []),
  ];
  const visible: Spec[] = [...main, ...statusFields, s.remarks];

  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (name: string) => (value: string) => {
    setErrors((current) => (current[name] ? { ...current, [name]: "" } : current));
    setValues((current) => ({ ...current, [name]: value }));
  };
  const changed = (name: string) => (values[name] ?? "") !== (initial[name] ?? "");

  const buildBody = () => {
    const body: Record<string, unknown> = {};
    for (const spec of visible) {
      const value = values[spec.name] ?? "";
      // edit sends what changed (unchanged values are already stored); create sends what was filled
      if (edit ? changed(spec.name) : value !== "") body[spec.name] = normaliseValue(spec.kind, value);
    }
    // the two "company" selects share one field and also fill their own status field
    if (show.differentCompany && "scheduledForDiffCompany" in body) body.statusScheduledForDiffCompany = body.scheduledForDiffCompany;
    if (show.joined && "scheduledForDiffCompany" in body) body.statusOrganisationNeedToSpecify = body.scheduledForDiffCompany;
    return body;
  };

  const submitting = update.isPending || track.isPending || create.isPending;

  /** Inline validation (zod rules from the FFR kinds + date rules) for some of the visible fields */
  const check = (specs: Spec[]) => {
    const found: Record<string, string> = {};
    for (const spec of specs) {
      const value = values[spec.name] ?? "";
      const fresh = edit ? changed(spec.name) : value !== "";
      if (spec.required && value.trim() === "") {
        found[spec.name] = "Required";
        continue;
      }
      // stored "Nil" values stay editable: formats are checked once the value is new
      if (fresh && value && (spec.kind === "email" || spec.kind === "phone")) {
        const parsed = fieldSchema(spec.kind, false).safeParse(value);
        if (!parsed.success) found[spec.name] = parsed.error.issues[0]?.message ?? "Invalid value";
      }
      if (DATE_FIELDS.includes(spec.name)) {
        const message = dateError(spec.dateRule, value, values, initial[spec.name] ?? "");
        if (message) found[spec.name] = message;
      }
    }
    return found;
  };

  const steps: StepDef[] = [
    { id: "candidate", title: "Candidate details" },
    { id: "status", title: "Status & remarks" },
    { id: "review", title: "Review & submit" },
  ];
  const stepper = useStepper(steps.length);
  const stepSpecs = [main, [...statusFields, s.remarks]];

  const next = () => {
    const found = check(stepSpecs[stepper.index]);
    setErrors((current) => ({ ...current, ...Object.fromEntries(stepSpecs[stepper.index].map((spec) => [spec.name, found[spec.name] ?? ""])) }));
    if (Object.keys(found).length) {
      toast.error("Please fix the highlighted fields");
      return;
    }
    stepper.next();
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Enter or Next moves on; only the review step submits
    if (!stepper.isLast) return next();
    const found = check(visible);
    setErrors(found);
    if (Object.keys(found).length) {
      toast.error("Please fix the highlighted fields");
      // back to the first step with a problem
      stepper.go(stepSpecs.findIndex((specs) => specs.some((spec) => found[spec.name])));
      return;
    }
    const body = buildBody();
    try {
      if (edit && task) {
        await update.mutateAsync({
          ...body,
          _id: task._id,
          interviewDate: task.interviewDate,
          // reassigning is admin-only: an employee's edit never touches assignedTo (ledger #47)
          ...(isAdmin && changed("assignedTo") ? { assignedTo: values.assignedTo } : {}),
          assignedBy: task.assignedBy?._id || user._id,
          experienceIn: values.experienceIn || null,
          taskStatus: values.taskStatus || undefined,
        });
        // status history entry; the legacy form recorded the task's previous remarks
        await track.mutateAsync({
          task: task._id,
          previousStatus: task.taskStatus,
          currentStatus: values.taskStatus || undefined,
          updatedBy: user._id,
          remarks: task.remarks,
        });
      } else {
        await create.mutateAsync({ ...body, assignedTo: user._id, createdBy: user._id, assignedBy: user._id, files });
      }
      onClose();
    } catch {
      // the mutation already showed the server's message (ledger #45)
    }
  };

  const control = (spec: Spec) => {
    const id = `task-${spec.name}-${spec.label.trim().replace(/\W+/g, "-")}`;
    const value = values[spec.name] ?? "";
    const fresh = edit ? changed(spec.name) : value !== "";
    const liveDate = DATE_FIELDS.includes(spec.name) ? dateError(spec.dateRule, value, values, initial[spec.name] ?? "") : undefined;
    let input: ReactNode;
    if (spec.kind === "select") {
      input = <Select id={id} value={value} onValueChange={set(spec.name)} options={spec.options ?? []} placeholder={spec.placeholder} />;
    } else if (spec.kind === "notes") {
      input = <TextArea id={id} value={value} onValueChange={set(spec.name)} rows={spec.rows} placeholder={spec.placeholder} />;
    } else if (spec.kind === "email") {
      // format-checked only once typed (FFR applies to new writes; stored "Nil" stays editable)
      input = (
        <TextInput
          id={id}
          kind="text"
          inputMode="email"
          value={value}
          onValueChange={set(spec.name)}
          invalid={Boolean(errors[spec.name])}
        />
      );
    } else {
      input = (
        <TextInput
          id={id}
          kind={spec.kind}
          value={value}
          onValueChange={set(spec.name)}
          invalid={Boolean(errors[spec.name] || liveDate)}
          min={DATE_FIELDS.includes(spec.name) && spec.dateRule ? dateMin(spec.dateRule, "date", values) : undefined}
        />
      );
    }
    return (
      <FieldShell key={id} id={id} label={spec.label} required={spec.star} error={errors[spec.name] || liveDate} className={cn("sm:col-span-12", spans[spec.span])}>
        {input}
      </FieldShell>
    );
  };

  /** A field's value for the Review step: option labels, no-break spaces and "Nil" tidied */
  const display = (spec: Spec) => {
    const value = values[spec.name] ?? "";
    const label = spec.options?.find((option) => option.value === value)?.label ?? value;
    const text = label.trim();
    return text === "Nil" ? "" : text;
  };

 
return (
  <div className="flex min-w-0 flex-col gap-6">
    <StepperForm
      steps={steps}
      stepper={stepper}
      onCancel={onClose}
      submitting={submitting}
      onSubmit={submit}
    >
      {stepper.index === 0 && (
        <FormSection id="task-details">
          {!edit && (
            <>
              <FileField
                id="task-files"
                value={files}
                onValueChange={(next) => void onFilesChange(next)}
                prompt="Click To Upload or Your Files Here"
                module="tasks"
              />
              {(reading || resumeNote) && (
                <p className="text-[13px] text-ink-2" role="status" aria-live="polite">
                  {reading ? "Reading the résumé…" : resumeNote}
                </p>
              )}
            </>
          )}
          <FormGrid>{main.map(control)}</FormGrid>
        </FormSection>
      )}

      {stepper.index === 1 && (
        <FormSection id="task-status">
          {statusFields.length > 0 && <FormGrid>{statusFields.map(control)}</FormGrid>}
          <FormGrid>{control(s.remarks)}</FormGrid>
        </FormSection>
      )}

        {stepper.isLast && (
          <ReviewList
            onEdit={stepper.go}
            groups={[
              {
                title: "Candidate details",
                step: 0,
                items: main.map((spec) => ({
                  label: spec.label,
                  value: display(spec),
                })),
              },
              {
                title: "Status & remarks",
                step: 1,
                items: [...statusFields, s.remarks].map(
                  (spec) => ({
                    label: spec.label,
                    value: display(spec),
                  })
                ),
              },
            ]}
          />
        )}

    </StepperForm>

    
  </div>
);
}
