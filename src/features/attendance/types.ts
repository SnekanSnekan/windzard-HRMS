import type { Doc } from "@/features/resources/use-resource";
import type { BreakSpan } from "./worked-time";

/** The user fields the attendance routes populate */
export type AttendanceUser = {
  _id: string;
  userType?: string;
  userCode?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
};

/** One Attendance document (src/models/Attendance.ts); punch times are strings in mixed formats */
export type Attendance = Doc & {
  user?: AttendanceUser | null;
  date?: string | null;
  officeIn?: string | null;
  officeOut?: string | null;
  lunchIn?: string | null;
  lunchOut?: string | null;
  breakIn?: string | null;
  breakOut?: string | null;
  /** earlier finished breaks; breakIn/breakOut hold the latest */
  breaks?: BreakSpan[] | null;
  buttonDisabledOfficeIn?: boolean;
  buttonDisabledLunchIn?: boolean;
  buttonDisabledLunchOut?: boolean;
  buttonDisabledBreakIn?: boolean;
  buttonDisabledBreakOut?: boolean;
  buttonDisabledOfficeOut?: boolean;
  totalWorkingHours?: string | null;
  ipAddress?: string | null;
  status?: string | null;
};

export type PunchField = "officeIn" | "lunchIn" | "lunchOut" | "breakIn" | "breakOut" | "officeOut";
