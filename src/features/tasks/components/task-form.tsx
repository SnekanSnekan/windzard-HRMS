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
import { isRealValue, QuickAddSelect, TextAddSelect } from "@/features/master-data/quick-add";
import { useTaskMutation } from "../api";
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
  /**
   * Enforced by `check()` below AND the red asterisk in the label — one flag,
   * so the marker and the rule cannot contradict each other.
   *
   * There used to be a second flag, `star`, carried from the legacy form where
   * antd's `Form.Item required` drew an asterisk whether or not a rule existed
   * (the create form's `rules` were commented out). The two drifted apart in
   * both directions: Candidate Name and Candidate Email were marked on Add and
   * let an empty box through, while "Enter Age" and "Interview Date" blocked
   * Next showing no marker at all. The decorative asterisks are gone and the
   * fields that were really enforced keep their rule unchanged.
   */
  required?: boolean;
  options?: SelectOption[];
  placeholder?: string;
  rows?: number;
  /**
   * select only: an "Add …" button under the options. A master-data key creates
   * the entry there (quick-add.tsx); "text" types a value for this task alone.
   */
  add?: "experiences" | "status" | "clients" | "text";
  /** no past dates (follow-ups, interview) and ordering between them */
  dateRule?: DateRule;
};

const spans: Record<Span, string> = { 3: "sm:col-span-3", 4: "sm:col-span-4", 6: "sm:col-span-6", 12: "sm:col-span-12" };

