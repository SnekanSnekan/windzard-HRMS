import "server-only";

/*
 * Candidate details out of résumé text, by pattern matching only.
 *
 * THE RULE THIS FILE IS BUILT AROUND: never invent information. Every field is
 * either copied from a span of the document or left absent. There is no model,
 * no inference and no "best guess" — if a pattern does not match, the field
 * comes back undefined and the admin types it in. A wrong auto-filled phone
 * number is worse than an empty one, because it looks reviewed.
 *
 * Only fields that already exist on models/Task.ts are produced. Skills have no
 * column on Task, so they are returned separately for the review UI and offered
 * as `remarks` text rather than being forced into an unrelated field.
 */

/** Keys this parser may fill. All optional; all exist on the Task model. */
export type ParsedCandidate = {
  candidateName?: string;
  candidateEmail?: string;
  candidatePhone?: string;
  candidateAlternatePhone?: string;
  candidateLocation?: string;
  candidateState?: string;
  CurrentOrganisation?: string;
  totalYearsOfExp?: string;
  currentCtc?: string;
  expectedCtc?: string;
  remarks?: string;
};

export type ParseResult = {
  fields: ParsedCandidate;
  /** Shown in the review UI; mapped into `remarks` only if the admin keeps it. */
  skills: string[];
  /** Which keys the parser actually filled, so the UI can mark them. */
  filled: string[];
};

/* ------------------------------------------------------------------ */

const clean = (value: string) =>
  value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const EMAIL = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

/*
 * Indian mobile numbers, which is what this HRMS handles: an optional +91 or 0
 * trunk prefix, then ten digits starting 6-9.
 *
 * Separators may fall ANYWHERE between the digits, not at fixed offsets — an
 * earlier version expected 3-3-4 and so missed the very common "98400 12345"
 * and "+91 98400 12345" groupings.
 *
 * The digit guards at both ends make the match cover a whole run, so a bare
 * "919840012345" is captured with its country code and normalised to the last
 * ten rather than being read from its third digit.
 */
const PHONE = /(?<!\d)(?:\+?\s*(?:91|0)[\s.-]*)?[6-9](?:[\s.-]?\d){9}(?!\d)/g;

/** Indian states and union territories, for the state field. */
const STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat",
  "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh",
  "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab",
  "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh",
  "Uttarakhand", "West Bengal", "Delhi", "Puducherry", "Chandigarh", "Jammu and Kashmir", "Ladakh",
];

/** A label and the value on the same line or the next one. */
function labelled(text: string, labels: string[], maxLength = 120): string | undefined {
  for (const label of labels) {
    const pattern = new RegExp(`${label}\\s*[:\\-–]\\s*([^\\n\\r]{1,${maxLength}})`, "i");
    const match = pattern.exec(text);
    const value = match?.[1] ? clean(match[1]) : "";
    if (value) return value;
  }
  return undefined;
}

/** Normalises a matched phone number to its last 10 digits. */
function normalisePhone(raw: string): string | undefined {
  const digits = raw.replace(/\D/g, "");
  const ten = digits.length > 10 ? digits.slice(-10) : digits;
  return ten.length === 10 && /^[6-9]/.test(ten) ? ten : undefined;
}

/**
 * The candidate's name.
 *
 * Tried in order of how much the document actually tells us:
 *  1. an explicit "Name:" label — unambiguous;
 *  2. the email's local part when it is clearly "first.last";
 *  3. the first line of the document, when it looks like a person's name
 *     (2-4 capitalised words, no digits, not a heading word).
 *
 * If none hold, no name is returned. Guessing here produces confident nonsense
 * like "Curriculum Vitae" as a candidate name.
 */
