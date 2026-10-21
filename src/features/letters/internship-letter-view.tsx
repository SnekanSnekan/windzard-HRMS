"use client";

import { longDate, type Internship } from "./lib";
import { InternshipLetter } from "./internship-letter";
import { LetterDialog } from "./letter-dialog";
import { fillBody, templateKeyOf, templateValues } from "./template";
import { useLetterTemplate, useSaveLetterSnapshot } from "./use-letter-template";

/**
 * The internship letter in its viewer: the stored template drives the wording,
 * and issuing a copy (Download or Print) records a snapshot of exactly what
 * went out.
 */
export function InternshipLetterView({
  record,
  open,
  onOpenChange,
  title,
}: {
  record: Internship;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
}) {
  const key = templateKeyOf(record);
  const { template } = useLetterTemplate(key);
  const snapshot = useSaveLetterSnapshot();

  // what left the building, frozen: the filled paragraphs and the version behind them
  const onIssued = () =>
    snapshot.mutate({
      templateKey: key,
      templateVersion: template.version,
      record: record._id,
      recordModel: "Internship",
      title: template.title,
      body: fillBody(template.body, templateValues(record)),
      issuedOn: longDate(record.createdAt),
    });

  return (
    <LetterDialog open={open} onOpenChange={onOpenChange} title={title} placement="full-bleed" onIssued={onIssued}>
      <InternshipLetter record={record} template={template} />
    </LetterDialog>
  );
}
