"use client";

import { isOfferLetter, type EmployeeLetter } from "./lib";
import { LetterDialog } from "./letter-dialog";
import { OfferLetter } from "./offer-letter";
import { RelievingLetter } from "./relieving-letter";
import { LETTER_KEYS } from "./template";
import { useLetterTemplate } from "./use-letter-template";

/**
 * The offer / relieving letter in its viewer.
 *
 * The stored template carries both the letterhead the admin chose and the
 * wording, so an edit in the template editor shows up here.
 */
export function EmployeeLetterView({
  record,
  open,
  onOpenChange,
}: {
  record: EmployeeLetter;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const offer = isOfferLetter(record.letterType);
  const { template } = useLetterTemplate(offer ? LETTER_KEYS.offer : LETTER_KEYS.relieving);

  return (
    <LetterDialog
      open={open}
      onOpenChange={onOpenChange}
      title={offer ? "Offer Letter" : "Relieving Letter"}
      // the letterhead reaches the paper edge, as the internship letters do
      placement="full-bleed"
    >
      {offer ? (
        <OfferLetter record={record} design={template.design} template={template} />
      ) : (
        <RelievingLetter record={record} design={template.design} template={template} />
      )}
    </LetterDialog>
  );
}
