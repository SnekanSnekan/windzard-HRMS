import { z } from "zod";

import { DESIGN_KEYS } from "./designs";
import { LETTER_KEYS, isBodyDriven, type LetterKey } from "./template";

/*
 * Letter template and snapshot validation, shared by the editor and the API,
 * in the same shape as the other feature schemas.
 */

const keys = [LETTER_KEYS.joining, LETTER_KEYS.completion, LETTER_KEYS.offer, LETTER_KEYS.relieving] as const;

export const letterKeySchema = z.enum(keys);
export const letterDesignSchema = z.enum(DESIGN_KEYS);

/**
 * A saved edit. The server assigns the version; the body and the design are
 * the admin's.
 *
 * A letter written as paragraphs must keep at least one; the offer and
 * relieving letters have none to keep, because their wording lives in their
 * components and only the design is chosen here.
 */
export const letterTemplateSchema = z
  .object({
    key: letterKeySchema,
    title: z.string({ error: "A title is required" }).trim().min(1, "A title is required").max(200),
    body: z
      .array(z.string().trim().max(4000))
      .max(40, "That is more paragraphs than a letter should have")
      .default([]),
    design: letterDesignSchema.optional(),
  })
  .refine((value) => !isBodyDriven(value.key as LetterKey) || value.body.length > 0, {
    error: "The letter needs at least one paragraph",
    path: ["body"],
  });

export const letterSnapshotSchema = z.object({
  templateKey: letterKeySchema,
  templateVersion: z.coerce.number().int().min(1),
  record: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid id"),
  recordModel: z.string().trim().max(64).optional(),
  title: z.string().trim().max(200).optional(),
  body: z.array(z.string().trim().max(4000)).max(40),
  issuedOn: z.string().trim().max(64).optional(),
});

export type LetterTemplateInput = z.infer<typeof letterTemplateSchema>;
export type LetterSnapshotInput = z.infer<typeof letterSnapshotSchema>;
