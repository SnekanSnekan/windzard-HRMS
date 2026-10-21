import mongoose from "mongoose";

/*
 * A letter exactly as it was issued.
 *
 * The template can be edited afterwards and the employee's record can change,
 * so neither can be trusted to reproduce a letter that was already handed out.
 * The snapshot freezes the filled-in paragraphs together with the template
 * version they came from.
 *
 * It is a separate collection on purpose: the Internship schema is untouched.
 */
const letterSnapshotSchema = new mongoose.Schema(
  {
    /** "internship-joining" | "internship-completion" */
    templateKey: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    templateVersion: {
      type: Number,
      required: true,
    },
    /** the internship (or other letter record) this was issued for */
    record: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    /** the record's collection, so one snapshot store can serve every letter */
    recordModel: {
      type: String,
      default: "Internship",
      trim: true,
    },
    title: {
      type: String,
      trim: true,
    },
    /** the paragraphs with every placeholder already filled in */
    body: [
      {
        type: String,
      },
    ],
    /** the date line the letter was issued with */
    issuedOn: {
      type: String,
      trim: true,
    },
    generatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

const LetterSnapshot = mongoose.models.LetterSnapshot || mongoose.model("LetterSnapshot", letterSnapshotSchema);
export default LetterSnapshot;
