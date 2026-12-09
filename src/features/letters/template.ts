import { workingShiftOf } from "@/lib/shift";
import type { Letterhead } from "./letterhead";
import {
  letterKind,
  letterAmount,
  letterTypeWord,
  longDate,
  refName,
  ymd,
  type EmployeeLetter,
  type Internship,
} from "./lib";

/*
 * Internship letter templates: the wording, and how a stored template is
 * filled in.
 *
 * The copy below is transcribed from the issued letters, word for word,
 * including the quirks the originals carry — "for 3 months", "Chennai Branch",
 * the "mr." title case, "of from", the double space in "[Roll No:  ]" and
 * Rs.NaN/- when the stipend parts are missing (ledger #39). Nothing here is
 * rewritten; an edit is something an admin makes in the template editor, which
 * stores a new version.
 *
 * These are the DEFAULTS. Once a template is saved in MongoDB the stored
 * version wins; these keep the letters rendering before anything is seeded and
 * if the API cannot be reached.
 *
 * `**…**` marks a bold run. `{{name}}` is a placeholder, filled by `fillBody`.
 */

export const LETTER_KEYS = {
  joining: "internship-joining",
  completion: "internship-completion",
  offer: "employee-offer",
  relieving: "employee-relieving",
} as const;

/**
 * Which letters are written as paragraphs an admin can edit. The offer and
 * relieving letters are not: their layout is a table and a details block, so
 * their template carries the design and the title and nothing else.
 */
export const BODY_DRIVEN: LetterKey[] = [
  LETTER_KEYS.joining,
  LETTER_KEYS.completion,
  LETTER_KEYS.offer,
  LETTER_KEYS.relieving,
];

export const isBodyDriven = (key: LetterKey) => BODY_DRIVEN.includes(key);

/** Which letters belong to an employee record rather than an internship. */
export const isEmployeeLetterKey = (key: LetterKey) =>
  key === LETTER_KEYS.offer || key === LETTER_KEYS.relieving;

/** How each letter is named wherever one has to be picked. */
export const LETTER_LABELS: Record<LetterKey, string> = {
  [LETTER_KEYS.joining]: "Internship Joining Letter",
  [LETTER_KEYS.completion]: "Internship Completion Letter",
  [LETTER_KEYS.offer]: "Offer Letter",
  [LETTER_KEYS.relieving]: "Relieving Letter",
};

export type LetterKey = (typeof LETTER_KEYS)[keyof typeof LETTER_KEYS];

export type LetterTemplate = {
  key: LetterKey;
  version: number;
  title: string;
  body: string[];
  /** the letterhead this letter prints on; absent means the default */
  design?: string;
  /** the uploaded image and its margins, when `design` is "custom" */
  letterhead?: Letterhead | null;
};

