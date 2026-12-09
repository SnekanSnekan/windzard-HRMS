"use client";

import { useEffect, useRef, useState } from "react";

import type { Letterhead } from "./letterhead";
import { InternshipLetter } from "./internship-letter";
import { OfferLetter } from "./offer-letter";
import { PREVIEW_INTERNSHIP, PREVIEW_EMPLOYEE_LETTER } from "./preview-record";
import { RelievingLetter } from "./relieving-letter";
import { LETTER_KEYS, type LetterKey } from "./template";

/*
 * The template editor's preview.
 *
 * It renders the real letter components with a stand-in record, so what the
 * editor shows is what the letter will print: same sheet, same design, same
 * margins. Only the record is made up — the layout is not a mock-up of the
 * letter, it is the letter.
 */

/** A4 at 96dpi, the size the letter renders at. */
const SHEET_WIDTH = 794;
const SHEET_HEIGHT = 1123;

export function LetterPreview({
  letterKey,
  design,
  letterhead,
  title,
  body,
  version,
}: {
  letterKey: LetterKey;
  design: string;
  letterhead?: Letterhead | null;
  title: string;
  body: string[];
  version: number;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);

  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / SHEET_WIDTH));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // the offer letter is two pages; the preview shows the first
  const pages = letterKey === LETTER_KEYS.offer ? 2 : 1;

  return (
    <aside className="flex flex-col gap-2 xl:sticky xl:top-4">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
        Preview · sample details{pages > 1 ? " · page 1 of 2" : ""}
      </p>
      <div
        ref={frame}
        className="relative w-full overflow-hidden rounded-xl bg-well ring-1 ring-line"
        style={{ height: SHEET_HEIGHT * scale }}
      >
        <div
          className="absolute left-0 top-0 origin-top-left"
          style={{ width: SHEET_WIDTH, transform: `scale(${scale})` }}
        >
          <Letter letterKey={letterKey} design={design} letterhead={letterhead} title={title} body={body} version={version} />
        </div>
      </div>
    </aside>
  );
}

function Letter({
  letterKey,
  design,
  letterhead,
  title,
  body,
  version,
}: {
  letterKey: LetterKey;
  design: string;
  letterhead?: Letterhead | null;
  title: string;
  body: string[];
  version: number;
}) {
  const draft = { key: letterKey, version, title, body, design, letterhead };

  if (letterKey === LETTER_KEYS.offer)
    return <OfferLetter record={PREVIEW_EMPLOYEE_LETTER.offer} design={design} template={draft} />;
  if (letterKey === LETTER_KEYS.relieving)
    return <RelievingLetter record={PREVIEW_EMPLOYEE_LETTER.relieving} design={design} template={draft} />;

  return (
    <InternshipLetter
      record={PREVIEW_INTERNSHIP[letterKey === LETTER_KEYS.completion ? "completion" : "joining"]}
      template={{ ...draft, body: body.length ? body : ["…"] }}
    />
  );
}
