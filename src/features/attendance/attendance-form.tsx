"use client";

import { ResourceForm } from "@/features/resources/resource-form";
import { str, type FieldConfig, type FormValues } from "@/features/resources/types";
import { Dialog } from "@/ui/dialog";
import { formatDateAlphabetic, toDateTimeInput } from "./format";
import type { Attendance, PunchField } from "./types";
import { useAttendanceWrite } from "./use-attendance";

/*
 * AttendanceForm.js (admin edit). Labels verbatim. As today, a punch that is
 * already recorded is pinned to its stored value (the legacy inputs were bound
 * to the record and could not be changed), so it is shown read-only; only
 * missing punches can be filled in. Only the punches entered here are sent
 * with the record `_id`; flags and work hours are left untouched, as before.
 */
const punchFields: { name: PunchField; label: string }[] = [
  { name: "officeIn", label: "Office In:" },
  { name: "officeOut", label: "Office Out:" },
  { name: "lunchIn", label: "Lunch In:" },
  { name: "lunchOut", label: "Lunch Out:" },
  { name: "breakIn", label: "Break In:" },
  { name: "breakOut", label: "Break Out:" },
];

type Props = {
  record: Attendance | null;
  open: boolean;
  onClose: () => void;
};

export function AttendanceForm({ record, open, onClose }: Props) {
  const { update } = useAttendanceWrite();

  const fields: FieldConfig[] = punchFields.map(({ name, label }) => ({
    name,
    label,
    kind: "datetime",
    span: 6,
    disabled: Boolean(record?.[name]),
  }));

  const initialValues: FormValues = Object.fromEntries(punchFields.map(({ name }) => [name, toDateTimeInput(record?.[name])]));

  const submit = async (values: FormValues) => {
    if (!record) return;
    const entered = fields.filter((field) => !field.disabled && str(values[field.name]));
    await update.mutateAsync({
      _id: record._id,
      ...Object.fromEntries(entered.map((field) => [field.name, str(values[field.name])])),
    });
    onClose();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? null : onClose())}
      title={record ? `Update Attendance (${record.user?.email}) (${formatDateAlphabetic(record.date)})` : "Create Attendance"}
      size="xl"
    >
      {open && record && (
        <ResourceForm
          key={record._id}
          fields={fields}
          initialValues={initialValues}
          submitting={update.isPending}
          onSubmit={submit}
          onCancel={onClose}
        />
      )}
    </Dialog>
  );
}
