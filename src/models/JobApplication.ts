import mongoose from "mongoose";

/*
 * One candidate's application to one job, submitted from the public
 * /apply/<publicId> page without a login.
 *
 * Only fullName, phone and resume are required — the brief is explicit that
 * everything else is optional, so a candidate can apply from a phone in under
 * a minute. The optional fields are stored as sent rather than normalised.
 *
 * The (job, phone) unique index is what stops a double submission: the same
 * number cannot apply to the same job twice, whether from a double-clicked
 * button or a refreshed tab. It is scoped to the job, so applying to a second
 * opening is still fine.
 */
const jobApplicationSchema = new mongoose.Schema(
  {
    job: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Job",
      required: true,
      index: true,
    },

    /* ---------- the three the candidate must give ---------- */
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    /** storage URL of the uploaded PDF / DOC / DOCX */
    resume: {
      type: String,
      required: true,
      trim: true,
    },

    /* ---------- everything else is optional ---------- */
    email: { type: String, trim: true },
    qualification: { type: String, trim: true },
    experience: { type: String, trim: true },
    skills: { type: String, trim: true },
    location: { type: String, trim: true },
    additionalDetails: { type: String, trim: true },

    /** one of the job's applicationStatuses; the route sets the job's first one on create */
    status: {
      type: String,
      trim: true,
      default: "Applied",
      index: true,
    },
  },
  { timestamps: true }
);

// one application per phone number per job (see the note above)
jobApplicationSchema.index({ job: 1, phone: 1 }, { unique: true });

const JobApplication = mongoose.models.JobApplication || mongoose.model("JobApplication", jobApplicationSchema);

export default JobApplication;