function findName(text: string, email?: string): string | undefined {
  const explicit = labelled(text, ["name", "candidate name", "full name"], 80);
  if (explicit && !/resume|curriculum|vitae|\d/i.test(explicit)) return explicit;

  const lines = text.split(/\r?\n/).map(clean).filter(Boolean);
  const HEADINGS = /^(resume|curriculum vitae|cv|profile|summary|objective|personal|contact|details)$/i;
  for (const line of lines.slice(0, 8)) {
    if (HEADINGS.test(line)) continue;
    if (/\d|@/.test(line)) continue;
    const words = line.split(" ");
    if (words.length < 2 || words.length > 4) continue;
    // every word capitalised, letters only (allow O'Brien, Jean-Luc)
    if (words.every((word) => /^[A-Z][A-Za-z'’-]{1,}$/.test(word))) return line;
  }

  if (email) {
    const local = email.split("@")[0];
    if (/^[a-z]+[._][a-z]+$/i.test(local)) {
      return local
        .split(/[._]/)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
        .join(" ");
    }
  }
  return undefined;
}

/** Years of experience, only when stated as a number next to the word. */
function findExperience(text: string): string | undefined {
  const labels = labelled(text, ["total experience", "years of experience", "experience"], 40);
  if (labels) {
    const match = /(\d{1,2}(?:\.\d)?)\s*\+?\s*(?:years?|yrs?)?/i.exec(labels);
    if (match) return match[1];
  }
  const inline = /(\d{1,2}(?:\.\d)?)\s*\+?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:experience|exp)\b/i.exec(text);
  return inline?.[1];
}

/** A CTC figure, kept as written (the model stores these as free text). */
function findCtc(text: string, labels: string[]): string | undefined {
  const value = labelled(text, labels, 60);
  if (!value) return undefined;
  // keep it only if it actually contains a figure
  return /\d/.test(value) ? value : undefined;
}

/** Skills listed under a Skills heading, or on a "Skills:" line. */
function findSkills(text: string): string[] {
  const inline = labelled(text, ["skills", "technical skills", "key skills", "core competencies"], 400);
  let raw = inline;

  if (!raw) {
    const block = /(?:^|\n)\s*(?:technical\s+|key\s+|core\s+)?skills\s*:?\s*\r?\n([\s\S]{0,400}?)(?:\r?\n\s*\r?\n|\r?\n\s*[A-Z][A-Za-z ]{3,}\s*:?\s*\r?\n|$)/i.exec(text);
    raw = block?.[1] ? clean(block[1]) : undefined;
  }
  if (!raw) return [];

  return raw
    .split(/[,;•|•]|\s{2,}/)
    .map((part) => clean(part).replace(/^[-–•]\s*/, ""))
    .filter((part) => part.length >= 2 && part.length <= 40)
    .slice(0, 20);
}

/* ------------------------------------------------------------------ */

/**
 * @param text plain text from ./extract.ts
 * @param hints values known from outside the document (e.g. the filename)
 */
export function parseResume(text: string, hints: { filename?: string } = {}): ParseResult {
  const fields: ParsedCandidate = {};
  if (!text || !text.trim()) return { fields, skills: [], filled: [] };

  /* email — the most reliable thing in a résumé */
  const emails = [...new Set((text.match(EMAIL) ?? []).map((value) => value.toLowerCase()))];
  if (emails[0]) fields.candidateEmail = emails[0];

  /* phones: first is the primary, a different second becomes the alternate */
  const phones = [...new Set((text.match(PHONE) ?? []).map(normalisePhone).filter((value): value is string => Boolean(value)))];
  if (phones[0]) fields.candidatePhone = phones[0];
  if (phones[1]) fields.candidateAlternatePhone = phones[1];

  /* name */
  const name = findName(text, fields.candidateEmail);
  if (name) fields.candidateName = name;

  /* location: an explicit label, else a state name appearing in the document */
  const location = labelled(text, ["location", "current location", "address", "city", "based in"], 160);
  if (location) fields.candidateLocation = location;

  const state = STATES.find((candidate) => new RegExp(`\\b${candidate}\\b`, "i").test(text));
  if (state) fields.candidateState = state;

  /* current employer */
  const employer = labelled(text, ["current company", "current organisation", "current organization", "currently working at", "employer"], 160);
  if (employer) fields.CurrentOrganisation = employer;

  /* experience and money */
  const experience = findExperience(text);
  if (experience) fields.totalYearsOfExp = experience;

  const current = findCtc(text, ["current ctc", "current salary", "present ctc"]);
  if (current) fields.currentCtc = current;

  const expected = findCtc(text, ["expected ctc", "expected salary"]);
  if (expected) fields.expectedCtc = expected;

  /* skills have no column on Task; offered as remarks text for the admin to keep or clear */
  const skills = findSkills(text);
  if (skills.length) fields.remarks = `Skills: ${skills.join(", ")}`;

  void hints;

  return { fields, skills, filled: Object.keys(fields) };
}
