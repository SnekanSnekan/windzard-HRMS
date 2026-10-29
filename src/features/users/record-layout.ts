/**
 * How the employee record is arranged, and which icon each field wears.
 *
 * The record page follows the profile page (src/features/profile/profile-page.tsx):
 * a tinted identity band, a narrow "Personal Information" card beside a set of
 * tabs, and every value on an icon-chip row rather than as a bare label over a
 * string. Three things that layout needs are decided here instead of inside the
 * component, because all three can be got wrong silently:
 *
 *   1. WHICH FIELDS SIT WHERE. Tabs mean a field is only ever on one of them,
 *      so a field left out of every tab simply disappears from the record —
 *      nothing breaks and nothing warns. ./fields is edited often (it gained
 *      Gender as a select, a User Code label and six re-marked salary fields in
 *      one week), so the split is data, and a test asserts that every field in
 *      `allFields` is reachable exactly once (tests/forms/user-record-layout.test.mjs).
 *
 *   2. THE ICONS. The profile page writes one `Detail` per field with its icon
 *      chosen by hand, which works for its seven. This record has fifty-four,
 *      so the icon comes from the field's `kind` — a date gets a calendar, an
 *      amount a rupee — with a by-name override only where the kind is too
 *      general to say anything ("text" for a bank name and for a religion).
 *
 *   3. THE ORDER. The tabs run in the order the form collects the sections, so
 *      somebody who filled the form in finds the record laid out the way they
 *      typed it.
 */
