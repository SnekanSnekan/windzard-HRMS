import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { HttpError, requireUser } from "@/server/auth/session";
import { canReadObject } from "@/server/storage/authorize";
import { parseObjectKey } from "@/server/storage/paths";
import { StorageError, downloadObject } from "@/server/storage/service";
import { extractResumeText } from "@/server/resume/extract";
import { parseResume } from "@/server/resume/parse";

/*
 * Read uploaded résumés and return the candidate details found in them, for the
 * admin to review before anything is saved.
 *
 * Nothing is written here — no task, no file, no database row. The response is
 * a draft per résumé, and the Add Task form submits whatever the admin leaves
 * in the fields.
 *
 * Authorization is the same shape as /api/files/sign: a session is required and
 * every key is authorized individually against the matrix in
 * src/server/storage/authorize.ts, so a caller cannot name a key belonging to
 * another module (a candidate's résumé under job-applications, say) and have the
 * server read it out for them.
 *
 * No AI service is involved: pdf-parse / mammoth decode the text and
 * src/server/resume/parse.ts matches patterns. Unmatched fields come back
 * absent rather than guessed.
 */

const MAX_FILES = 10;

export type ResumeDraft = {
  key: string;
  filename: string;
  extracted: boolean;
  fields: Record<string, string>;
  skills: string[];
  filled: string[];
  error?: string;
};

export async function POST(request: NextRequest) {
  try {
    const session = await requireUser(request);

    const body = await request.json().catch(() => null);
    const keys = body && Array.isArray(body.keys) ? body.keys : null;
    if (!keys) return NextResponse.json({ message: "Expected a list of file keys" }, { status: 400 });
    if (keys.length > MAX_FILES) {
      return NextResponse.json({ message: `Too many files at once (maximum ${MAX_FILES})` }, { status: 400 });
    }

    const drafts: ResumeDraft[] = [];

    for (const raw of keys) {
      if (typeof raw !== "string") continue;

      const parsed = parseObjectKey(raw);
      // a malformed key and a forbidden one are answered identically, exactly
      // as the signing route does, so this cannot be used to probe for files
      if (!parsed || !canReadObject(parsed, session)) {
        drafts.push({ key: raw, filename: "", extracted: false, fields: {}, skills: [], filled: [], error: "That file could not be read" });
        continue;
      }

      // {uuid}-{name}: the name the uploader chose starts after the uuid and dash
      const filename = (raw.split("/").pop() ?? "").slice(37);

      try {
        const bytes = await downloadObject(raw);
        const { text, extracted, error } = await extractResumeText(bytes, filename);
        const { fields, skills, filled } = extracted ? parseResume(text, { filename }) : { fields: {}, skills: [], filled: [] };

        drafts.push({
          key: raw,
          filename,
          extracted,
          // only defined values travel, so the form never receives "undefined"
          fields: Object.fromEntries(Object.entries(fields).filter(([, value]) => typeof value === "string" && value !== "")) as Record<string, string>,
          skills,
          filled,
          ...(error ? { error } : {}),
        });
      } catch (error) {
        /*
         * One unreadable file must not lose the whole batch: the admin still
         * gets a row for it and types the details in. The reason is reported,
         * never the driver's text.
         */
        console.error("resume draft failed:", error instanceof Error ? error.message : error);
        drafts.push({
          key: raw,
          filename,
          extracted: false,
          fields: {},
          skills: [],
          filled: [],
          error: error instanceof StorageError ? error.message : "This file could not be read. Please enter the details.",
        });
      }
    }

    return NextResponse.json({ drafts, message: "Resumes read successfully" });
  } catch (error) {
    if (error instanceof HttpError || error instanceof StorageError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("resume extract failed:", error);
    return NextResponse.json({ message: "Those files could not be read" }, { status: 500 });
  }
}