export const DEFAULT_TEMPLATES: Record<LetterKey, LetterTemplate> = {
  [LETTER_KEYS.joining]: {
    key: LETTER_KEYS.joining,
    version: 1,
    title: "SUB: INTERNSHIP OFFER OF APPOINTMENT",
    body: [
      "Dear {{name}} **[Roll No:  {{registerNumber}} ]** ,",
      "We are pleased to offer you the position of **{{department}}** for 3 months at **{{company}}, Chennai Branch,** we believe your skills and experience are suitable to work in our organization.",
      "1.Your commencement of employment will be effective with  **{{company}}** from **{{joinedDate}}.**",
      "2.The working days will be started from Monday to Saturday. The working hours would be Full-Time.",
      "3. Your monthly stipend will be **Rs.{{stipend}}/- per month,** you will receive a variable number of incentives based on your performance. After the completion of your target.",
      "4. The certificates and the documents produced by you will be subjected to verifications and in case of any discrepancies found during the scrutiny of the documents, the offer extended by the Company shall stand automatically withdrawn.",
      "We welcome you and we are confident that you will contribute in building **{{company}}** into a world-class organization.",
      "**For {{company}}**",
    ],
  },
  [LETTER_KEYS.completion]: {
    key: LETTER_KEYS.completion,
    version: 1,
    title: "SUB: INTERNSHIP COMPLETION LETTER",
    body: [
      "We are glad to inform you that **{{name}}** of from **{{institution}}**, with Register Number: **{{registerNumber}}**, has successfully completed his internship at **{{company}}** from **{{joinedDate}} to {{completionDate}}.**",
      "During his internship, he was exposed to the various activities under the **{{department}}** ,",
      "We found him extremely inquisitive and hard working. He was very much interested to learn the functions of our core division and willing to put his efforts and get into the depth of the subject to understand it better.",
      "His association with us was very fruitful and we wish him all the best in his future endeavours.",
      "**For {{company}}**",
    ],
  },
  /*
   * The offer and relieving letters, transcribed from their components word
   * for word — the quirks included: "Rs.₹", the repeated term numbered
   * "4.", the lower-case "windzard technologies private limited" and the
   * hard-coded "Windzard Ecommerce Private Limited" (ledger #39).
   *
   * Their employee block, the compensation table and the signature rows are
   * laid out by the component; everything an admin can reword is here.
   */
  [LETTER_KEYS.offer]: {
    key: LETTER_KEYS.offer,
    version: 1,
    title: "Subject: {{letterType}} Letter",
    body: [
      "Dear ** {{firstName}} {{lastName}},**",
      "We are pleased to offer you the position of **{{designation}}** at Windzard Technologies Private Limited,**{{location}}**, we believe your skills and experience are suitable to work in our organization",
      "1. Your commencement of employment will be effective with windzard technologies private limited from **{{joinedDate}} **",
      "Your monthly salary will be **Rs.₹{{salary}}/- per month**, you will receive a variable amount of incentives based on your performance. After the completion of the probationary period, you will be eligible for the leave as per the companies’ policies",
      "2. The working days will be started from **Monday to Friday and monthly two Saturday as a holiday**. The working hours would be **10 am to 7 pm total of 9 hours including 45 minutes of break.**",
      "3. The certificates and the documents produced by you will be **subjected to verifications **and in case of any discrepancies found during the scrutiny of the documents, the offer extended by the Company shall stand automatically withdrawn.",
      "4. The certificates and the documents produced by you will be subjected to verifications and in case of any discrepancies found during the scrutiny of the documents, the offer extended by the Company shall stand automatically withdrawn.",
      "We welcome you and we are confident that you will contribute in building Windzard Technologies Private Limited into a world-class organization.\n** Best Wishes,**",
    ],
  },
  [LETTER_KEYS.relieving]: {
    key: LETTER_KEYS.relieving,
    version: 1,
    title: "To Whomsoever It May Concern ",
    body: [
      "This is Certify that **{{title}}.{{firstName}} {{lastName}}** was designated as \" **{{designation}}** \" with Windzard Ecommerce Private Limited ** {{joinedDate}} Till {{relievedDate}} **",
      "We thank you for your services to this company and wish you the best of luck in all your future endeavors",
      " **Best Wishes,** ",
    ],
  },
};

/** The company details printed on every letter, exactly as the originals show them. */
export const LETTERHEAD = {
  name: "WINDZARD TECHNOLOGIES PRIVATE LIMITED",
  tagline: "“The Art of Software Development”",
  address: "No 7, 3rd Floor Meddavakkam Tank Road, Kelly’s, Chennai – 600 010",
  phone: "+91 9150656757",
  email: "admin@windzardtechnologies.com",
  /** as the offer and relieving letters' footer has always printed it */
  website: "windzardtechnologies.com",
  note: "This is computer generated receipt and does not require physical signature.",
  city: "Chennai, Tamilnadu",
  /** the original logo asset, used for the header mark and the watermark */
  logo: "/assets/windzardtech.png",
} as const;

/** Which template a record asks for. */
export const templateKeyOf = (record: Pick<Internship, "internshipLetterType">): LetterKey =>
  letterKind(record.internshipLetterType) === "completion" ? LETTER_KEYS.completion : LETTER_KEYS.joining;

/** The values a template's placeholders stand for, read off the record. */
export function templateValues(record: Internship): Record<string, string> {
  const user = record.user;
  return {
    name: `${user?.titles ?? ""}.${user?.firstName ?? ""} ${user?.lastName ?? ""}`,
    registerNumber: record.registerNumber ?? "",
    department: record.department?.name ?? "",
    company: record.workingFor ?? "",
    institution: record.institutionName ?? "",
    joinedDate: longDate(user?.joinedDate),
    completionDate: longDate(record.completionDate),
    // the figure typed on this internship, or the user's earnings total
    stipend: letterAmount(record.stipend, user),
  };
}

