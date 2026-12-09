import type { ReactNode } from "react";

import { cn } from "@/lib/cn";
import { BrandMark } from "@/ui/brand-mark";
import { NAVY, RED, designOf, type DesignKey } from "./designs";
import { customLetterhead, type Letterhead } from "./letterhead";
import { LETTERHEAD } from "./template";
import { UploadedLetterhead } from "./uploaded-letterhead";

/*
 * The company letterhead every letter is printed on.
 *
 * One A4 sheet (794 x 1123 px, which is A4 at 96dpi). The art, masthead and
 * contact block come from the chosen design (see designs.tsx); this file owns
 * what every design shares — the paper, the watermark, and the room the words
 * get — plus the small headings a letter puts inside it.
 *
 * Every letter — internship joining, internship completion, offer, relieving —
 * renders its own words inside this one component, so the paper is identical
 * whichever letter goes out, and the design is a single stored choice.
 *
 * Design "custom" prints on an image the admin uploaded instead (see
 * letterhead.ts): the image replaces the art, masthead, contact block and
 * watermark, and the admin's own margins replace the design's.
 */

export { NAVY as SHEET_NAVY, RED as SHEET_RED };
export const SHEET_INK = "#1f1f1f";

/** A4 at 96dpi. The sheet grows past this when a letter is longer. */
const SHEET = { width: "794px", minHeight: "1123px" } as const;

/**
 * One printed page. `data-letter-page` is what the PDF pipeline captures and
 * what the print stylesheet breaks on, so a two-page letter is simply two of
 * these.
 */
export function LetterSheet({
  design,
  letterhead,
  className,
  children,
}: {
  design?: DesignKey | string | null;
  /** the uploaded image, used when `design` is "custom" */
  letterhead?: Letterhead | null;
  className?: string;
  children: ReactNode;
}) {
  const chosen = designOf(design);
  const uploaded = customLetterhead(design, letterhead);
  const room = uploaded ?? chosen.body;

  return (
    <div
      data-letter-page
      data-design={uploaded ? "custom" : chosen.key}
      style={{ ...SHEET, fontFamily: '"Poppins", sans-serif' }}
      className={cn(
        "relative mx-auto overflow-hidden bg-[#ffffff] text-[13px] leading-[21px] [print-color-adjust:exact]",
        className
      )}
    >
      {uploaded ? (
        <UploadedLetterhead file={uploaded.file} />
      ) : (
        <>
          {/* the logo again, faint, through the middle of the page */}
          <BrandMark
        plain
        variant="letterhead"
        src={LETTERHEAD.logo}
        alt=""
        fallback="none"
        className="pointer-events-none absolute left-1/2 top-1/2 w-[400px] -translate-x-1/2 -translate-y-1/2 select-none"
        // the wordmark carries more ink than a plain monogram, so it sits at the
        // quiet end of the 0.05–0.07 range and stays behind the words
        style={{ opacity: 0.05 }}
          />

          <chosen.Frame />
        </>
      )}

      {/* ---------- the letter itself ---------- */}
      <section
        className="relative flex min-h-full flex-col"
        style={{
          color: SHEET_INK,
          paddingTop: room.top,
          paddingBottom: room.bottom,
          paddingLeft: room.x,
          paddingRight: room.x,
        }}
      >
        {children}
      </section>
    </div>
  );
}

/**
 * The heading a letter carries under the masthead: the subject, underlined in
 * red the way the issued letters have it.
 */
export function LetterTitle({ children }: { children: ReactNode }) {
  return (
    <>
      <h2
        className="text-center text-[16px] font-semibold uppercase leading-[23px] tracking-[0.04em]"
        style={{ color: NAVY }}
      >
        {children}
      </h2>
      <div className="mx-auto mt-[7px] h-[2px] w-[88px]" style={{ backgroundColor: RED }} />
    </>
  );
}

/** Date and place, right-aligned above the subject. */
export function LetterDate({ date, place }: { date: string; place?: string }) {
  return (
    <div className="text-right">
      <p className="text-[11px] font-semibold uppercase tracking-[0.06em]" style={{ color: NAVY }}>
        Date
      </p>
      <p className="mt-[2px] text-[14px] font-semibold" style={{ color: RED }}>
        {date}
      </p>
      {place && <p className="text-[11px]">{place}</p>}
    </div>
  );
}

/** Who signed, at the foot of the words. */
export function LetterSignature({ name, role }: { name: ReactNode; role: ReactNode }) {
  return (
    <div className="mt-[24px]">
      <div className="h-[2px] w-[54px]" style={{ backgroundColor: RED }} />
      <p className="mt-[8px] text-[14px] font-semibold" style={{ color: NAVY }}>
        {name}
      </p>
      <p className="text-[11px] text-[#5b6372]">{role}</p>
    </div>
  );
}
