/*
 * An uploaded letterhead: a company's own A4 artwork that a letter prints on,
 * in place of one of the four built-in designs.
 *
 * The image carries everything that is not the letter (logo, colours, contact
 * footer), so the sheet only needs to know where the words may go. Those three
 * margins are the admin's, set against the live preview, because nothing can
 * tell from the picture where its masthead ends.
 *
 * Client-safe: the editor, the schema and the sheet all read it.
 */

import { z } from "zod";

import { classifyFileRef } from "@/lib/file-ref";

/** The `design` value a template stores when it prints on an uploaded image. */
export const CUSTOM_DESIGN = "custom";

export type Letterhead = {
  /** storage key (or a legacy / demo URL) of the PNG or JPG */
  file: string;
  /** room left above the words, in sheet pixels (the sheet is 794 x 1123) */
  top: number;
  /** room left below the words */
  bottom: number;
  /** room left at each side */
  x: number;
};

/** Where each margin may be set, and where a new upload starts. */
export const LETTERHEAD_MARGINS = {
  top: { label: "Top margin", min: 0, max: 500, initial: 200 },
  bottom: { label: "Bottom margin", min: 0, max: 500, initial: 180 },
  x: { label: "Side margins", min: 24, max: 200, initial: 56 },
} as const;

export type MarginKey = keyof typeof LETTERHEAD_MARGINS;

const margin = (key: keyof typeof LETTERHEAD_MARGINS) => {
  const { label, min, max } = LETTERHEAD_MARGINS[key];
  return z.coerce
    .number({ error: `${label} is required` })
    .int(`${label} must be a whole number`)
    .min(min, `${label} must be at least ${min}`)
    .max(max, `${label} can be at most ${max}`);
};

/**
 * An uploaded letterhead: a key in the letterheads module, a legacy URL, or a
 * demo upload (the image itself as a data: URL; 5 MB encodes to about 7 million
 * characters).
 */
export const letterheadSchema = z.object({
  file: z
    .string({ error: "Upload a letterhead image" })
    .trim()
    .max(7_500_000, "The letterhead must be 5 MB or smaller")
    .refine((value) => {
      const kind = classifyFileRef(value);
      if (kind === "ephemeral") return true;
      if (value.length > 2048) return false;
      return kind === "legacy" || (kind === "supabase" && value.startsWith("letterheads/"));
    }, "The letterhead upload did not complete"),
  top: margin("top"),
  bottom: margin("bottom"),
  x: margin("x"),
});

export const newLetterhead = (file: string): Letterhead => ({
  file,
  top: LETTERHEAD_MARGINS.top.initial,
  bottom: LETTERHEAD_MARGINS.bottom.initial,
  x: LETTERHEAD_MARGINS.x.initial,
});

/** The uploaded letterhead a template prints on, or null for a built-in design. */
export const customLetterhead = (design?: string | null, letterhead?: Letterhead | null): Letterhead | null =>
  design === CUSTOM_DESIGN && letterhead?.file ? letterhead : null;

export const sameLetterhead = (a?: Letterhead | null, b?: Letterhead | null) =>
  (a?.file ?? "") === (b?.file ?? "") && a?.top === b?.top && a?.bottom === b?.bottom && a?.x === b?.x;