/**
 * What an offer or relieving letter's placeholders stand for. The dates keep
 * the legacy `ymd` format, so the wording comes out exactly as the components
 * printed it.
 */
export function employeeTemplateValues(record: EmployeeLetter): Record<string, string> {
  const user = record.user;
  return {
    title: user?.titles ?? "",
    firstName: user?.firstName ?? "",
    lastName: user?.lastName ?? "",
    employeeId: user?.userCode ?? "",
    designation: refName(user?.designation),
    location: refName(user?.workLocation),
    shift: workingShiftOf(user?.workingShift),
    letterType: letterTypeWord(record.letterType),
    joinedDate: ymd(user?.joinedDate),
    relievedDate: ymd(record.relievedDate),
    // the figure typed on this letter, or the user's earnings total
    salary: letterAmount(record.salary, user),
  };
}

/** The placeholders each letter offers, with what they stand for. */
export const PLACEHOLDERS: Record<LetterKey, { token: string; meaning: string }[]> = {
  [LETTER_KEYS.joining]: [],
  [LETTER_KEYS.completion]: [],
  [LETTER_KEYS.offer]: [],
  [LETTER_KEYS.relieving]: [],
};

const INTERNSHIP_PLACEHOLDERS = [
  { token: "{{name}}", meaning: "Title, first and last name" },
  { token: "{{registerNumber}}", meaning: "Register / roll number" },
  { token: "{{department}}", meaning: "Department" },
  { token: "{{company}}", meaning: "Working for" },
  { token: "{{institution}}", meaning: "Institution name" },
  { token: "{{joinedDate}}", meaning: "Joined date" },
  { token: "{{completionDate}}", meaning: "Completion date" },
  { token: "{{stipend}}", meaning: "Total stipend" },
];

const EMPLOYEE_PLACEHOLDERS = [
  { token: "{{title}}", meaning: "Title (mr, ms)" },
  { token: "{{firstName}}", meaning: "First name" },
  { token: "{{lastName}}", meaning: "Last name" },
  { token: "{{employeeId}}", meaning: "Employee code" },
  { token: "{{designation}}", meaning: "Designation" },
  { token: "{{location}}", meaning: "Work location" },
  { token: "{{shift}}", meaning: "Working shift" },
  { token: "{{letterType}}", meaning: "Letter type" },
  { token: "{{joinedDate}}", meaning: "Joined date" },
  { token: "{{relievedDate}}", meaning: "Relieved date" },
  { token: "{{salary}}", meaning: "Total monthly salary" },
];

PLACEHOLDERS[LETTER_KEYS.joining] = INTERNSHIP_PLACEHOLDERS;
PLACEHOLDERS[LETTER_KEYS.completion] = INTERNSHIP_PLACEHOLDERS;
PLACEHOLDERS[LETTER_KEYS.offer] = EMPLOYEE_PLACEHOLDERS;
PLACEHOLDERS[LETTER_KEYS.relieving] = EMPLOYEE_PLACEHOLDERS;

/** Replaces every {{placeholder}}; an unknown one is left as it was written. */
export const fillText = (text: string, values: Record<string, string>) =>
  text.replace(/\{\{(\w+)\}\}/g, (whole, key: string) => (key in values ? values[key] : whole));

/** The template's paragraphs with the record's values in them. */
export const fillBody = (body: string[], values: Record<string, string>) =>
  body.map((paragraph) => fillText(paragraph, values));

export type Run = { text: string; bold: boolean; break?: boolean };

/**
 * Splits `a **b** c` into runs, so the renderer can bold without
 * dangerouslySetInnerHTML. A newline inside a paragraph becomes a run marked
 * `break`, which the renderer draws as a line break — the originals use one
 * between the closing sentence and "Best Wishes,".
 */
export function toRuns(paragraph: string): Run[] {
  return paragraph
    .split(/(\*\*[^*]*\*\*)/g)
    .filter((part) => part !== "")
    .flatMap((part) => {
      if (part.startsWith("**") && part.endsWith("**")) return [{ text: part.slice(2, -2), bold: true }];
      return part
        .split("\n")
        .flatMap((line, index) => (index === 0 ? [{ text: line, bold: false }] : [{ text: "", bold: false, break: true }, { text: line, bold: false }]))
        .filter((run) => run.text !== "" || run.break);
    });
}
