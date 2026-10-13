import type { ReactNode } from "react";
import { Globe, Mail, Smartphone } from "lucide-react";

import { cn } from "@/lib/cn";

/*
 * Pieces of the offer / relieving letter layout (legacy tm_invoice tm_style1
 * tm_type1 theme from layout.css), rebuilt in Tailwind with hex colours only so
 * html2canvas can capture them (blueprint §9.5). Copy is verbatim.
 */

const accent = "#d82c2c";

/** One A4 page block: white, 50px side padding, body text as the antd modal drew it. */
export function LetterPage({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      data-letter-page
      className={cn(
        "relative overflow-hidden bg-[#ffffff] px-[50px] pb-[30px] font-sans text-[14px] leading-[1.5714] text-[#1f1f1f] [print-color-adjust:exact]",
        className
      )}
    >
      {children}
    </div>
  );
}

/** Logo on the left, company name in white on the skewed red band. */
export function LetterHead() {
  return (
    <div className="relative mb-[15px] flex h-[110px] items-center justify-between">
      <img src="/uploads/windzardtech.png" width={140} alt="Logo" className="relative" />
      <div className="absolute right-[-100px] top-0 h-full w-[70%] [transform:skewX(35deg)]" style={{ backgroundColor: accent }} />
      <div className="relative z-[2] text-right text-[25px] font-bold uppercase leading-[40px] text-[#ffffff]">
        {" "}
        WINDZARD TECHNOLOGIES PRIVATE LIMITED
      </div>
    </div>
  );
}

/** Employee details on the left; CIN / GSTIN in white on the red separator. */
export function LetterInfo({ children }: { children: ReactNode }) {
  return (
    <div className="relative mb-[25px] flex items-center justify-between py-[4px]">
      <div className="pt-[20px]">
        <p>{children}</p>
      </div>
      <div className="absolute right-[-60px] top-0 h-full w-[57.5%] [transform:skewX(35deg)]" style={{ backgroundColor: accent }} />
      <div className="relative z-[1] text-[#ffffff]">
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
      <b className="font-medium text-[#111111]">
        <b>{label}</b>
      </b>{" "}
      {children} <br />
    </>
  );
}

/** Footer row: empty left 58%, content in the right 42% */
export function FooterRow({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("flex", className)}>
      <div className="w-[58%] flex-none px-[15px] py-[10px]" />
      <div className="w-[42%]">{children}</div>
    </div>
  );
}

/** Website / phone / email line at the foot of the letter */
export function ContactFooter({ className }: { className?: string }) {
  return (
    <div className={cn("mt-[30px] text-center", className)}>
      <hr className="mb-[15px] border-[#dbdfea]" />
      <p className="mb-[2px]">
        <b className="text-[#111111]"> </b>
      </p>
      <p>
        {" "}
        <Globe size={14} color={accent} className="inline align-[-2px]" /> windzardtechnologies.com |
        <Smartphone size={14} color={accent} className="inline align-[-2px]" /> +91 9150656757 |{" "}
        <Mail size={14} color={accent} className="inline align-[-2px]" /> info@windzardtechnologies.com
      </p>
    </div>
  );
}
