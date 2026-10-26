/*
 * Upload limits, in one place and safe on both sides of the wire.
 *
 * The server is still the authority — src/server/storage/service.ts re-checks
 * every upload — but the browser needs the same numbers to refuse an oversized
 * file before spending minutes sending it. Keeping them here, in a module with
 * no server imports and no secrets, means the two can never drift.
 *
 * Kinds, and why there are four rather than three:
 *
 *   resume      5MB   candidate résumés (public careers page). Unchanged.
 *   photo       5MB   employee passport photo. Unchanged.
 *   document   10MB   payslips, employee letters, user documents. Unchanged.
 *   attachment 25MB   Task, Sales Task, Notice and Event attachments.
 *
 * `attachment` exists so those four modules can be raised without also raising
 * payslips and employee documents, which shared the `document` kind.
 */

export type UploadKind = "resume" | "photo" | "document" | "attachment";

const MB = 1024 * 1024;

/** The office-document set the attachment modules have always accepted. */
const OFFICE_EXTENSIONS = ["pdf", "doc", "docx", "xls", "xlsx", "jpg", "jpeg", "png", "webp"];
const OFFICE_MIME_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "image/jpeg",
  "image/png",
  "image/webp",
];

export const UPLOAD_LIMITS: Record<UploadKind, { maxBytes: number; extensions: string[]; mimeTypes: string[] }> = {
  resume: {
    maxBytes: 5 * MB,
    extensions: ["pdf", "doc", "docx"],
    mimeTypes: [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ],
  },
  photo: {
    maxBytes: 5 * MB,
    extensions: ["jpg", "jpeg", "png", "webp", "avif"],
    mimeTypes: ["image/jpeg", "image/png", "image/webp", "image/avif"],
  },
  document: {
    maxBytes: 10 * MB,
    extensions: OFFICE_EXTENSIONS,
    mimeTypes: OFFICE_MIME_TYPES,
  },
  /** Task / Sales Task / Notice / Event attachments. Same types, larger ceiling. */
  attachment: {
    maxBytes: 25 * MB,
    extensions: OFFICE_EXTENSIONS,
    mimeTypes: OFFICE_MIME_TYPES,
  },
};

/** Which limit set each storage module is held to. */
export const MODULE_UPLOAD_KIND = {
  "job-applications": "resume",
  "user-photos": "photo",
  "user-documents": "document",
  "employee-letters": "document",
  payslips: "document",
  tasks: "attachment",
  notices: "attachment",
  events: "attachment",
  "sales-tasks": "attachment",
} as const satisfies Record<string, UploadKind>;

export type UploadModule = keyof typeof MODULE_UPLOAD_KIND;

export const uploadKindFor = (module: UploadModule): UploadKind => MODULE_UPLOAD_KIND[module];

export const maxBytesForModule = (module: UploadModule): number => UPLOAD_LIMITS[uploadKindFor(module)].maxBytes;

/** The largest upload any module permits — used for the pre-parse body check. */
export const MAX_UPLOAD_BYTES = Math.max(...Object.values(UPLOAD_LIMITS).map((limit) => limit.maxBytes));

/** "25 MB" / "10 MB" — for a message a person reads. */
export const formatMb = (bytes: number) => `${Math.round((bytes / MB) * 10) / 10} MB`;
