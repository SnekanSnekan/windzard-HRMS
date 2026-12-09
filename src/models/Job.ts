import mongoose from "mongoose";

import { DEFAULT_APPLICATION_STATUSES } from "@/features/jobs/schemas";

/*
 * A job opening, and the public posting that goes with it.
 *
 * `publicId` is the only thing a candidate ever sees of this record: it is the
 * last segment of the shareable /apply/<publicId> URL. It is a random token
 * rather than the Mongo _id so that the application page cannot be used to
 * enumerate records or to guess ids anywhere else in the API.
 *
 * `status` drives both the admin table and public access: only an "open" job
 * can be fetched by the public route or receive applications. Closing a job
 * keeps it (and its applicants) for the record.
 */
const jobSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      required: true,
      trim: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
    },
    description: {
      type: String,
      trim: true,
    },
    requirements: {
      type: String,
      trim: true,
    },
    /** free text, as the legacy screens hold experience ("2-4 years") */
    experience: {
      type: String,
      trim: true,
    },
    location: {
      type: String,
      trim: true,
    },
    /** Full Time | Part Time | Internship | Contract | Temporary */
    employmentType: {
      type: String,
      trim: true,
      default: "Full Time",
    },
    /** last date to apply; an empty value means no deadline */
    deadline: {
      type: Date,
      default: null,
    },
    /** optional picture shown on the public apply page: a storage key */
    image: {
      type: String,
      default: null,
    },
    /**
     * This job's applicant statuses, in order (the admin edits them on the
     * applicants page). The first is what a new application starts as.
     */
    applicationStatuses: {
      type: [String],
      default: () => [...DEFAULT_APPLICATION_STATUSES],
    },
    /** open | closed */
    status: {
      type: String,
      trim: true,
      default: "open",
      index: true,
    },
    /**
     * The shareable token in /apply/<publicId>. Generated here rather than in
     * the route so every create path gets one, including the shared CRUD POST.
     */
    publicId: {
      type: String,
      required: true,
      unique: true,
      index: true,
      default: () => crypto.randomUUID().replace(/-/g, "").slice(0, 16),
    },
  },
  { timestamps: true }
);

const Job = mongoose.models.Job || mongoose.model("Job", jobSchema);

export default Job;