const DATE_FIELDS = ["dob", "statusFollowUpDate", "statusecondFollowUpDate", "statusLastFollowUpDate", "statusInterviewDate"];
// typed boxes holding the stored default "Nil" open empty, so "Nil" is never shown as a value
const PHONE_FIELDS = ["candidatePhone", "candidateAlternatePhone", "candidateEmail"];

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
  const session = useSession();
  const { user } = session;
  // the all-tasks scope (TK-TSK:view) works the full status list; reassigning is TK-TSK:edit
  const allTasks = session.can("TK-TSK", "view");
  const canReassign = session.can("TK-TSK", "edit");
  const edit = mode === "edit";
  const [initial] = useState(() => initialValues(task));
  const [values, setValues] = useState<Values>(initial);
  const [files, setFiles] = useState<string[]>([]);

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
    const statusList = (allTasks ? ADMIN_STATUSES : EMPLOYEE_STATUSES).map((status) => ({ value: status, label: status }));
    return {
      // no "Nil" entries in these lists: leaving a box empty already saves nothing
      experiences: docs(experiences, "_id", "name"),
      cityNames: [...docs(cities, "name", "name")],
      cityIds: [...docs(cities, "_id", "name")],
      stateIds: docs(states, "_id", "name"),
      clients: [...docs(clients, "_id", "clientName")],
      clientsNoNil: docs(clients, "_id", "clientName"),
      users: [...docs(users, "_id", "email")],
      // edit adds the /api/status names after the fixed list; create had the fixed list only
      statuses: uniqueOptions([...statusList, ...(edit ? docs(apiStatuses, "name", "name") : [])]),
    };
  }, [experiences, cities, states, clients, users, apiStatuses, allTasks, edit]);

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
  const ctc = { span: 4 as const, kind: "select" as const, placeholder: "Select a Source" };
  const sub = { required: edit };
  const specs = {
    manualTask: { name: "manualTask", label: "Task ", kind: "notes", span: 12, rows: 15, placeholder: "Enter a description" },
    /*
     * Name and email carry a red asterisk in BOTH modes but were only enforced
     * on edit, so Add Task showed a required marker and then let Next through
     * on an empty box. The asymmetry came from the legacy port, not from a
     * rule: antd's `Form.Item required` draws the asterisk on its own and the
     * create form's `rules` were commented out, while the edit form's inputs
     * carried a native `required`. You could create a task with no candidate
     * name and then never edit it without one.
     */
    candidateName: { name: "candidateName", label: "Candidate Name", kind: "name", span: 4, required: true },
    candidatePhone: { name: "candidatePhone", label: "Candidate Phone", kind: "phone", span: 4, required: true },
    candidateAlternatePhone: { name: "candidateAlternatePhone", label: "Candidate Alternative Number", kind: "phone", span: 4 },
    candidateEmail: { name: "candidateEmail", label: "Candidate Email", kind: "email", span: 4, required: true },
    dob: { name: "dob", label: "Candidate DOB", kind: "date", span: 4, required: !edit },
    experienceIn: {
      name: "experienceIn",
      label: edit ? "Experienced In / interested In " : "Experience In",
      kind: "select",
      span: 3,
      options: options.experiences,
      placeholder: "Select Your Experience",
      add: "experiences",
    },
    candidateLocation: { name: "candidateLocation", label: "Candidate Location", kind: "select", span: 3, options: options.cityNames, placeholder: "Select a City" },
    totalYearsOfExp: {
      name: "totalYearsOfExp",
      label: edit ? "Total Years Of Experience" : "Total Years OF Experience",
      kind: "select",
      span: 3,
      options: TOTAL_YEARS,
      placeholder: "Select a Source",
    },
    sourcedFrom: { name: "sourcedFrom", label: "Sourced From", kind: "select", span: 3, options: edit ? EDIT_SOURCES : CREATE_SOURCES, placeholder: "Select a Source", add: "text" },
    sourcedFromOthers: { name: "sourcedFromOthers", label: "Other Sources", kind: "text", span: 3, required: edit },
    currentCtc: { ...ctc, name: "currentCtc", label: "Current CTC", options: ctcChoices("30 Lakhs Plus") },
    expectedCtc: { ...ctc, name: "expectedCtc", label: "Expected CTC", options: ctcChoices("30 Lakhs PLUS") },
    workingStatus: { name: "workingStatus", label: "Working Status", kind: "select", span: 4, options: WORKING_STATUS, placeholder: "", add: "text" },
    CurrentOrganisation: {
      name: "CurrentOrganisation",
      label: edit ? "Current Organisation / Last Organisation" : "Current Organisation",
      kind: "text",
      span: 4,
      required: edit,
    },
    client: { name: "client", label: "Select Client", kind: "select", span: 4, options: options.clients, placeholder: "Select a client name", add: "clients" },
    assignedTo: { name: "assignedTo", label: "Assigned To", kind: "select", span: 4, options: options.users, placeholder: "Select a Assigned To" },
    taskStatus: { name: "taskStatus", label: allTasks ? "Admin Status " : "Status", kind: "select", span: 12, options: options.statuses, placeholder: "Select a Task Status", add: "status" },
    // status sub-forms
    statusFollowUpDate: { name: "statusFollowUpDate", label: "Followup Date", kind: "date", span: 4, required: true, dateRule: { notPast: true } },
    statusecondFollowUpDate: { name: "statusecondFollowUpDate", label: "2nd Followup Date", kind: "date", span: 4, dateRule: { notPast: true, after: "statusFollowUpDate", afterLabel: "the first follow-up" } },
    statusLastFollowUpDate: { name: "statusLastFollowUpDate", label: "Final Followup Date", kind: "date", span: 4, dateRule: { notPast: true, after: "statusecondFollowUpDate", afterLabel: "the 2nd follow-up" } },
    highCurrentCtc: { ...ctc, name: "currentCtc", label: "CURRENT CTC", span: 3, placeholder: "Select One", options: ctcChoices("30 Lakhs PLUS") },
    highExpectedCtc: { ...ctc, name: "expectedCtc", label: "Expected CTC ", span: 3, placeholder: "Select One", options: ctcChoices("30 Lakhs Plus") },
    statusCity: { name: "statusCity", label: "Select City ", kind: "select", span: 3, options: options.cityIds, placeholder: "Select a City" },
    statusState: { name: "statusState", label: "Select State ", kind: "select", span: 3, options: options.stateIds, placeholder: "Select a State" },
    statusExceededAge: { name: "statusExceededAge", label: "Enter Age ", kind: "integer", span: 4, required: true },
    statusInterviewLocation: { name: "statusInterviewLocation", label: "Interview Location", kind: "select", span: 4, options: options.cityNames, placeholder: "Select a City" },
    statusInterviewDate: { name: "statusInterviewDate", label: "Interview Date", kind: "date", span: 4, required: true, dateRule: { notPast: true } },
    statusInterviewBranch: { name: "statusInterviewBranch", label: "Interview Branch", kind: "text", span: 4, ...sub },
    statusCompanyFor: { name: "statusCompanyFor", label: "Company", kind: "text", span: 4, ...sub },
    statusCibilScore: { name: "statusCibilScore", label: "Cibil Score", kind: "integer", span: 4, ...sub },
    statusCurrentCtc: { ...ctc, name: "statusCurrentCtc", label: "Current CTC", options: ctcChoices("30 Lakhs Plus") },
    differentCompany: { name: "scheduledForDiffCompany", label: "Select Company", kind: "select", span: 4, options: options.clientsNoNil, placeholder: "Select a Company Name" },
    statusExpectedCtc: { ...ctc, name: "statusExpectedCtc", label: "Expected CTC", options: ctcChoices("30 Lakhs Plus") },
    statusJoinedOrganisation: { name: "statusJoinedOrganisation", label: "Employee Code", kind: "code", span: 4, ...sub },
    joinedClient: { name: "scheduledForDiffCompany", label: "Select Client", kind: "select", span: 3, options: options.clients, placeholder: "Select a Company" },
    remarks: { name: "remarks", label: "Remarks", kind: "notes", span: 12, rows: 3, placeholder: "Input your Description Here" },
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
    ...(edit && canReassign ? [s.assignedTo] : []),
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
          // reassigning is TK-TSK:edit: a self-service edit never touches assignedTo (ledger #47)
          ...(canReassign && changed("assignedTo") ? { assignedTo: values.assignedTo } : {}),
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
      const selectProps = { id, value, onValueChange: set(spec.name), options: spec.options ?? [], placeholder: spec.placeholder };
      if (spec.add === "text") {
        input = <TextAddSelect {...selectProps} label={spec.label.replace(/[:\s]+$/, "").trim()} />;
      } else if (spec.add) {
        // a just-added status is not in the create form's fixed list yet: keep it visible
        const known = selectProps.options.some((option) => option.value === value);
        input = (
          <QuickAddSelect
            {...selectProps}
            options={isRealValue(value) && !known ? [...selectProps.options, { value, label: value }] : selectProps.options}
            kind={spec.add}
            // task statuses are stored by name, the others by id
            pickValue={spec.add === "status" ? (doc) => String(doc.name ?? "") : undefined}
          />
        );
      } else {
        input = <Select {...selectProps} />;
      }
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
      <FieldShell key={id} id={id} label={spec.label} required={spec.required} error={errors[spec.name] || liveDate} className={cn("sm:col-span-12", spans[spec.span])}>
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
            <FileField
              id="task-files"
              value={files}
              onValueChange={(next) => setFiles(next.slice(0, 5))}
              prompt="Click To Upload or Your Files Here"
              module="tasks"
            />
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
