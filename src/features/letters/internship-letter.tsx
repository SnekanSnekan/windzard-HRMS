import { longDate, type Internship } from "./lib";
import { LetterDate, LetterSheet, LetterSignature, LetterTitle, SHEET_NAVY } from "./letter-sheet";
import {
  DEFAULT_TEMPLATES,
  LETTERHEAD,
  fillBody,
  templateKeyOf,
  templateValues,
  toRuns,
  type LetterTemplate,
} from "./template";

/*
 * Internship joining / completion letter.
 *
 * Only the words live here; the paper — waves, logo, watermark, contact
 * footer — is `LetterSheet`, shared with the offer and relieving letters.
 *
 * The wording comes from the template: the stored one when the API has it, the
 * transcribed default otherwise. An admin edit therefore changes the letter
 * without touching this file, and a letter that was already issued renders
 * from its snapshot.
 */

function Paragraph({ text }: { text: string }) {
  return (
    <p className="mt-[13px]">
      {toRuns(text).map((run, index) =>
        run.bold ? (
          <strong key={index} className="font-semibold" style={{ color: SHEET_NAVY }}>
            {run.text}
          </strong>
        ) : (
          <span key={index}>{run.text}</span>
        )
      )}
    </p>
  );
}

type Props = {
  record: Internship;
  /** the stored template; the transcribed default is used when absent */
  template?: LetterTemplate | null;
};

export function InternshipLetter({ record, template }: Props) {
  const active = template ?? DEFAULT_TEMPLATES[templateKeyOf(record)];
  const paragraphs = fillBody(active.body, templateValues(record));
  const signer = record.signedBy;

  return (
    <LetterSheet design={active.design} letterhead={active.letterhead}>
      <LetterDate date={longDate(record.createdAt)} place={LETTERHEAD.city} />

      <div className="mt-[22px]">
        <LetterTitle>{active.title}</LetterTitle>
      </div>

      <div className="mt-[18px]">
        {paragraphs.map((paragraph, index) => (
          <Paragraph key={index} text={paragraph} />
        ))}
      </div>

      {/* the letters carry no image, the signatory is typed */}
      <LetterSignature name={`${signer?.firstName ?? ""} ${signer?.lastName ?? ""}`.trim()} role="Authorised Signatory" />
    </LetterSheet>
  );
}
