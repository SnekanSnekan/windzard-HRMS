import type { ReactNode } from "react";

import { cn } from "@/lib/cn";
import type { Letterhead } from "./letterhead";
import { LetterSheet, SHEET_NAVY, SHEET_RED } from "./letter-sheet";

/*
 * The parts of the offer and relieving letters that are not their words.
 *
 * The masthead and the contact footer used to live here as a skewed red band
 * (the legacy tm_invoice theme). They are now the shared `LetterSheet`, the
 * same paper the internship letters print on, so this file only carries the
 * employee block and the signature rows those two letters put inside it.
 *
 * Copy is verbatim throughout, including CIN and GSTIN.
 */

/** One A4 page of an offer or relieving letter, on the house letterhead. */
export function LetterPage({
  design,
  letterhead,
  className,
  children,
}: {
  design?: string | null;
  letterhead?: Letterhead | null;
  className?: string;
  children: ReactNode;
}) {
  return (
    <LetterSheet design={design} letterhead={letterhead} className={className}>
      {children}
    </LetterSheet>
  );
}

/** Employee details on the left, the company's registration numbers on the right. */
export function LetterInfo({ children }: { children: ReactNode }) {
  return (
    <div className="mb-[22px] flex items-start justify-between gap-[24px] rounded-[12px] bg-[#f6f7fa] px-[18px] py-[14px]">
      <div className="border-l-[3px] pl-[12px] text-[12.5px] leading-[20px]" style={{ borderColor: SHEET_RED }}>
        <p>{children}</p>
      </div>
      <div className="shrink-0 text-right text-[11px] leading-[17px]" style={{ color: SHEET_NAVY }}>
        <p>
          <b>CIN: U51909TN2019PTC133187</b>
          <br />
          <b>GSTIN:</b>33AACCW5651JIZ7
        </p>
      </div>
    </div>
  );
}

/** "Label: value" line of the info block */
export function InfoLine({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <b className="font-semibold" style={{ color: SHEET_NAVY }}>
        <b>{label}</b>
      </b>{" "}
      {children} <br />
    </>
  );
}

/** Right-aligned row used for the totals and the signature at the foot of a letter. */
export function FooterRow({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("flex", className)}>
      <div className="w-[58%] flex-none" />
      <div className="w-[42%]">{children}</div>
    </div>
  );
}