import {
  BadgeCheck,
  BookOpen,
  Briefcase,
  Building2,
  Cake,
  CalendarCheck,
  CalendarDays,
  ClipboardCheck,
  Clock,
  Coins,
  CreditCard,
  Droplet,
  GraduationCap,
  Hash,
  Heart,
  IdCard,
  Landmark,
  Link,
  List,
  ListChecks,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Paperclip,
  PenLine,
  Percent,
  Phone,
  PhoneCall,
  PiggyBank,
  Receipt,
  ShieldCheck,
  Smartphone,
  User,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import type { FieldKind } from "@/fields/kinds";
import type { FieldConfig } from "@/features/resources/types";
import { allFields } from "./fields";

/**
 * The identity card, beside the tabs — what you came to the page for.
 *
 * These are `basic` fields, and the Work tab shows that section MINUS this
 * list (see `workFields`), so none of them is printed twice and none is lost.
 *
 * First and Last Name are here although the band above already prints the full
 * name in full: the profile page repeats its own name the same way, and a
 * record that shows a name only as a heading cannot tell you which half of it
 * is the surname.
 */
export const IDENTITY_FIELDS = [
  "titles",
  "firstName",
  "lastName",
  "userCode",
  "email",
  "mobileNumber",
  "userType",
  "activeStatus",
  "workLocation",
  "joinedDate",
] as const;

/**
 * Not shown, and not a gap in the record.
 *
 * `toFormState` blanks the password on purpose and the API never returns it, so
 * the row could only ever read "Password -". On a form that blank means "leave
 * it alone"; on a record it would claim the employee has no password.
 */
export const HIDDEN_FIELDS = ["password"] as const;

export type RecordCard = {
  /** The anchor id, and the key. */
  id: string;
  title: string;
  icon: LucideIcon;
  /**
   * Which section of ./fields this card prints, or the repeater/checklist it
   * renders. `basic` means "the section minus the identity card".
   */
  body: "basic-rest" | "section" | "education" | "experience" | "checklist";
  /** The ./fields section id, for `body: "section"`. */
  section?: string;
};

export type RecordTab = { id: string; label: string; icon: LucideIcon; cards: RecordCard[] };

/** The tabs, in the order the form collects the sections. */
export const RECORD_TABS: RecordTab[] = [
  {
    id: "work",
    label: "Work",
    icon: Briefcase,
    cards: [{ id: "work-info", title: "Work Information", icon: Briefcase, body: "basic-rest" }],
  },
  {
    id: "personal",
    label: "Personal",
    icon: IdCard,
    cards: [{ id: "personal-info", title: "Personal Details", icon: IdCard, body: "section", section: "personal" }],
  },
  {
    id: "pay",
    label: "Salary",
    icon: Wallet,
    cards: [
      { id: "salary-info", title: "Salary Details", icon: Wallet, body: "section", section: "salary" },
      { id: "bank-info", title: "Bank Details", icon: Landmark, body: "section", section: "bank" },
      { id: "earnings-info", title: "Earnings Per Month", icon: Coins, body: "section", section: "earnings" },
    ],
  },
  {
    id: "history",
    label: "Experience",
    icon: GraduationCap,
    cards: [
      { id: "education-info", title: "Education", icon: GraduationCap, body: "education" },
      { id: "experience-info", title: "Employment Experience", icon: Briefcase, body: "experience" },
    ],
  },
  {
    id: "documents",
    label: "Documents",
    icon: ClipboardCheck,
    cards: [{ id: "checklist-info", title: "Document Checklist", icon: ClipboardCheck, body: "checklist" }],
  },
];

/** The `basic` section minus whatever the identity card already printed. */
export const workFields = (basic: FieldConfig[]): FieldConfig[] =>
  basic.filter((field) => !IDENTITY_FIELDS.includes(field.name as (typeof IDENTITY_FIELDS)[number]) && !HIDDEN_FIELDS.includes(field.name as (typeof HIDDEN_FIELDS)[number]));

/** The identity card's fields, in the order above rather than the form's. */
export const identityFields = (basic: FieldConfig[]): FieldConfig[] =>
  IDENTITY_FIELDS.map((name) => basic.find((field) => field.name === name)).filter((field): field is FieldConfig => Boolean(field));

/**
 * A reasonable icon for anything, from its kind.
 *
 * Every kind is listed rather than defaulted, so a kind added to
 * src/fields/kinds.ts is a type error here instead of a silent blank chip.
 */
const BY_KIND: Record<FieldKind, LucideIcon> = {
  name: User,
  code: Hash,
  text: Receipt,
  notes: MapPin,
  email: Mail,
  phone: Phone,
  pincode: MapPin,
  integer: Hash,
  amount: Coins,
  percent: Percent,
  year: CalendarDays,
  date: CalendarDays,
  datetime: Clock,
  pan: Receipt,
  gstin: Receipt,
  ifsc: Building2,
  url: Link,
  aadhaar: IdCard,
  "account-number": CreditCard,
  upi: Smartphone,
  password: Lock,
  month: CalendarDays,
  time: Clock,
  select: List,
  multiselect: ListChecks,
  files: Paperclip,
};

/**
 * Where the kind is too general to mean anything.
 *
 * Most of these are `text` or `select`, which say nothing on their own: a bank
 * name, a religion and a working shift are all "text" and all want different
 * chips. Anything absent falls through to its kind, which is why this list is
 * short and does not have to be kept in step with ./fields.
 */
const BY_NAME: Record<string, LucideIcon> = {
  workEmail: Mail,
  altMobileNumber: PhoneCall,
  workLocation: MapPin,
  department: Building2,
  designation: Briefcase,
  signedBy: PenLine,
  joinedDate: CalendarCheck,
  relievedReason: LogOut,
  userType: Users,
  activeStatus: BadgeCheck,
  titles: UserRound,
  jobType: Briefcase,
  workingShift: Clock,
  workingFor: Building2,
  dob: Cake,
  fatherName: Users,
  motherName: Users,
  spouseName: Heart,
  maritalStatus: Heart,
  religion: BookOpen,
  gender: UserRound,
  bloodGroup: Droplet,
  grossCtc: Wallet,
  grossSalaryPerMonth: Wallet,
  esiNumber: ShieldCheck,
  pfNumber: PiggyBank,
  bankName: Landmark,
  bankBranch: MapPin,
  accountHolderName: User,
  empExpDetails: Briefcase,
  documentChecklist: ListChecks,
  institutionName: GraduationCap,
  exEmployerName: Building2,
  empDesignation: Briefcase,
};

/** The chip for one field. */
export const fieldIcon = (field: Pick<FieldConfig, "name" | "kind">): LucideIcon => BY_NAME[field.name] ?? BY_KIND[field.kind];

/**
 * Every field name the record page prints, once each.
 *
 * Exported for the test rather than used by the page: the page builds its cards
 * from `RECORD_TABS`, and this walks the same data to say what that comes to.
 */
export const displayedFieldNames = (sectionFields: (sectionId: string) => FieldConfig[], repeaterNames: string[]): string[] => {
  const names = identityFields(sectionFields("basic")).map((field) => field.name);
  for (const tab of RECORD_TABS) {
    for (const card of tab.cards) {
      if (card.body === "basic-rest") names.push(...workFields(sectionFields("basic")).map((field) => field.name));
      else if (card.body === "section" && card.section) names.push(...sectionFields(card.section).map((field) => field.name));
      else if (card.body === "checklist") names.push(...sectionFields("checklist").map((field) => field.name));
      else if (card.body === "experience") names.push("empExpDetails");
    }
  }
  return [...names, ...repeaterNames];
};

/** Every field ./fields declares, minus the ones deliberately not shown. */
export const expectedFieldNames = (): string[] =>
  allFields.map((field) => field.name).filter((name) => !HIDDEN_FIELDS.includes(name as (typeof HIDDEN_FIELDS)[number]));
