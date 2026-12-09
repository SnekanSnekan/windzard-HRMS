import mongoose from "mongoose";

/*
 * An editable letter template, kept as versions rather than edited in place.
 *
 * Saving an edit inserts a NEW document with version + 1 and clears `isCurrent`
 * on the previous one, so every wording a letter was ever issued under stays
 * readable. Nothing is ever overwritten or deleted by the editor.
 *
 * `body` is an ordered list of paragraphs. Dynamic values are written as
 * {{placeholders}} and filled in when the letter renders; the placeholder names
 * are the ones src/features/letters/template.ts knows.
 */
const letterTemplateSchema = new mongoose.Schema(
  {
    /** which letter: internship-joining | internship-completion | employee-offer | employee-relieving */
    key: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    version: {
      type: Number,
      required: true,
      default: 1,
    },
    /** the centred SUB: line */
    title: {
      type: String,
      required: true,
      trim: true,
    },
    /** paragraphs, in order; **bold** marks a bold run */
    body: [
      {
        type: String,
      },
    ],
    /** the letterhead the letter prints on: wave | corner | curve | band | custom */
    design: {
      type: String,
      trim: true,
      default: "wave",
    },
    /** design "custom": the uploaded image (a storage key) and the room it leaves the words */
    letterhead: {
      type: new mongoose.Schema(
        {
          file: { type: String, required: true },
          top: { type: Number, required: true },
          bottom: { type: Number, required: true },
          x: { type: Number, required: true },
        },
        { _id: false }
      ),
      default: null,
    },
    /** the version letters are issued under; exactly one per key */
    isCurrent: {
      type: Boolean,
      default: false,
      index: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

const LetterTemplate = mongoose.models.LetterTemplate || mongoose.model("LetterTemplate", letterTemplateSchema);
export default LetterTemplate;
