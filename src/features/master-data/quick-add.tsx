"use client";

import { useState } from "react";

import { ResourceForm } from "@/features/resources/resource-form";
import type { FieldConfig, ResourceConfig } from "@/features/resources/types";
import { useResourceMutations } from "@/features/resources/use-resource";
import { useSession } from "@/features/resources/use-session";
import { Dialog } from "@/ui/dialog";
import { Button } from "@/ui/button";
import { FieldShell, Select, TextInput, type SelectOption } from "@/ui/form-controls";
import { citiesConfig, clientsConfig, departmentsConfig, designationsConfig, experiencesConfig, salesStatusConfig, statesConfig, statusConfig } from "./configs";

/*
 * "Add City / Department / Designation" from inside another form's dropdown
 * (the user form's Work Location, Department and Designation), so a missing
 * entry no longer means leaving a half-filled form for the master-data page.
 *
 * The popup is that page's own create form — same fields, same rules, same
 * POST — and the new entry is picked in the dropdown as soon as it is saved.
 * The button shows only to someone who could create it on that page
 * (HR-ORG:create); the server checks the same permission regardless.
 */
const CONFIGS: Record<NonNullable<FieldConfig["quickAdd"]>, ResourceConfig> = {
  // the City and Client forms' Select State
  states: statesConfig as unknown as ResourceConfig,
  cities: citiesConfig as unknown as ResourceConfig,
  departments: departmentsConfig,
  designations: designationsConfig,
  // the Task form's Experienced In, Admin Status and Select Client
  experiences: experiencesConfig,
  status: statusConfig,
  clients: clientsConfig,
  // the Sales Task form's Status (its Clients box uses `clients`)
  salesStatus: salesStatusConfig,
};

type Props = {
  kind: NonNullable<FieldConfig["quickAdd"]>;
  id: string;
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  invalid?: boolean;
  disabled?: boolean;
  className?: string;
  /** what the dropdown stores for the new entry; the id unless the list is keyed otherwise (task statuses use the name) */
  pickValue?: (doc: Record<string, unknown>) => string;
};

export function QuickAddSelect({ kind, pickValue = (doc) => String(doc._id ?? ""), ...select }: Props) {
  const config = CONFIGS[kind];
  const session = useSession();
  const [open, setOpen] = useState(false);
  const { create } = useResourceMutations(config.endpoint);
  const allowed = config.module ? session.can(config.module, "create") : false;

  return (
    <>
      <Select {...select} onAdd={allowed ? () => setOpen(true) : undefined} addLabel={config.addLabel ?? "Add new"} />
      {allowed && (
        <Dialog open={open} onOpenChange={setOpen} title={config.modalTitle?.create ?? config.addLabel ?? "Add"}>
          {/* mounted only while open, so every Add starts from an empty form */}
          {open && (
            /*
             * React bubbles events through portals along the COMPONENT tree, so
             * this popup form's submit would also reach the form the dropdown
             * sits in (Add Task, Add User) and run its validation: stop it here.
             */
            <div className="contents" onSubmit={(event) => event.stopPropagation()}>
            <ResourceForm
              fields={config.fields}
              // the form behind may have a field of the same name (City Name / State Name)
              idPrefix={`${select.id}-add`}
              // empty: ResourceForm fills every field with its own empty value
              initialValues={{}}
              submitting={create.isPending}
              onCancel={() => setOpen(false)}
              onSubmit={async (values) => {
                const body = config.toPayload ? await config.toPayload(values, null, session) : { ...values };
                const response = (await create.mutateAsync(body)) as { data?: Record<string, unknown> | null };
                // the list refetches on its own (the save invalidates it); pick the new entry now
                const picked = response.data ? pickValue(response.data) : "";
                if (picked) select.onValueChange(picked);
                setOpen(false);
              }}
            />
            </div>
          )}
        </Dialog>
      )}
    </>
  );
}

/** Not empty and not the model's "Nil" placeholder default. */
export const isRealValue = (value: string) => value.trim() !== "" && value.trim().toLowerCase() !== "nil";

/**
 * "Add …" for a dropdown whose choices are a fixed list rather than master
 * data (the Task form's Sourced From and Working Status). The value is stored
 * as typed on the record — the field is plain text on the model — so it is
 * kept for this record; it does not join the fixed list for others.
 */
export function TextAddSelect({ label, ...select }: Omit<Props, "kind" | "pickValue"> & { label: string }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  // a typed value outside the fixed list is shown; the stored default "Nil" is not (it reads as empty)
  const shown = isRealValue(select.value) && !select.options.some((option) => option.value === select.value);
  const options = shown ? [...select.options, { value: select.value, label: select.value }] : select.options;
  const save = () => {
    const value = text.trim();
    if (!value) return;
    select.onValueChange(value);
    setOpen(false);
  };
  return (
    <>
      <Select
        {...select}
        options={options}
        onAdd={() => {
          setText("");
          setOpen(true);
        }}
        addLabel={`Add ${label}`}
      />
      <Dialog open={open} onOpenChange={setOpen} title={`Add ${label}`}>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            event.stopPropagation();
            save();
          }}
        >
          <FieldShell id={`${select.id}-new`} label={label} required>
            <TextInput id={`${select.id}-new`} kind="text" value={text} onValueChange={setText} />
          </FieldShell>
          <div className="flex justify-end gap-2">
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={!text.trim()}>
              Add
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
