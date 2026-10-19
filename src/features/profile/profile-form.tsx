"use client";

import { useForm, useStore } from "@tanstack/react-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { kinds, normaliseValue } from "@/fields/kinds";
import { useSessionStore } from "@/features/session/session-store";
import { isDemoActive } from "@/lib/demo";
import { http } from "@/lib/http";
import { notify } from "@/lib/toast";
import { useSessionUser, type SessionUser } from "@/queries/dashboard";
import { useProfileOverrides } from "./profile-store";

const namePattern = /^[\p{L}\s.'-]+$/u;
const nameMessage = "Use letters, spaces and . - ' only";

const profileSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, "First name is required")
    .min(2, "First name must be at least 2 characters")
    .max(60, "First name must be 60 characters or fewer")
    .regex(namePattern, nameMessage),
  lastName: z
    .string()
    .trim()
    .max(60, "Last name must be 60 characters or fewer")
    .refine((value) => value === "" || namePattern.test(value), nameMessage),
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .max(kinds.email.maxLength ?? 254)
    .refine((value) => kinds.email.pattern?.regex.test(value.toLowerCase()), "Enter a valid email"),
  mobileNumber: z.string().refine((value) => value === "" || /^\d{10}$/.test(value), "Enter a 10-digit number"),
  address: z.string().max(250, "Address must be 250 characters or fewer"),
});

type ProfileValues = z.infer<typeof profileSchema>;

type FieldName = keyof ProfileValues;

function FieldError({ id, errors }: { id: string; errors: unknown[] }) {
  const first = errors.find(Boolean);
  const message = typeof first === "string" ? first : (first as { message?: string } | undefined)?.message;
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-xs text-destructive">
      {message}
    </p>
  );
}

type ProfileFormProps = {
  /** called after a successful save (profile page returns to view mode) */
  onDone?: () => void;
  onCancel?: () => void;
  /** id prefix so two forms on one page never share ids */
  idPrefix?: string;
};

/** The one profile edit form, used by /profile and the Account tab of /settings. */
export function ProfileForm({ onDone, onCancel, idPrefix = "profile" }: ProfileFormProps) {
  const { user } = useSessionUser();

  const form = useForm({
    defaultValues: {
      firstName: user.firstName ?? "",
      lastName: user.lastName ?? "",
      email: user.email ?? "",
      mobileNumber: user.mobileNumber ?? "",
      address: user.address ?? "",
    } satisfies ProfileValues,
    validators: { onChange: profileSchema },
    onSubmit: async ({ value }) => {
      const clean = {
        firstName: value.firstName.trim().replace(/\s+/g, " "),
        lastName: value.lastName.trim().replace(/\s+/g, " "),
        email: normaliseValue("email", value.email),
        mobileNumber: value.mobileNumber,
        address: value.address.trim(),
      };
      const current = useSessionStore.getState().user ?? user;
      if (isDemoActive()) {
        // Demo: remembered on this device, nothing is sent to the API.
        if (user._id) useProfileOverrides.getState().save(user._id, clean);
        useSessionStore.getState().setUser({ ...current, ...clean });
      } else {
        try {
          // an empty mobile number is left out: the field is unique, so "" would collide with other users
          const { mobileNumber, ...rest } = clean;
          const response = await http.put<SessionUser>("/api/users/register", {
            _id: user._id,
            ...rest,
            ...(mobileNumber ? { mobileNumber } : {}),
          });
          useSessionStore.getState().setUser({ ...current, ...clean, ...response.data });
        } catch (error) {
          notify.error(error);
          return;
        }
      }
      notify.success("Profile updated");
      form.reset(clean);
      onDone?.();
    },
  });

  const canSubmit = useStore(form.store, (state) => state.canSubmit && state.isDirty && !state.isSubmitting);

  const text = (name: FieldName, label: string, options: { required?: boolean; kind?: "phone" | "email"; autoComplete?: string } = {}) => (
    <form.Field name={name}>
      {(field) => {
        const showErrors = field.state.meta.isDirty || field.state.meta.isTouched;
        const hasError = showErrors && field.state.meta.errors.length > 0;
        const id = `${idPrefix}-${name}`;
        const rule = options.kind ? kinds[options.kind] : undefined;
        return (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={id}>
              {label}
              {options.required && <span aria-hidden="true" className="text-destructive"> *</span>}
            </Label>
            <Input
              id={id}
              name={name}
              type={rule?.type ?? "text"}
              inputMode={rule?.inputMode}
              autoComplete={options.autoComplete}
              maxLength={rule?.maxLength}
              required={options.required}
              value={field.state.value}
              onChange={(event) => field.handleChange(rule?.filter ? rule.filter(event.target.value) : event.target.value)}
              onBlur={field.handleBlur}
              aria-invalid={hasError || undefined}
              aria-describedby={hasError ? `${id}-error` : undefined}
            />
            {hasError && <FieldError id={`${id}-error`} errors={field.state.meta.errors} />}
          </div>
        );
      }}
    </form.Field>
  );

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
      className="flex flex-col gap-5"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {text("firstName", "First name", { required: true, autoComplete: "given-name" })}
        {text("lastName", "Last name", { autoComplete: "family-name" })}
        {text("email", "Email", { required: true, kind: "email", autoComplete: "email" })}
        {text("mobileNumber", "Mobile number", { kind: "phone", autoComplete: "tel-national" })}
        <form.Field name="address">
          {(field) => {
            const hasError = (field.state.meta.isDirty || field.state.meta.isTouched) && field.state.meta.errors.length > 0;
            const id = `${idPrefix}-address`;
            return (
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label htmlFor={id}>Address</Label>
                <Textarea
                  id={id}
                  name="address"
                  rows={3}
                  value={field.state.value}
                  onChange={(event) => field.handleChange(event.target.value)}
                  onBlur={field.handleBlur}
                  aria-invalid={hasError || undefined}
                  aria-describedby={hasError ? `${id}-error` : `${id}-count`}
                />
                {hasError ? (
                  <FieldError id={`${id}-error`} errors={field.state.meta.errors} />
                ) : (
                  <p id={`${id}-count`} className="text-xs text-muted">
                    {field.state.value.length}/250
                  </p>
                )}
              </div>
            );
          }}
        </form.Field>
      </div>

      {isDemoActive() && <p className="text-xs text-muted">Saved on this device (demo)</p>}

      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            form.reset();
            onCancel?.();
          }}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={!canSubmit}>
          Save
        </Button>
      </div>
    </form>
  );
}
