import { z } from "zod";

/*
 * Auth validation shared by the forms and the /api/users routes, so the browser
 * and the server enforce the same rules.
 */

export const passwordSchema = z
  .string({ error: "Password is required" })
  .min(1, "Password is required")
  .min(8, "Use at least 8 characters")
  .regex(/[a-z]/, "Add a lower-case letter")
  .regex(/[A-Z]/, "Add an upper-case letter")
  .regex(/\d/, "Add a number")
  .regex(/[^A-Za-z0-9]/, "Add a symbol");

export const emailSchema = z.string({ error: "Email is required" }).trim().min(1, "Email is required").email("Enter a valid email address");

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string({ error: "Password is required" }).min(1, "Password is required"),
});

export const registerSchema = z.object({
  name: z
    .string({ error: "Full name is required" })
    .trim()
    .min(1, "Full name is required")
    .min(2, "Enter at least 2 characters")
    .max(80, "Use at most 80 characters"),
  email: emailSchema,
  password: passwordSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string({ error: "Current password is required" }).min(1, "Current password is required"),
  newPassword: passwordSchema,
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

/** First validation message, for `{ message }` API errors */
export const firstIssue = (error: z.ZodError) => error.issues[0]?.message ?? "Invalid request";
